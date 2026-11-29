import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeSpokenScores, drawRebound, planSchedule, plannedRounds, reboundCounts, shuffled, turnPoints, type TurnResult } from './spoken.rules';

// Small seeded PRNG so failures can be replayed.
const seeded = (seed: number) => (max: number): number => {
	seed = (seed * 1103515245 + 12345) % 2 ** 31;

	return seed % max;
};

const judged = (playerId: number, correct: boolean, points: number, rebound: TurnResult['rebound'] = null): TurnResult => ({
	playerId, question: 0, answer: null, correct, points, startedAt: 0, endsAt: 0, judgedAt: 1, rebound,
});

const reboundBy = (playerId: number, correct = false, points = 0): NonNullable<TurnResult['rebound']> => ({
	playerId, answer: null, correct, points, startedAt: 0, endsAt: 0, judgedAt: 1,
});

test('plannedRounds plays full rounds only, capped by the rounds setting', () => {
	assert.equal(plannedRounds(13, 100, null), 7);
	assert.equal(plannedRounds(13, 100, 3), 3);
	assert.equal(plannedRounds(13, 100, 50), 7);
	assert.equal(plannedRounds(4, 3, null), 0);
	assert.equal(plannedRounds(0, 10, null), 0);
});

test('planSchedule gives every player the same number of different questions', () => {
	const players = Array.from({ length: 13 }, (_, index) => index + 1);
	const schedule = planSchedule(players, 100, true, null);
	assert.equal(schedule.length, 91);
	assert.equal(new Set(schedule.map((turn) => turn.question)).size, 91);
	assert.ok(schedule.every((turn) => turn.question >= 0 && turn.question < 100));
	for (const player of players) {
		assert.equal(schedule.filter((turn) => turn.playerId === player).length, 7);
	}
	// Turn r*n+i goes to player i: the play order never changes.
	schedule.forEach((turn, index) => assert.equal(turn.playerId, players[index % players.length]));
});

test('planSchedule keeps the quiz order when shuffle is off', () => {
	assert.deepEqual(planSchedule([7, 8], 5, false, null), [
		{ playerId: 7, question: 0 },
		{ playerId: 8, question: 1 },
		{ playerId: 7, question: 2 },
		{ playerId: 8, question: 3 },
	]);
	assert.deepEqual(planSchedule([7, 8], 5, false, 1).map((turn) => turn.question), [0, 1]);
});

test('shuffled is a permutation and leaves its input alone', () => {
	const input = Array.from({ length: 50 }, (_, index) => index);
	const output = shuffled(input, seeded(3));
	assert.deepEqual([...output].sort((first, second) => first - second), input);
	assert.notDeepEqual(output, input);
	assert.deepEqual(input, Array.from({ length: 50 }, (_, index) => index));
});

test('drawRebound never picks the player that missed', () => {
	const random = seeded(1);
	for (let index = 0; index < 500; index++) {
		assert.notEqual(drawRebound([1, 2, 3], 2, [], random), 2);
	}
	assert.equal(drawRebound([1], 1, []), null);
});

test('drawRebound keeps only the candidates with the fewest rebounds', () => {
	const results = [judged(1, false, 0, reboundBy(2)), judged(3, false, 0, reboundBy(4))];
	// 2 and 4 already had one; 3 missed, so 1 is the only player on zero.
	for (let index = 0; index < 50; index++) {
		assert.equal(drawRebound([
			1,
			2,
			3,
			4,
		], 3, results, seeded(index)), 1);
	}
	// 1 missed: the candidates on zero are 3 only.
	assert.equal(drawRebound([
		1,
		2,
		3,
		4,
	], 1, results, seeded(9)), 3);
});

test('drawRebound always picks a candidate with the fewest rebounds so far', () => {
	const players = [
		1,
		2,
		3,
		4,
		5,
	];
	const results: TurnResult[] = [];
	const random = seeded(42);
	for (let turn = 0; turn < 200; turn++) {
		const missedBy = players[turn % players.length];
		const counts = reboundCounts(results);
		const candidates = players.filter((player) => player !== missedBy);
		const fewest = Math.min(...candidates.map((player) => counts.get(player) ?? 0));
		const picked = drawRebound(players, missedBy, results, random)!;
		assert.equal(counts.get(picked) ?? 0, fewest);
		results.push(judged(missedBy, false, 0, reboundBy(picked)));
	}
});

test('drawRebound is uniform among the kept candidates', () => {
	const hits = new Map<number, number>();
	const random = seeded(7);
	for (let index = 0; index < 6000; index++) {
		const picked = drawRebound([
			1,
			2,
			3,
			4,
		], 4, [], random)!;
		hits.set(picked, (hits.get(picked) ?? 0) + 1);
	}
	for (const player of [1, 2, 3]) {
		assert.ok(Math.abs(hits.get(player)! - 2000) < 200, `player ${player} drawn ${hits.get(player)} times`);
	}
});

test('turnPoints is flat, half for a rebound', () => {
	assert.equal(turnPoints(1, false), 200);
	assert.equal(turnPoints(3, false), 600);
	assert.equal(turnPoints(3, true), 300);
	assert.equal(turnPoints(5, true), 500);
});

test('computeSpokenScores works scores out from the results, ties share a rank', () => {
	const results = [
		judged(1, true, 200),
		judged(2, false, 0, reboundBy(3, true, 100)),
		judged(3, true, 100),
		// Judging not finished yet: does not count.
		{ ...judged(1, true, 400), judgedAt: null },
	];
	const scores = computeSpokenScores([1, 2, 3], results);
	assert.deepEqual(scores, [
		{
			playerId: 1, score: 200, correct: 1, played: 1, rebounds: 0, reboundWins: 0, rank: 1,
		},
		{
			playerId: 2, score: 0, correct: 0, played: 1, rebounds: 0, reboundWins: 0, rank: 3,
		},
		{
			playerId: 3, score: 200, correct: 1, played: 1, rebounds: 1, reboundWins: 1, rank: 1,
		},
	]);
});
