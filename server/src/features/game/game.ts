import { WebSocket } from 'ws';
import { pool } from '../../core/db/pool';
import type { GamePhase, Guess, HostState, PlayerState, ServerMessage } from './game.types';
import type { GameMode, Quiz, RevealMode } from '../quiz/quiz.types';
import { randomToken } from '../auth/auth.service';
import { HttpError } from '../../core/httpError';
import { closeRun } from '../quiz/quiz.service';
import { type JudgedAnswer, QUESTION_KINDS } from '../quiz/question.kinds';
import { computePoints, computeRanks } from './scoring';
import { games } from './game.registry';

const FINISHED_GAME_TTL_MS = 30 * 60 * 1000;

export interface GamePlayer {
	id: number;
	token: string;
	nickname: string;
	avatar: string;
	score: number;
	ws: WebSocket | null;
	// By question index. index = what was sent, once judged valid (see Guess).
	answers: Map<number, { index: Guess; points: number; correct: boolean }>;
}

export const send = (ws: WebSocket | null, message: ServerMessage): void => {
	if (ws?.readyState === WebSocket.OPEN) {
		ws.send(JSON.stringify(message));
	}
};

// The phones mode, and the base of every other mode: a mode subclass overrides the protected hooks
// (questionsCount, points, everyoneAnswered, turnPlayer, closeQuestion) and adds its own host actions.
export class Game {
	readonly mode: GameMode = 'phones';
	// The host's devices (same owner account): one display shows the board, the others are remotes.
	display: WebSocket | null = null;
	remotes = new Set<WebSocket>();
	players = new Map<number, GamePlayer>();
	phase: GamePhase = 'lobby';
	paused = false;
	// Live copy: the host can change it mid-game without touching the (frozen) quiz.
	revealMode: RevealMode;
	countdownSeconds: number;
	hideAnswers = false;
	// Full-screen ranking after every N-th reveal (0 = never), shown on the first `next` of that reveal.
	rankingEvery: number;
	private showingRanking = false;
	protected index = -1;
	private countdownEndsAt = 0;
	private pausedRemainingMs = 0;
	private cancelled = new Set<number>();
	// Game DB writes run one after another, so a later write (cancel, results) never overtakes an answer.
	private writes: Promise<void> = Promise.resolve();
	protected questionStartedAt = 0;
	private timer: NodeJS.Timeout | null = null;
	// Seats being inserted, counted so parallel joins can't overshoot maxPlayers.
	private joining = 0;
	// Owner's plan seat count, refreshed on host attach and every join; shown on the host lobby.
	maxPlayers: number | null = null;

	constructor(readonly quiz: Quiz, readonly runId: number) {
		this.revealMode = quiz.revealMode;
		this.countdownSeconds = quiz.countdown;
		this.rankingEvery = quiz.rankingEvery;
	}

	protected get question() {
		return this.quiz.questions[this.index];
	}

	// Questions this game plays, in quiz order.
	get questionsCount(): number {
		return this.quiz.questions.length;
	}

	// The player who must answer the current question; null when everyone answers.
	protected turnPlayer(): GamePlayer | null {
		return null;
	}

	protected points(elapsedMs: number): number {
		return computePoints(this.question.difficulty, elapsedMs, this.question.timeLimit);
	}

	// Nobody connected is a network blip, not an answer: the clock keeps running for those who come back.
	protected everyoneAnswered(): boolean {
		const connected = [...this.players.values()].filter((player) => player.ws);

		return connected.length ? connected.every((player) => player.answers.has(this.index)) : !this.players.size;
	}

	// The first device shows the board; later ones are remotes until they take the display with showHere.
	attachHost(ws: WebSocket): void {
		if (!this.display || this.display === ws) {
			this.display = ws;
		} else {
			this.remotes.add(ws);
		}
		this.broadcast();
	}

	isHost(ws: WebSocket): boolean {
		return this.display === ws || this.remotes.has(ws);
	}

	get hostConnected(): boolean {
		return Boolean(this.display || this.remotes.size);
	}

	// Swaps roles: this device becomes the display, the previous display becomes a remote.
	showHere(ws: WebSocket): void {
		if (!this.isHost(ws) || this.display === ws) {
			return;
		}
		if (this.display) {
			this.remotes.add(this.display);
		}
		this.remotes.delete(ws);
		this.display = ws;
		this.broadcast();
	}

	private isOver(): boolean {
		return this.phase === 'end';
	}

	async addPlayer(ws: WebSocket | null, nickname: string, avatar: string, userId: number | null, maxPlayers: number): Promise<GamePlayer> {
		if (this.isOver()) {
			throw new HttpError(409, 'This game is over');
		}
		// No limit (Infinity) shows as null to the host: no seat counter.
		this.maxPlayers = Number.isFinite(maxPlayers) ? maxPlayers : null;
		if (this.players.size + this.joining >= maxPlayers) {
			throw new HttpError(409, 'This game is full');
		}
		const token = randomToken();
		this.joining++;
		const { rows } = await pool.query<{ id: number }>(
			'INSERT INTO players (run_id, user_id, token, nickname, avatar) VALUES ($1, $2, $3, $4, $5) RETURNING id',
			[
				this.runId,
				userId,
				token,
				nickname,
				avatar,
			],
		).finally(() => this.joining--);
		// The game may have been stopped during the insert.
		if (this.isOver()) {
			throw new HttpError(409, 'This game is over');
		}
		const player: GamePlayer = {
			id: rows[0].id, token, nickname, avatar, score: 0, ws, answers: new Map(),
		};
		this.players.set(player.id, player);
		this.broadcast();

		return player;
	}

	attachPlayer(player: GamePlayer, ws: WebSocket): void {
		if (player.ws && player.ws !== ws) {
			player.ws.close();
		}
		player.ws = ws;
		this.broadcast();
	}

	disconnect(ws: WebSocket): void {
		if (this.isHost(ws)) {
			this.remotes.delete(ws);
			if (this.display === ws) {
				this.display = null;
			}
			this.broadcast();

			return;
		}
		const player = [...this.players.values()].find((candidate) => candidate.ws === ws);
		if (player) {
			player.ws = null;
			this.closeQuestionIfAllAnswered();
			this.broadcast();
		}
	}

	// Pausing freezes the running clock (countdown or question); resuming shifts it so answer times (and points) stay fair.
	setPaused(paused: boolean): void {
		// Nothing to pause before the start (lobby) or after the end.
		if (this.paused === paused || (paused && this.phase === 'lobby') || this.phase === 'end') {
			return;
		}
		if (paused && this.phase === 'countdown') {
			this.pausedRemainingMs = Math.max(0, this.countdownEndsAt - Date.now());
			this.clearTimer();
		}
		if (paused && this.phase === 'question') {
			this.pausedRemainingMs = this.remainingMs();
			this.clearTimer();
		}
		this.paused = paused;
		if (!paused && this.phase === 'countdown') {
			this.countdownEndsAt = Date.now() + this.pausedRemainingMs;
			this.timer = setTimeout(() => this.startQuestion(), this.pausedRemainingMs);
		}
		if (!paused && this.phase === 'question') {
			this.questionStartedAt = Date.now() - (this.question.timeLimit * 1000 - this.pausedRemainingMs);
			this.timer = setTimeout(() => this.closeQuestion(), this.pausedRemainingMs);
			if (this.closeQuestionIfAllAnswered()) {
				return;
			}
		}
		this.broadcast();
	}

	next(): void {
		if (this.paused || this.phase === 'countdown' || this.phase === 'question' || this.phase === 'end') {
			return;
		}
		if (this.phase === 'lobby' && this.players.size === 0) {
			throw new HttpError(409, 'Wait for at least one player');
		}
		if (this.index + 1 >= this.questionsCount) {
			void this.finish();

			return;
		}
		if (this.phase === 'reveal' && !this.showingRanking && this.rankingDue()) {
			this.showingRanking = true;
			this.broadcast();

			return;
		}
		this.showingRanking = false;
		this.index++;
		if (this.countdownSeconds > 0) {
			this.phase = 'countdown';
			this.countdownEndsAt = Date.now() + this.countdownSeconds * 1000;
			this.timer = setTimeout(() => this.startQuestion(), this.countdownSeconds * 1000);
			this.broadcast();

			return;
		}
		this.startQuestion();
	}

	private startQuestion(): void {
		this.clearTimer();
		this.phase = 'question';
		this.questionStartedAt = Date.now();
		this.timer = setTimeout(() => this.closeQuestion(), this.question.timeLimit * 1000);
		this.broadcast();
	}

	answer(player: GamePlayer, index: unknown): void {
		if (!this.players.has(player.id) || this.paused || this.phase !== 'question' || player.answers.has(this.index)) {
			return;
		}
		const judged = QUESTION_KINDS[this.question.type].judge(this.question, index);
		if (!judged) {
			return;
		}
		const points = judged.correct ? this.points(Date.now() - this.questionStartedAt) : 0;
		// The judged pin, not the raw object, so nothing extra the client sent is kept (a valid reorder answer is only item texts).
		player.answers.set(this.index, { index: judged.pin ?? (index as Guess), points, correct: judged.correct });
		player.score += points;
		this.saveAnswer(player, judged, points);
		if (!this.closeQuestionIfAllAnswered()) {
			this.sendHost();
			this.sendPlayer(player);
		}
	}

	// answer null = asked but not answered.
	protected saveAnswer(player: GamePlayer, answer: JudgedAnswer | null, points: number): void {
		this.persist(
			'save answer',
			`WITH saved AS (
				INSERT INTO player_answers (player_id, question_id, answer_id, value, pin_x, pin_y, item_order, is_correct, time_ms, points)
				VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
			)
			UPDATE players SET score = score + $10 WHERE id = $1`,
			[
				player.id,
				this.question.id,
				answer?.answerId ?? null,
				answer?.value ?? null,
				answer?.pin?.x ?? null,
				answer?.pin?.y ?? null,
				answer?.order ?? null,
				answer?.correct ?? false,
				Date.now() - this.questionStartedAt,
				points,
			],
		);
	}

	// Host decision after a question (bad wording, wrong answer key…): nobody keeps points for it. Answers stay for the stats.
	cancelQuestion(): void {
		if (this.phase !== 'reveal' || this.cancelled.has(this.index)) {
			return;
		}
		this.cancelled.add(this.index);
		for (const player of this.players.values()) {
			const answer = player.answers.get(this.index);
			if (answer?.points) {
				player.score -= answer.points;
				answer.points = 0;
			}
		}
		this.persist(
			'cancel question',
			`WITH old AS (
				SELECT pa.player_id, pa.points FROM player_answers pa JOIN players p ON p.id = pa.player_id
				WHERE p.run_id = $1 AND pa.question_id = $2 AND pa.points > 0
			), zeroed AS (
				UPDATE player_answers pa SET points = 0 FROM old WHERE pa.player_id = old.player_id AND pa.question_id = $2
			)
			UPDATE players p SET score = p.score - old.points FROM old WHERE p.id = old.player_id`,
			[this.runId, this.question.id],
		);
		this.broadcast();
	}

	// Players can fix their nickname/avatar until the host starts; afterwards the ranking would shift under the host's eyes.
	updateProfile(player: GamePlayer, nickname: string, avatar: string): void {
		if (this.phase !== 'lobby') {
			throw new HttpError(409, 'The game has started, your profile can no longer be changed');
		}
		if (!this.players.has(player.id)) {
			return;
		}
		player.nickname = nickname;
		player.avatar = avatar;
		this.persist('update profile', 'UPDATE players SET nickname = $2, avatar = $3 WHERE id = $1', [player.id, nickname, avatar]);
		this.broadcast();
	}

	// Removes a player for good from this game: their row and answers go too, so they leave no trace in the results.
	// They are told first, then disconnected (their client stops reconnecting on `kicked`).
	kick(playerId: number): void {
		const player = this.players.get(playerId);
		if (!player || this.phase === 'end') {
			return;
		}
		this.players.delete(playerId);
		send(player.ws, { type: 'kicked' });
		player.ws?.close();
		this.persist(
			'kick player',
			`WITH answers AS (DELETE FROM player_answers WHERE player_id = $1)
			DELETE FROM players WHERE id = $1`,
			[playerId],
		);
		if (!this.closeQuestionIfAllAnswered()) {
			this.broadcast();
		}
	}

	setCode(code: string): void {
		this.quiz.code = code;
		this.broadcast();
	}

	setSettings(revealMode: RevealMode, countdownSeconds: number, hideAnswers: boolean, rankingEvery: number): void {
		this.revealMode = revealMode;
		this.countdownSeconds = countdownSeconds;
		this.hideAnswers = hideAnswers;
		this.rankingEvery = rankingEvery;
		this.broadcast();
	}

	private countdownState(): { index: number; remainingMs: number } | null {
		if (this.phase !== 'countdown') {
			return null;
		}

		return { index: this.index, remainingMs: this.paused ? this.pausedRemainingMs : Math.max(0, this.countdownEndsAt - Date.now()) };
	}

	// Ends the game for everyone right now, keeping the scores earned so far (with ranks) in the database.
	async stop(): Promise<void> {
		this.clearTimer();
		this.phase = 'end';
		await this.saveResults();
		this.abort();
		if (games.get(this.quiz.id) === this) {
			games.delete(this.quiz.id);
		}
	}

	// Ends the game and lets go of every socket: one still attached could keep driving this dead game, or end the quiz's next run.
	abort(): void {
		this.clearTimer();
		this.phase = 'end';
		const sockets = [...this.hostSockets(), ...[...this.players.values()].flatMap((player) => player.ws ?? [])];
		this.display = null;
		this.remotes.clear();
		this.players.forEach((player) => {
			player.ws = null;
		});
		sockets.forEach((ws) => {
			send(ws, { type: 'closed' });
			ws.close();
		});
	}

	// The owner's sessions were revoked: every host device must come back with a valid token.
	dropHosts(): void {
		this.hostSockets().forEach((ws) => ws.close());
	}

	protected closeQuestionIfAllAnswered(): boolean {
		if (!this.paused && this.phase === 'question' && this.everyoneAnswered()) {
			this.closeQuestion();

			return true;
		}

		return false;
	}

	protected closeQuestion(): void {
		this.clearTimer();
		this.phase = 'reveal';
		this.broadcast();
	}

	private async finish(): Promise<void> {
		this.phase = 'end';
		this.broadcast();
		await this.saveResults();
		setTimeout(() => {
			if (games.get(this.quiz.id) === this) {
				games.delete(this.quiz.id);
			}
		}, FINISHED_GAME_TTL_MS).unref();
	}

	private persist(label: string, sql: string, params: unknown[]): void {
		this.writes = this.writes
			.then(async () => {
				await pool.query(sql, params);
			})
			.catch((error) => console.error(`Failed to ${label}`, error));
	}

	private async saveResults(): Promise<void> {
		await this.writes;
		const ranks = this.ranks();
		try {
			await pool.query(
				'UPDATE players p SET rank = r.rank FROM unnest($1::int[], $2::int[]) AS r(id, rank) WHERE p.id = r.id',
				[[...ranks.keys()], [...ranks.values()]],
			);
			await closeRun(this.quiz.id);
			this.quiz.code = null;
		} catch (error) {
			console.error('Failed to save game results', error);
		}
	}

	private clearTimer(): void {
		if (this.timer) {
			clearTimeout(this.timer);
			this.timer = null;
		}
	}

	// Never on the last question (the podium follows) nor when scores are hidden until the end.
	private rankingDue(): boolean {
		return this.rankingEvery > 0 && this.revealMode === 'question' && (this.index + 1) % this.rankingEvery === 0;
	}

	// Scores and ranks before the last question (the ranking the room saw before it), so the ranking screen can
	// start from there and move each player to their new place. Never "before the last N questions": on the first
	// ranking that is the start of the game, everyone tied at 0, and nothing would move.
	private rankingState(): HostState['ranking'] {
		// Switching to "scores at the end" mid-ranking hides it at once.
		if (!this.showingRanking || this.revealMode !== 'question') {
			return null;
		}
		const players = [...this.players.values()];
		const previous = players.map((player) => player.score - (player.answers.get(this.index)?.points ?? 0));
		const previousRanks = computeRanks(previous);

		return players.map((player, playerIndex) => ({ playerId: player.id, previousScore: previous[playerIndex], previousRank: previousRanks[playerIndex] }));
	}

	// Points of the running question stay out of every snapshot until its reveal: a score going up right after
	// answering would tell the player (and the room) which answer is right.
	private shownScore(player: GamePlayer): number {
		return player.score - (this.phase === 'question' ? player.answers.get(this.index)?.points ?? 0 : 0);
	}

	private ranks(): Map<number, number> {
		const players = [...this.players.values()];
		const ranks = computeRanks(players.map((player) => this.shownScore(player)));

		return new Map(players.map((player, playerIndex) => [player.id, ranks[playerIndex]]));
	}

	private remainingMs(): number {
		if (this.paused) {
			return this.pausedRemainingMs;
		}

		return Math.max(0, this.questionStartedAt + this.question.timeLimit * 1000 - Date.now());
	}

	private inQuestion(): boolean {
		return this.phase === 'question' || this.phase === 'reveal';
	}

	private hostSockets(): WebSocket[] {
		return this.display ? [this.display, ...this.remotes] : [...this.remotes];
	}

	private hostState(ws: WebSocket): HostState {
		const ranks = this.ranks();
		const question = this.inQuestion() ? this.question : null;
		const kind = question && QUESTION_KINDS[question.type];

		return {
			mode: this.mode,
			phase: this.phase,
			paused: this.paused,
			code: this.quiz.code,
			title: this.quiz.title,
			revealMode: this.revealMode,
			countdownSeconds: this.countdownSeconds,
			hideAnswers: this.hideAnswers,
			rankingEvery: this.rankingEvery,
			ranking: this.rankingState(),
			countdown: this.countdownState(),
			questionsCount: this.questionsCount,
			maxPlayers: this.maxPlayers,
			isDisplay: this.display === ws,
			displayConnected: Boolean(this.display),
			remotesCount: this.remotes.size,
			players: [...this.players.values()]
				.map((player) => ({
					id: player.id,
					nickname: player.nickname,
					avatar: player.avatar,
					score: this.shownScore(player),
					rank: ranks.get(player.id)!,
					connected: Boolean(player.ws),
					answered: player.answers.has(this.index),
				}))
				.sort((first, second) => first.rank - second.rank),
			turnPlayerId: this.phase === 'lobby' || this.phase === 'end' ? null : this.turnPlayer()?.id ?? null,
			question: question && {
				index: this.index,
				type: question.type,
				text: question.text,
				image: question.image,
				timeLimit: question.timeLimit,
				difficulty: question.difficulty,
				...kind!.view(question),
				remainingMs: this.remainingMs(),
				cancelled: this.cancelled.has(this.index),
			},
			reveal: question && this.phase === 'reveal'
				? kind!.reveal(question, [...this.players.values()].flatMap((player) => {
					const answer = player.answers.get(this.index);

					return answer ? [answer.index] : [];
				}))
				: null,
		};
	}

	private playerState(player: GamePlayer): PlayerState {
		const showScores = this.revealMode === 'question' || this.phase === 'end';
		const question = this.inQuestion() ? this.question : null;
		const myAnswer = question ? player.answers.get(this.index) : undefined;
		const kind = question && QUESTION_KINDS[question.type];
		const view = kind && kind.view(question, player.id);

		return {
			phase: this.phase,
			paused: this.paused,
			code: this.quiz.code,
			title: this.quiz.title,
			questionsCount: this.questionsCount,
			countdown: this.countdownState(),
			playersCount: this.players.size,
			hostConnected: this.hostConnected,
			playerToken: player.token,
			me: {
				nickname: player.nickname,
				avatar: player.avatar,
				score: showScores ? this.shownScore(player) : null,
				rank: showScores ? this.ranks().get(player.id)! : null,
			},
			question: question && {
				index: this.index,
				type: question.type,
				answersCount: view!.answers.length,
				slider: view!.slider,
				items: view!.items,
				image: kind!.phoneImage ? question.image : null,
				timeLimit: question.timeLimit,
				remainingMs: this.remainingMs(),
				cancelled: this.cancelled.has(this.index),
			},
			myAnswer: myAnswer?.index ?? null,
			ahead: showScores ? this.aheadOf(player) : null,
			result: question && this.phase === 'reveal' && this.revealMode === 'question'
				? { correct: Boolean(myAnswer?.correct), points: myAnswer?.points ?? 0 }
				: null,
		};
	}

	// O(n) per player, so O(n²) per broadcast; fine for classroom-sized rooms.
	private aheadOf(player: GamePlayer): PlayerState['ahead'] {
		const score = this.shownScore(player);
		let closest: PlayerState['ahead'] = null;
		for (const other of this.players.values()) {
			const gap = this.shownScore(other) - score;
			if (gap > 0 && (!closest || gap < closest.gap)) {
				closest = { nickname: other.nickname, avatar: other.avatar, gap };
			}
		}

		return closest;
	}

	private sendHost(): void {
		this.hostSockets().forEach((ws) => send(ws, { type: 'host-state', state: this.hostState(ws) }));
	}

	private sendPlayer(player: GamePlayer): void {
		send(player.ws, { type: 'player-state', state: this.playerState(player) });
	}

	// Full snapshots on every change, switch to diffs if rooms grow past a few hundred players.
	protected broadcast(): void {
		this.sendHost();
		this.players.forEach((player) => this.sendPlayer(player));
	}
}
