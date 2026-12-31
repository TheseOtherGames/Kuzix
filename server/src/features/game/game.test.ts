import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { pool } from '../../core/db/pool';
import { Game } from './game';
import type { Quiz } from '../quiz/quiz.types';

test('addPlayer stops at maxPlayers, even with parallel joins', async () => {
	let id = 0;
	mock.method(pool, 'query', async () => ({ rows: [{ id: ++id }] }));
	const game = new Game({ revealMode: 'live', countdown: 0, questions: [] } as unknown as Quiz, 1);
	const joins = Array.from({ length: 5 }, () => game.addPlayer(null as never, 'Bob', 'a', null, 3));
	const results = await Promise.allSettled(joins);
	assert.equal(results.filter((r) => r.status === 'fulfilled').length, 3);
	await assert.rejects(game.addPlayer(null as never, 'Bob', 'a', null, 3), /This game is full/);
	mock.restoreAll();
});

test('a question outlives a moment with nobody connected, but not the last answer', async () => {
	let id = 0;
	mock.method(pool, 'query', async () => ({ rows: [{ id: ++id }] }));
	const answers = [{ id: 1, text: 'a', isCorrect: true }, { id: 2, text: 'b', isCorrect: false }];
	const question = {
		id: 1, type: 'choice', text: 'q', timeLimit: 60, difficulty: 1, answers,
	};
	const game = new Game({
		id: 1, revealMode: 'question', countdown: 0, rankingEvery: 0, questions: [question],
	} as unknown as Quiz, 1);
	const socket = (): never => ({ readyState: 1, send: () => {}, close: () => {} }) as never;
	const phone = socket();
	const player = await game.addPlayer(phone, 'Bob', 'a', null, 3);
	game.next();
	game.disconnect(phone);
	assert.equal(game.phase, 'question');
	game.attachPlayer(player, socket());
	game.answer(player, 0);
	assert.equal(game.phase, 'reveal');
	game.abort();
	mock.restoreAll();
	await pool.end();
});
