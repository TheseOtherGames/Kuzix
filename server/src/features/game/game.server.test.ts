import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mock, test } from 'node:test';
import { WebSocket } from 'ws';
import { pool } from '../../core/db/pool';
import type { Quiz } from '../quiz/quiz.types';
import { Game } from './game';
import { attachGameServer, isAllowedOrigin } from './game.server';
import type { PlayerState } from './game.types';

test('an oversized frame closes its socket, not the server', async () => {
	const server = createServer();
	attachGameServer(server);
	await once(server.listen(0), 'listening');
	const url = `ws://localhost:${(server.address() as AddressInfo).port}/ws`;
	const attacker = new WebSocket(url);
	await once(attacker, 'open');
	attacker.send('x'.repeat(70_000));
	const [code] = await once(attacker, 'close');
	assert.equal(code, 1009);
	const next = new WebSocket(url);
	await once(next, 'open');
	next.terminate();
	server.close();
});

test('only pages of the same host may open a game socket', () => {
	assert.ok(isAllowedOrigin('https://kuzix.fr', 'kuzix.fr'));
	assert.ok(isAllowedOrigin('http://192.168.1.10:5173', '192.168.1.10'));
	assert.ok(isAllowedOrigin(undefined, 'kuzix.fr'));
	assert.ok(!isAllowedOrigin('https://evil.example', 'kuzix.fr'));
	assert.ok(!isAllowedOrigin('null', 'kuzix.fr'));
});

test('a score only moves at the reveal, and an aborted game lets go of its sockets', async () => {
	mock.method(pool, 'query', async () => ({ rows: [{ id: 1 }] }));
	const sent: { type: string; state?: PlayerState }[] = [];
	const ws = { readyState: WebSocket.OPEN, send: (raw: string) => sent.push(JSON.parse(raw)), close: mock.fn() };
	const answers = [{ id: 1, text: 'right', isCorrect: true }, { id: 2, text: 'wrong', isCorrect: false }];
	const question = {
		id: 1, type: 'choice', text: 'Q', timeLimit: 20, difficulty: 2, answers,
	};
	const game = new Game({
		id: 1, revealMode: 'question', countdown: 0, rankingEvery: 0, questions: [question],
	} as unknown as Quiz, 1);
	const player = await game.addPlayer(ws as unknown as WebSocket, 'Alice', 'a', null, 30);
	game.next();
	// A second connected player keeps the question open after the first answer.
	const other = {
		...player, id: 2, ws: { ...ws, send: () => {} } as unknown as WebSocket, answers: new Map(),
	};
	game.players.set(2, other);
	game.answer(player, 0);
	assert.equal(sent.at(-1)?.state?.phase, 'question');
	assert.equal(sent.at(-1)?.state?.me.score, 0);
	game.answer(other, 1);
	assert.equal(sent.at(-1)?.state?.phase, 'reveal');
	assert.equal(sent.at(-1)?.state?.me.score, player.score);
	assert.ok(player.score > 0);
	game.abort();
	assert.equal(sent.at(-1)?.type, 'closed');
	assert.equal(player.ws, null);
	assert.equal(game.phase, 'end');
	assert.ok(ws.close.mock.callCount() > 0);
	// Let the queued answer writes reach the mock before it goes.
	await new Promise(setImmediate);
	mock.restoreAll();
	await pool.end();
});
