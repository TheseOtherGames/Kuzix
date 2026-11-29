import type { GameMode } from '../quiz/quiz.types';
import { HttpError } from '../../core/httpError';
import { POINTS_PER_DIFFICULTY } from './scoring';
import { Game, type GamePlayer } from './game';

// Played out loud, no phones: the host adds the players in the lobby, each question goes to one player
// in turn (join order), the player says their answer and the host taps it (or "no answer").
export class AloudGame extends Game {
	override readonly mode: GameMode = 'aloud';

	// Full rounds only, so everyone gets as many questions; the questions left over are not played.
	override get questionsCount(): number {
		const playersCount = this.players.size;

		return playersCount ? Math.floor(this.quiz.questions.length / playersCount) * playersCount : this.quiz.questions.length;
	}

	protected override turnPlayer(): GamePlayer | null {
		const players = [...this.players.values()];

		return players[this.index % players.length] ?? null;
	}

	// Flat points: the answer is spoken, a speed bonus would only measure how fast the host taps.
	protected override points(): number {
		return this.question.difficulty * POINTS_PER_DIFFICULTY;
	}

	protected override everyoneAnswered(): boolean {
		return Boolean(this.turnPlayer()?.answers.has(this.index));
	}

	// A turn without an answer is still saved, so the results know this question was asked to this player.
	protected override closeQuestion(): void {
		const player = this.turnPlayer();
		if (player && !player.answers.has(this.index)) {
			this.saveAnswer(player, null, 0);
		}
		super.closeQuestion();
	}

	async addGuest(nickname: string, avatar: string, maxPlayers: number): Promise<void> {
		if (this.phase !== 'lobby') {
			throw new HttpError(409, 'The game has started, players can no longer be added');
		}
		if (this.players.size >= this.quiz.questions.length) {
			throw new HttpError(409, 'Every player needs at least one question');
		}
		await this.addPlayer(null, nickname, avatar, null, maxPlayers);
	}

	// The turn order is set at the start: removing someone later would shift every turn.
	override kick(playerId: number): void {
		if (this.phase === 'lobby') {
			super.kick(playerId);
		}
	}

	// index null = the player gave no answer: the question closes with nothing scored.
	judge(index: number | null): void {
		const player = this.turnPlayer();
		if (!player || this.paused || this.phase !== 'question') {
			return;
		}
		if (index === null) {
			this.closeQuestion();

			return;
		}
		this.answer(player, index);
	}
}
