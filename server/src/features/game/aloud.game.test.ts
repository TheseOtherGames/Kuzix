import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { pool } from '../../core/db/pool';
import { AloudGame } from './aloud.game';
import type { Quiz } from '../quiz/quiz.types';

const question = (id: number) => ({
	id,
	type: 'choice',
	text: `Q${id}`,
	timeLimit: 20,
	difficulty: 2,
	answers: [{ id: id * 10, text: 'right', isCorrect: true }, { id: id * 10 + 1, text: 'wrong', isCorrect: false }],
});

test('aloud: full rounds in turn, flat points, unanswered turns saved', async () => {
	let id = 0;
	const queries: unknown[][] = [];
	mock.method(pool, 'query', async (_sql: string, params: unknown[]) => {
		queries.push(params);

		return { rows: [{ id: ++id }] };
	});
	const quiz = {
		id: 1,
		title: 'T',
		revealMode: 'question',
		countdown: 0,
		code: null,
		questions: [
			1,
			2,
			3,
			4,
			5,
		].map(question),
	} as unknown as Quiz;
	const game = new AloudGame(quiz, 1);
	await game.addGuest('Alice', 'a', 30);
	await game.addGuest('Bobby', 'b', 30);
	// 5 questions, 2 players: 2 full rounds, the 5th question is left out.
	assert.equal(game.questionsCount, 4);

	const [alice, bobby] = [...game.players.values()];
	game.next();
	game.judge(0);
	assert.equal(alice.score, 400);
	assert.equal(game.phase, 'reveal');

	game.next();
	game.judge(null);
	assert.equal(bobby.score, 0);
	assert.equal(game.phase, 'reveal');
	await assert.rejects(game.addGuest('Carol', 'c', 30), /started/);

	game.next();
	game.judge(1);
	assert.equal(alice.score, 400);
	game.kick(bobby.id);
	assert.equal(game.players.size, 2);

	game.next();
	game.judge(0);
	assert.equal(bobby.score, 400);
	game.next();
	assert.equal(game.phase, 'end');
	// Bobby's skipped turn is a row with no answer (game writes are chained, let them run).
	await new Promise((resolve) => setImmediate(resolve));
	assert.ok(queries.some((params) => params[0] === bobby.id && params[2] === null));
	game.abort();
	mock.restoreAll();
	await pool.end();
});

test('aloud: needs a question per player', async () => {
	let id = 0;
	mock.method(pool, 'query', async () => ({ rows: [{ id: ++id }] }));
	const game = new AloudGame({ revealMode: 'question', countdown: 0, questions: [question(1)] } as unknown as Quiz, 1);
	await game.addGuest('Alice', 'a', 30);
	await assert.rejects(game.addGuest('Bobby', 'b', 30), /at least one question/);
	mock.restoreAll();
});
