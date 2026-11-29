import type { WebSocket } from 'ws';
import { pool } from '../../../core/db/pool';
import { assert, HttpError } from '../../../core/httpError';
import { randomToken } from '../../auth/auth.service';
import { closeRun } from '../../quiz/quiz.service';
import type { Question, Quiz } from '../../quiz/quiz.types';
import { FINISHED_GAME_TTL_MS, send } from '../game';
import { games } from '../game.registry';
import {computeSpokenScores,
	drawRebound,
	planSchedule,
	plannedRounds,
	secureRandomInt,
	shuffled,
	turnPoints,
	type Attempt,
	type RandomInt,
	type ScheduledTurn,
	type SpokenScore,
	type TurnResult} from './spoken.rules';
import type {AttemptVerdict,
	JudgePayload,
	SpokenDisplayState,
	SpokenHostState,
	SpokenLogEntry,
	SpokenLogKind,
	SpokenPhase,
	SpokenPlayerPublic,
	SpokenSettings,
	SpokenTurnView} from './spoken.types';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 20;
export const MAX_PLAYER_NAME = 24;
export const MIN_EXTRA_TIME = 5;
export const MAX_EXTRA_TIME = 60;
export const MAX_ROUNDS = 100;
// Suspense before the rebound player shows; the player is already drawn (and kept secret) when it starts.
export const REBOUND_DRAW_MS = 5000;
const MIN_REBOUND_SECONDS = 5;
const LOG_LIMIT = 200;
const HOST_LOG_LIMIT = 30;
const UPCOMING_COUNT = 3;
const STANDINGS_SQL = 'UPDATE players p SET rank = r.rank, score = r.score FROM unnest($1::int[], $2::int[], $3::int[]) AS r(id, rank, score) WHERE p.id = r.id';

export interface SpokenPlayer {
	id: number;
	name: string;
	avatar: string;
	// players row, written when the game starts.
	rowId: number | null;
}

export const DEFAULT_SPOKEN_SETTINGS: SpokenSettings = {
	judging: 'choice', rebound: true, shuffle: true, rounds: null,
};

export const cleanPlayerName = (value: unknown): string => {
	const name = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
	assert(name.length >= 1 && name.length <= MAX_PLAYER_NAME, 'Player names must be 1 to 24 characters');

	return name;
};

// Half the question's time, never under 5 s.
export const reboundSeconds = (timeLimit: number): number => Math.max(MIN_REBOUND_SECONDS, Math.ceil(timeLimit / 2));

const correctIndexes = (question: Question): number[] => {
	return question.answers.flatMap((answer, index) => (answer.isCorrect ? [index] : []));
};

const verdictOf = (attempt: Attempt): AttemptVerdict => ({
	playerId: attempt.playerId, answer: attempt.answer, correct: attempt.correct, points: attempt.points,
});

// One live out-loud game. Like Game, the server holds the only copy of the state and the only clock;
// the console and the projector get a full snapshot after every change and redraw from it.
export class SpokenGame {
	// The host's devices (same owner account): one full console, the others are remotes (a phone…).
	// Any of them may judge and run the game; the projector sockets in `displays` may not.
	console: WebSocket | null = null;
	readonly remotes = new Set<WebSocket>();
	readonly displays = new Set<WebSocket>();
	phase: SpokenPhase = 'lobby';
	players: SpokenPlayer[] = [];
	settings: SpokenSettings = { ...DEFAULT_SPOKEN_SETTINGS };
	// Owner's plan seat count (capped at MAX_PLAYERS), refreshed when the host attaches.
	maxPlayers = MAX_PLAYERS;
	private schedule: ScheduledTurn[] = [];
	private results: TurnResult[] = [];
	private turn = -1;
	private drawEndsAt = 0;
	private timer: NodeJS.Timeout | null = null;
	private log: SpokenLogEntry[] = [];
	private nextPlayerId = 1;
	private starting = false;
	// DB writes run one after another, so a correction never overtakes the answer it corrects.
	private writes: Promise<void> = Promise.resolve();

	constructor(
		readonly quiz: Quiz,
		readonly runId: number,
		readonly displayToken: string,
		private readonly randomInt: RandomInt = secureRandomInt,
	) {}

	// The first device gets the full console; later ones are remotes until they take it with useConsoleHere.
	attachHost(ws: WebSocket): void {
		if (!this.console || this.console === ws) {
			this.console = ws;
		} else {
			this.remotes.add(ws);
		}
		this.broadcast();
	}

	isHost(ws: WebSocket): boolean {
		return this.console === ws || this.remotes.has(ws);
	}

	// Same meaning as Game.hostConnected (admin live games list).
	get hostConnected(): boolean {
		return Boolean(this.console || this.remotes.size);
	}

	// Swaps roles: this device gets the full console, the previous console becomes a remote.
	useConsoleHere(ws: WebSocket): void {
		if (!this.isHost(ws) || this.console === ws) {
			return;
		}
		if (this.console) {
			this.remotes.add(this.console);
		}
		this.remotes.delete(ws);
		this.console = ws;
		this.broadcast();
	}

	attachDisplay(ws: WebSocket): void {
		this.displays.add(ws);
		this.broadcast();
	}

	disconnect(ws: WebSocket): void {
		if (this.console === ws) {
			this.console = null;
		}
		this.remotes.delete(ws);
		this.displays.delete(ws);
		this.broadcast();
	}

	// Lobby

	addPlayer(rawName: unknown, avatar: string): void {
		this.requireLobby();
		const name = cleanPlayerName(rawName);
		assert(this.players.length < this.maxPlayers, 'Player limit reached', 409);
		this.requireFreeName(name, null);
		this.players.push({
			id: this.nextPlayerId++, name, avatar, rowId: null,
		});
		this.broadcast();
	}

	// Allowed during the game too (a typo spotted late), and logged so nobody wonders why a name changed.
	renamePlayer(playerId: unknown, rawName: unknown): void {
		const player = this.findPlayer(playerId);
		const name = cleanPlayerName(rawName);
		this.requireFreeName(name, player.id);
		if (name === player.name) {
			return;
		}
		if (this.phase !== 'lobby') {
			this.addLog('rename', { from: player.name, to: name });
		}
		player.name = name;
		if (player.rowId) {
			this.persist('rename player', 'UPDATE players SET nickname = $2 WHERE id = $1', [player.rowId, name]);
		}
		this.broadcast();
	}

	removePlayer(playerId: unknown): void {
		this.requireLobby();
		const player = this.findPlayer(playerId);
		this.players = this.players.filter((candidate) => candidate !== player);
		this.broadcast();
	}

	// The array order is the play order.
	movePlayer(playerId: unknown, delta: unknown): void {
		this.requireLobby();
		assert(delta === 1 || delta === -1, 'Invalid move');
		const player = this.findPlayer(playerId);
		const from = this.players.indexOf(player);
		const to = from + delta;
		if (to < 0 || to >= this.players.length) {
			return;
		}
		[this.players[from], this.players[to]] = [this.players[to], this.players[from]];
		this.broadcast();
	}

	shufflePlayers(): void {
		this.requireLobby();
		this.players = shuffled(this.players, this.randomInt);
		this.addLog('order', { order: this.players.map((player) => player.name).join(', ') });
		this.broadcast();
	}

	setSettings(settings: SpokenSettings): void {
		assert(this.phase === 'lobby', 'Settings can only change before the game starts', 409);
		this.settings = { ...settings };
		this.broadcast();
	}

	// Game

	async start(): Promise<void> {
		this.requireLobby();
		assert(this.players.length >= MIN_PLAYERS, 'Add at least two players', 409);
		const rounds = plannedRounds(this.players.length, this.quiz.questions.length, this.settings.rounds);
		assert(rounds > 0, 'Not enough questions for one round with this many players', 409);
		if (this.starting) {
			return;
		}
		this.starting = true;
		try {
			for (const player of this.players) {
				const { rows } = await pool.query<{ id: number }>(
					'INSERT INTO players (run_id, user_id, token, nickname, avatar) VALUES ($1, NULL, $2, $3, $4) RETURNING id',
					[
						this.runId,
						randomToken(),
						player.name,
						player.avatar,
					],
				);
				player.rowId = rows[0].id;
			}
		} finally {
			this.starting = false;
		}
		// Stopped while the players were being saved.
		if (this.phase !== 'lobby') {
			return;
		}
		this.schedule = planSchedule(this.players.map((player) => player.id), this.quiz.questions.length, this.settings.shuffle, this.settings.rounds, this.randomInt);
		this.turn = 0;
		this.phase = 'reading';
		this.addLog('start', { players: this.players.length, rounds });
		this.broadcast();
	}

	// The question shows on the projector at the moment the clock starts.
	startTimer(): void {
		assert(this.phase !== 'lobby' && this.phase !== 'finished', 'The game is not running', 409);
		assert(this.phase === 'reading', 'The timer is already running', 409);
		const now = Date.now();
		const scheduled = this.schedule[this.turn];
		this.results.push({
			playerId: scheduled.playerId,
			question: scheduled.question,
			answer: null,
			correct: false,
			points: 0,
			startedAt: now,
			endsAt: now + this.question.timeLimit * 1000,
			judgedAt: null,
			rebound: null,
		});
		this.phase = 'answering';
		this.scheduleTimeout();
		this.broadcast();
	}

	// The clock running out only stops the clock: the host still records what the player said at the buzzer.
	judge(payload: JudgePayload): void {
		assert(this.phase !== 'reading', 'Start the timer before judging', 409);
		assert(this.phase === 'answering' || this.phase === 'timeup', 'Nothing to judge right now', 409);
		const result = this.current!;
		const isRebound = Boolean(result.rebound);
		const attempt = result.rebound ?? result;
		const verdict = this.readVerdict(payload, isRebound ? result.answer : null);
		this.clearTimer();
		attempt.answer = verdict.answer;
		attempt.correct = verdict.correct;
		attempt.points = verdict.correct ? turnPoints(this.question.difficulty, isRebound) : 0;
		attempt.judgedAt = Date.now();
		this.persistAttempt(attempt, result.question);
		if (!isRebound && !verdict.correct && this.settings.rebound && this.players.length > 1) {
			this.startDraw(result);

			return;
		}
		this.phase = 'revealed';
		this.broadcast();
	}

	// More time for whoever is answering, from now or from the old end, whichever is later. Brings a timeup back.
	addTime(seconds: unknown): void {
		assert(Number.isInteger(seconds) && (seconds as number) >= MIN_EXTRA_TIME && (seconds as number) <= MAX_EXTRA_TIME, 'Extra time must be 5 to 60 seconds');
		assert(this.phase === 'answering' || this.phase === 'timeup', 'No clock is running', 409);
		const attempt = this.attempt!;
		attempt.endsAt = Math.max(Date.now(), attempt.endsAt) + (seconds as number) * 1000;
		this.phase = 'answering';
		this.scheduleTimeout();
		this.addLog('extraTime', { player: this.playerName(attempt.playerId), seconds: seconds as number });
		this.broadcast();
	}

	// A rebound never changes the turn order: the next turn is always the next scheduled one.
	next(): void {
		assert(this.phase === 'revealed', 'Finish this turn first', 409);
		if (this.turn + 1 >= this.schedule.length) {
			void this.finish();

			return;
		}
		this.turn++;
		this.phase = 'reading';
		this.broadcast();
	}

	// Ending early stays fair only at the end of a round: every player has then had the same number of questions.
	finishEarly(): void {
		assert(this.canFinish(), 'You can only end the game after a full round', 409);
		void this.finish();
	}

	// Fixes a past verdict in the open: the scores are worked out again and the change is logged.
	fix(turn: unknown, rebound: unknown, payload: JudgePayload): void {
		assert(Number.isInteger(turn) && this.results[turn as number], 'Turn not found', 404);
		assert(typeof rebound === 'boolean', 'Invalid correction');
		assert(turn !== this.turn || this.phase === 'revealed' || this.phase === 'finished', 'Wait until this turn is over to fix it', 409);
		const result = this.results[turn as number];
		const attempt = rebound ? result.rebound : result;
		assert(attempt && attempt.judgedAt !== null, 'Nothing to fix on this turn', 409);
		const question = this.quiz.questions[result.question];
		const verdict = this.readVerdict(payload, null, question);
		const before = attempt.correct;
		attempt.answer = verdict.answer;
		attempt.correct = verdict.correct;
		attempt.points = verdict.correct ? turnPoints(question.difficulty, rebound) : 0;
		this.persistAttempt(attempt, result.question);
		// The ranks were already saved when the game ended: keep them in step with the fix.
		if (this.phase === 'finished') {
			this.persist('save player standings', STANDINGS_SQL, this.standings());
		}
		this.addLog('fix', {
			player: this.playerName(attempt.playerId), question: (turn as number) + 1, from: before ? 'right' : 'wrong', to: verdict.correct ? 'right' : 'wrong',
		});
		this.broadcast();
	}

	// Ends the game right now (host's stop button), keeping what was judged so far.
	async stop(): Promise<void> {
		this.clearTimer();
		if (this.phase !== 'finished') {
			this.addLog('stop', {});
		}
		this.phase = 'finished';
		await this.saveResults();
		this.abort();
		if (games.get(this.quiz.id) === this) {
			games.delete(this.quiz.id);
		}
	}

	abort(): void {
		this.clearTimer();
		this.hostSockets().forEach((ws) => send(ws, { type: 'closed' }));
		this.displays.forEach((ws) => send(ws, { type: 'closed' }));
	}

	// Internals

	private get current(): TurnResult | undefined {
		return this.phase === 'lobby' || this.phase === 'reading' ? undefined : this.results[this.turn];
	}

	// Whoever is answering right now: the rebound player once drawn, else the turn's player.
	private get attempt(): Attempt | undefined {
		const result = this.current;

		return result && (result.rebound ?? result);
	}

	private get question(): Question {
		return this.quiz.questions[this.schedule[this.turn].question];
	}

	private canFinish(): boolean {
		return this.phase === 'revealed' && (this.turn + 1) % this.players.length === 0;
	}

	private requireLobby(): void {
		assert(this.phase === 'lobby', 'Players can only change before the game starts', 409);
	}

	private requireFreeName(name: string, exceptId: number | null): void {
		const taken = this.players.some((player) => player.id !== exceptId && player.name.toLowerCase() === name.toLowerCase());
		assert(!taken, 'Another player already has this name', 409);
	}

	private findPlayer(playerId: unknown): SpokenPlayer {
		const player = this.players.find((candidate) => candidate.id === playerId);
		if (!player) {
			throw new HttpError(404, 'Player not found');
		}

		return player;
	}

	private playerName(playerId: number): string {
		return this.players.find((player) => player.id === playerId)?.name ?? '?';
	}

	private readVerdict(payload: JudgePayload, excluded: number | null, question: Question = this.question): { answer: number | null; correct: boolean } {
		if (this.settings.judging === 'verdict') {
			assert(typeof payload?.correct === 'boolean', 'Invalid verdict');

			return { answer: null, correct: payload.correct };
		}
		const answer = payload?.answer;
		if (answer === null) {
			return { answer: null, correct: false };
		}
		assert(Number.isInteger(answer) && (answer as number) >= 0 && (answer as number) < question.answers.length, 'Invalid answer');
		assert(answer !== excluded, 'This answer was already given', 409);

		return { answer: answer as number, correct: question.answers[answer as number].isCorrect };
	}

	// The rebound player is drawn now, but nobody (not even the host) sees it until the countdown ends.
	private startDraw(result: TurnResult): void {
		const playerId = drawRebound(this.players.map((player) => player.id), result.playerId, this.results, this.randomInt)!;
		result.rebound = {
			playerId, answer: null, correct: false, points: 0, startedAt: 0, endsAt: 0, judgedAt: null,
		};
		this.phase = 'drawing';
		this.drawEndsAt = Date.now() + REBOUND_DRAW_MS;
		this.timer = setTimeout(() => this.revealRebound(), REBOUND_DRAW_MS);
		this.broadcast();
	}

	private revealRebound(): void {
		const rebound = this.current?.rebound;
		if (this.phase !== 'drawing' || !rebound) {
			return;
		}
		const now = Date.now();
		rebound.startedAt = now;
		rebound.endsAt = now + reboundSeconds(this.question.timeLimit) * 1000;
		this.phase = 'answering';
		this.addLog('draw', { player: this.playerName(rebound.playerId) });
		this.scheduleTimeout();
		this.broadcast();
	}

	private scheduleTimeout(): void {
		this.clearTimer();
		const attempt = this.attempt!;
		this.timer = setTimeout(() => {
			this.timer = null;
			if (this.phase === 'answering') {
				this.phase = 'timeup';
				this.broadcast();
			}
		}, Math.max(0, attempt.endsAt - Date.now()));
	}

	private clearTimer(): void {
		if (this.timer) {
			clearTimeout(this.timer);
			this.timer = null;
		}
	}

	private addLog(kind: SpokenLogKind, params: SpokenLogEntry['params']): void {
		this.log.push({ at: Date.now(), kind, params });
		if (this.log.length > LOG_LIMIT) {
			this.log.splice(0, this.log.length - LOG_LIMIT);
		}
	}

	private scores(): Map<number, SpokenScore> {
		const scores = computeSpokenScores(this.players.map((player) => player.id), this.results);

		return new Map(scores.map((score) => [score.playerId, score]));
	}

	// Stored like a phone answer, so the results page covers out-loud games. A right verdict without the option
	// (Right/Wrong judging) points at the first correct answer; a wrong one has no answer option.
	private persistAttempt(attempt: Attempt, questionIndex: number): void {
		const player = this.players.find((candidate) => candidate.id === attempt.playerId);
		if (!player?.rowId) {
			return;
		}
		const question = this.quiz.questions[questionIndex];
		const answer = attempt.answer !== null
			? question.answers[attempt.answer]
			: attempt.correct ? question.answers.find((candidate) => candidate.isCorrect) : undefined;
		this.persist(
			'save player answer',
			`WITH saved AS (
				INSERT INTO player_answers (player_id, question_id, answer_id, time_ms, points) VALUES ($1, $2, $3, $4, $5)
				ON CONFLICT (player_id, question_id) DO UPDATE SET answer_id = EXCLUDED.answer_id, points = EXCLUDED.points
			)
			UPDATE players SET score = $6 WHERE id = $1`,
			[
				player.rowId,
				question.id,
				answer?.id ?? null,
				Math.max(0, (attempt.judgedAt ?? attempt.startedAt) - attempt.startedAt),
				attempt.points,
				this.scores().get(player.id)!.score,
			],
		);
	}

	private persist(label: string, sql: string, params: unknown[]): void {
		this.writes = this.writes
			.then(async () => {
				await pool.query(sql, params);
			})
			.catch((error) => console.error(`Failed to ${label}`, error));
	}

	private async finish(): Promise<void> {
		this.clearTimer();
		this.phase = 'finished';
		this.addLog('finish', {});
		this.broadcast();
		await this.saveResults();
		setTimeout(() => {
			if (games.get(this.quiz.id) === this) {
				games.delete(this.quiz.id);
			}
		}, FINISHED_GAME_TTL_MS).unref();
	}

	// Final ranks and scores of the saved players, as STANDINGS_SQL parameters.
	private standings(): unknown[] {
		const scores = this.scores();
		const saved = this.players.filter((player) => player.rowId);

		return [saved.map((player) => player.rowId), saved.map((player) => scores.get(player.id)!.rank), saved.map((player) => scores.get(player.id)!.score)];
	}

	private async saveResults(): Promise<void> {
		await this.writes;
		try {
			if (this.players.some((player) => player.rowId)) {
				await pool.query(STANDINGS_SQL, this.standings());
			}
			await closeRun(this.quiz.id);
		} catch (error) {
			console.error('Failed to save player game results', error);
		}
	}

	// Views: each screen gets only what it may show, built here rather than hidden by the page.

	private turnView(): SpokenTurnView | null {
		if (this.phase === 'lobby' || this.turn < 0) {
			return null;
		}
		const scheduled = this.schedule[this.turn];
		const question = this.question;
		const result = this.current;
		const shown = this.phase !== 'reading';
		const attempt = this.attempt;
		const clockOn = this.phase === 'answering' || this.phase === 'timeup';
		const over = this.phase === 'revealed' || this.phase === 'finished';
		// Right/Wrong judging is an open question: the options are never shown, only the right answer at the end.
		const openQuestion = this.settings.judging === 'verdict';

		return {
			turn: this.turn,
			round: Math.floor(this.turn / this.players.length) + 1,
			playerId: scheduled.playerId,
			question: {
				index: scheduled.question,
				difficulty: question.difficulty,
				timeLimit: question.timeLimit,
				answersCount: question.answers.length,
				text: shown ? question.text : null,
				answers: shown && !openQuestion ? question.answers.map((answer) => answer.text) : null,
			},
			clock: clockOn && attempt
				? {
					playerId: attempt.playerId,
					rebound: Boolean(result?.rebound),
					remainingMs: this.phase === 'timeup' ? 0 : Math.max(0, attempt.endsAt - Date.now()),
					durationMs: attempt.endsAt - attempt.startedAt,
					running: this.phase === 'answering',
				}
				: null,
			draw: this.phase === 'drawing' ? { remainingMs: Math.max(0, this.drawEndsAt - Date.now()), durationMs: REBOUND_DRAW_MS } : null,
			main: result && result.judgedAt !== null ? verdictOf(result) : null,
			rebound: result?.rebound && result.rebound.judgedAt !== null ? verdictOf(result.rebound) : null,
			excluded: result?.rebound && this.settings.judging === 'choice' ? result.answer : null,
			correct: over ? correctIndexes(question) : null,
			answer: over && openQuestion ? correctIndexes(question).map((index) => question.answers[index].text).join(' / ') : null,
		};
	}

	private playersView(): SpokenPlayerPublic[] {
		const scores = this.scores();

		return this.players.map((player) => {
			const { playerId, ...score } = scores.get(player.id)!;

			return {
				id: playerId, name: player.name, avatar: player.avatar, ...score,
			};
		});
	}

	private displayState(): SpokenDisplayState {
		const rounds = this.schedule.length
			? this.schedule.length / this.players.length
			: plannedRounds(this.players.length, this.quiz.questions.length, this.settings.rounds);

		return {
			phase: this.phase,
			title: this.quiz.title,
			settings: { ...this.settings },
			players: this.playersView(),
			questionsCount: this.quiz.questions.length,
			plannedRounds: rounds,
			turnsCount: rounds * this.players.length,
			current: this.turnView(),
		};
	}

	private hostSockets(): WebSocket[] {
		return this.console ? [this.console, ...this.remotes] : [...this.remotes];
	}

	// The same for every host device but its role, built once per change.
	private hostState(display: SpokenDisplayState): Omit<SpokenHostState, 'isConsole'> {
		const preview = (index: number) => {
			const question = this.quiz.questions[index];

			return { text: question.text, answers: question.answers.map((answer) => answer.text), correct: correctIndexes(question) };
		};

		return {
			...display,
			maxPlayers: this.maxPlayers,
			displayToken: this.displayToken,
			displays: this.displays.size,
			consoleConnected: Boolean(this.console),
			remotesCount: this.remotes.size,
			secret: display.current ? preview(display.current.question.index) : null,
			upcoming: this.schedule.slice(this.turn + 1, this.turn + 1 + UPCOMING_COUNT).map((scheduled, offset) => ({
				turn: this.turn + 1 + offset, playerId: scheduled.playerId, question: scheduled.question, ...preview(scheduled.question),
			})),
			history: this.results.flatMap((result, turn) => (result.judgedAt === null
				? []
				: [
					{
						turn,
						question: result.question,
						...preview(result.question),
						main: verdictOf(result),
						rebound: result.rebound && result.rebound.judgedAt !== null ? verdictOf(result.rebound) : null,
					},
				])).reverse(),
			log: this.log.slice(-HOST_LOG_LIMIT).reverse(),
			canFinish: this.canFinish(),
		};
	}

	private broadcast(): void {
		const display = this.displayState();
		this.displays.forEach((ws) => send(ws, { type: 'spoken-display-state', state: display }));
		const host = this.hostState(display);
		this.hostSockets().forEach((ws) => send(ws, { type: 'spoken-host-state', state: { ...host, isConsole: this.console === ws } }));
	}
}
