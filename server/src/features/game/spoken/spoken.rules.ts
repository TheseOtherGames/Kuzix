import { randomInt as cryptoRandomInt } from 'node:crypto';
import { POINTS_PER_DIFFICULTY, computeRanks } from '../scoring';

// Everything that decides who plays what and who scores what lives here, with no I/O,
// so the fairness rules can be tested on their own (spoken.rules.test.ts).

// Returns an integer in [0, max). Injected in tests; crypto in the game, so nobody can predict a draw.
export type RandomInt = (max: number) => number;

export const secureRandomInt: RandomInt = (max) => cryptoRandomInt(max);

export interface ScheduledTurn {
	playerId: number;
	// 0-based position of the question in the quiz.
	question: number;
}

// One attempt at a question: the turn's player, or the player that got the rebound.
export interface Attempt {
	playerId: number;
	// Answer option picked (choice judging), null when not known (Right/Wrong judging or no answer).
	answer: number | null;
	correct: boolean;
	points: number;
	startedAt: number;
	endsAt: number;
	// Set once judged: the moment the host recorded it.
	judgedAt: number | null;
}

export interface TurnResult extends Attempt {
	question: number;
	// Drawn among the other players after a wrong answer. Its playerId stays secret until the draw is revealed.
	rebound: Attempt | null;
}

export const shuffled = <T>(items: readonly T[], randomInt: RandomInt): T[] => {
	const copy = [...items];
	for (let index = copy.length - 1; index > 0; index--) {
		const other = randomInt(index + 1);
		[copy[index], copy[other]] = [copy[other], copy[index]];
	}

	return copy;
};

// Full rounds only, so every player gets the same number of questions: floor(questions / players), capped by `rounds`.
export const plannedRounds = (playersCount: number, questionsCount: number, rounds: number | null): number => {
	if (!playersCount) {
		return 0;
	}
	const max = Math.floor(questionsCount / playersCount);

	return rounds ? Math.min(rounds, max) : max;
};

// Deals the questions round by round: turn r*n+i goes to player i. Questions left over are not played.
export const planSchedule = (
	playerIds: readonly number[],
	questionsCount: number,
	shuffle: boolean,
	rounds: number | null,
	randomInt: RandomInt = secureRandomInt,
): ScheduledTurn[] => {
	const order = Array.from({ length: questionsCount }, (_, index) => index);
	const questions = shuffle ? shuffled(order, randomInt) : order;
	const total = plannedRounds(playerIds.length, questionsCount, rounds) * playerIds.length;

	return questions.slice(0, total).map((question, turn) => ({ playerId: playerIds[turn % playerIds.length], question }));
};

// Rebounds received so far, per player.
export const reboundCounts = (results: readonly TurnResult[]): Map<number, number> => {
	const counts = new Map<number, number>();
	for (const result of results) {
		if (result.rebound) {
			counts.set(result.rebound.playerId, (counts.get(result.rebound.playerId) ?? 0) + 1);
		}
	}

	return counts;
};

// Every other player is a candidate, but only those with the fewest rebounds received are kept:
// every player gets a rebound before any player gets a second one. Then a uniform random pick.
export const drawRebound = (
	playerIds: readonly number[],
	missedBy: number,
	results: readonly TurnResult[],
	randomInt: RandomInt = secureRandomInt,
): number | null => {
	const candidates = playerIds.filter((playerId) => playerId !== missedBy);
	if (!candidates.length) {
		return null;
	}
	const counts = reboundCounts(results);
	const fewest = Math.min(...candidates.map((playerId) => counts.get(playerId) ?? 0));
	const kept = candidates.filter((playerId) => (counts.get(playerId) ?? 0) === fewest);

	return kept[randomInt(kept.length)];
};

// Flat points: answers are spoken, so a speed bonus would only measure how fast the host clicks.
export const turnPoints = (difficulty: number, rebound: boolean): number => {
	const points = difficulty * POINTS_PER_DIFFICULTY;

	return rebound ? Math.round(points / 2) : points;
};

export interface SpokenScore {
	playerId: number;
	score: number;
	// Own turns answered right / played.
	correct: number;
	played: number;
	rebounds: number;
	reboundWins: number;
	rank: number;
}

// Scores are never stored as running totals: they are worked out again from the judged attempts,
// so fixing a past verdict moves every score and rank with it and nothing can drift.
export const computeSpokenScores = (playerIds: readonly number[], results: readonly TurnResult[]): SpokenScore[] => {
	const scores = playerIds.map((playerId): Omit<SpokenScore, 'rank'> => {
		let score = 0;
		let correct = 0;
		let played = 0;
		let rebounds = 0;
		let reboundWins = 0;
		for (const result of results) {
			if (result.playerId === playerId && result.judgedAt !== null) {
				played++;
				correct += result.correct ? 1 : 0;
				score += result.points;
			}
			if (result.rebound?.playerId === playerId && result.rebound.judgedAt !== null) {
				rebounds++;
				reboundWins += result.rebound.correct ? 1 : 0;
				score += result.rebound.points;
			}
		}

		return {
			playerId, score, correct, played, rebounds, reboundWins,
		};
	});
	const ranks = computeRanks(scores.map((entry) => entry.score));

	return scores.map((entry, index) => ({ ...entry, rank: ranks[index] }));
};
