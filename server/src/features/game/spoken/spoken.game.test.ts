import assert from 'node:assert/strict';
import { after, beforeEach, mock, test } from 'node:test';
import type { WebSocket } from 'ws';
import { pool } from '../../../core/db/pool';
import type { Quiz } from '../../quiz/quiz.types';
import type { ServerMessage } from '../game.types';
import { games } from '../game.registry';
import { REBOUND_DRAW_MS, SpokenGame, reboundSeconds } from './spoken.game';
import { handleSpokenCommand } from './spoken.server';
import type { SpokenDisplayState, SpokenHostState } from './spoken.types';

// Fake sockets record what the server sends them.
interface FakeSocket {
	ws: WebSocket;
	messages: ServerMessage[];
	closed: boolean;
}

const fakeSocket = (): FakeSocket => {
	const socket: FakeSocket = { ws: null as never, messages: [], closed: false };
	socket.ws = {
		readyState: 1,
		send: (raw: string) => socket.messages.push(JSON.parse(raw)),
		close: () => {
			socket.closed = true;
		},
	} as unknown as WebSocket;

	return socket;
};

const lastDisplay = (socket: FakeSocket): SpokenDisplayState => {
	const message = socket.messages.findLast((candidate) => candidate.type === 'spoken-display-state');
	assert.ok(message && message.type === 'spoken-display-state');

	return message.state;
};

const lastHost = (socket: FakeSocket): SpokenHostState => {
	const message = socket.messages.findLast((candidate) => candidate.type === 'spoken-host-state');
	assert.ok(message && message.type === 'spoken-host-state');

	return message.state;
};

// Question q: 4 options, option q % 4 is right, difficulty 1 to 3.
const makeQuiz = (count: number): Quiz => ({
	id: 1,
	uid: 'quiz',
	code: null,
	ownerId: 1,
	title: 'Out-loud quiz',
	revealMode: 'question',
	countdown: 0,
	questions: Array.from({ length: count }, (_, q) => ({
		id: 100 + q,
		text: `Secret question #${q}#`,
		timeLimit: 20,
		difficulty: (q % 3) + 1,
		answers: Array.from({ length: 4 }, (_, a) => ({ id: 1000 + q * 10 + a, text: `Option #${q}.${a}#`, isCorrect: a === q % 4 })),
	})),
});

const correctOf = (quiz: Quiz, questionIndex: number): number => quiz.questions[questionIndex].answers.findIndex((answer) => answer.isCorrect);
const wrongOf = (quiz: Quiz, questionIndex: number): number => (correctOf(quiz, questionIndex) + 1) % 4;

// Deterministic draws in tests; the game itself uses crypto.
const seeded = (seed: number) => (max: number): number => {
	seed = (seed * 1103515245 + 12345) % 2 ** 31;

	return seed % max;
};

let queries: { sql: string; params: unknown[] }[] = [];

// Game DB writes go through a promise queue: let it drain before looking at the queries.
const flush = async (): Promise<void> => {
	for (let index = 0; index < 5; index++) {
		await new Promise(setImmediate);
	}
};

beforeEach(() => {
	queries = [];
	let id = 0;
	mock.timers.reset();
	mock.restoreAll();
	mock.method(pool, 'query', async (sql: string, params: unknown[] = []) => {
		queries.push({ sql, params });

		return { rows: [{ id: ++id }], rowCount: 1 };
	});
	mock.method(pool, 'connect', async () => ({
		query: async (sql: string, params: unknown[] = []) => {
			queries.push({ sql, params });

			return { rows: [], rowCount: 0 };
		},
		release: () => undefined,
	}));
	mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
});

after(async () => {
	await flush();
	mock.timers.reset();
	mock.restoreAll();
	await pool.end();
});

const setup = async (options: { players?: number; questions?: number; settings?: Partial<SpokenGame['settings']> } = {}) => {
	const quiz = makeQuiz(options.questions ?? 6);
	const game = new SpokenGame(quiz, 9, 'a'.repeat(32), seeded(5));
	games.set(quiz.id, game);
	const host = fakeSocket();
	const display = fakeSocket();
	game.attachHost(host.ws);
	game.attachDisplay(display.ws);
	for (let index = 0; index < (options.players ?? 3); index++) {
		game.addPlayer(`Player ${index + 1}`, 'fox');
	}
	game.setSettings({ ...game.settings, shuffle: false, ...options.settings });

	return {
		quiz, game, host, display,
	};
};

// Checks every projector message for anything it must not show yet.
const assertNoLeaks = (quiz: Quiz, display: FakeSocket): void => {
	const started = new Set<number>();
	for (const message of display.messages) {
		assert.ok(message.type === 'spoken-display-state' || message.type === 'closed', `unexpected ${message.type} on the projector`);
		if (message.type !== 'spoken-display-state') {
			continue;
		}
		const state = message.state;
		const raw = JSON.stringify(state);
		for (const key of [
			'secret',
			'upcoming',
			'history',
			'log',
			'displayToken',
			'isCorrect',
		]) {
			assert.ok(!raw.includes(`"${key}"`), `projector got ${key}`);
		}
		const current = state.current;
		if (current && state.phase !== 'reading') {
			started.add(current.question.index);
		}
		// No question text or option before its clock starts.
		quiz.questions.forEach((question, index) => {
			if (!started.has(index)) {
				assert.ok(!raw.includes(question.text), `question ${index} shown before its clock (${state.phase})`);
				assert.ok(!raw.includes(question.answers[0].text), `options of ${index} shown before its clock`);
			}
		});
		if (state.phase === 'reading') {
			assert.equal(current?.question.text, null);
			assert.equal(current?.question.answers, null);
		}
		if (state.phase !== 'revealed' && state.phase !== 'finished') {
			assert.equal(current?.correct ?? null, null, `answer shown during ${state.phase}`);
		}
		if (state.phase === 'drawing') {
			assert.equal(current?.clock, null);
			assert.equal(current?.rebound, null);
			assert.ok(current?.draw);
		}
	}
};

test('lobby: names are cleaned, unique ignoring case, and limited', async () => {
	const { game, host } = await setup({ players: 0 });
	game.addPlayer('  Les   Bleus ', 'fox');
	assert.equal(game.players[0].name, 'Les Bleus');
	assert.throws(() => game.addPlayer('les bleus', 'fox'), /already has this name/);
	assert.throws(() => game.addPlayer('', 'fox'), /1 to 24 characters/);
	assert.throws(() => game.addPlayer('x'.repeat(25), 'fox'), /1 to 24 characters/);
	assert.throws(() => game.addPlayer(42, 'fox'), /1 to 24 characters/);
	game.maxPlayers = 2;
	game.addPlayer('Rouges', 'cat');
	assert.throws(() => game.addPlayer('Verts', 'cat'), /Player limit reached/);
	assert.throws(() => game.renamePlayer(game.players[1].id, 'LES BLEUS'), /already has this name/);
	game.renamePlayer(game.players[1].id, 'Jaunes');
	assert.deepEqual(lastHost(host).players.map((player) => player.name), ['Les Bleus', 'Jaunes']);
	assert.throws(() => game.removePlayer(999), /Player not found/);
});

test('lobby: order can be moved and drawn, players removed', async () => {
	const { game } = await setup({ players: 4 });
	const ids = game.players.map((player) => player.id);
	game.movePlayer(ids[0], 1);
	assert.deepEqual(game.players.map((player) => player.id), [
		ids[1],
		ids[0],
		ids[2],
		ids[3],
	]);
	game.movePlayer(ids[1], -1);
	assert.deepEqual(game.players.map((player) => player.id), [
		ids[1],
		ids[0],
		ids[2],
		ids[3],
	]);
	assert.throws(() => game.movePlayer(ids[0], 2), /Invalid move/);
	game.shufflePlayers();
	assert.deepEqual(game.players.map((player) => player.id).sort(), [...ids].sort());
	game.removePlayer(ids[2]);
	assert.equal(game.players.length, 3);
});

test('start needs two players and enough questions for one round, then locks the players', async () => {
	const lonely = await setup({ players: 1 });
	await assert.rejects(lonely.game.start(), /at least two players/);
	const crowded = await setup({ players: 4, questions: 3 });
	await assert.rejects(crowded.game.start(), /Not enough questions/);

	const { game, host } = await setup({ players: 3, questions: 7 });
	await game.start();
	const inserts = queries.filter((query) => query.sql.startsWith('INSERT INTO players'));
	assert.equal(inserts.length, 3);
	assert.deepEqual(inserts.map((query) => query.params[2]), ['Player 1', 'Player 2', 'Player 3']);
	assert.ok(inserts.every((query) => query.params[0] === 9));
	const state = lastHost(host);
	assert.equal(state.phase, 'reading');
	// 7 questions, 3 players: 2 full rounds, one question unused.
	assert.equal(state.plannedRounds, 2);
	assert.equal(state.turnsCount, 6);
	assert.throws(() => game.addPlayer('Late', 'fox'), /before the game starts/);
	assert.throws(() => game.removePlayer(game.players[0].id), /before the game starts/);
	assert.throws(() => game.movePlayer(game.players[0].id, 1), /before the game starts/);
	assert.throws(() => game.shufflePlayers(), /before the game starts/);
	assert.throws(() => game.setSettings(game.settings), /before the game starts/);
	await assert.rejects(game.start(), /before the game starts/);
	// Renaming stays possible, and is logged.
	game.renamePlayer(game.players[0].id, 'Les As');
	await flush();
	assert.equal(lastHost(host).log[0].kind, 'rename');
	assert.deepEqual(lastHost(host).log[0].params, { from: 'Player 1', to: 'Les As' });
	assert.ok(queries.some((query) => query.sql.startsWith('UPDATE players SET nickname') && query.params[1] === 'Les As'));
});

test('turn flow: no judging before the clock, the question appears with the clock', async () => {
	const {
		quiz, game, host, display,
	} = await setup();
	await game.start();
	assert.throws(() => game.judge({ answer: 0 }), /Start the timer before judging/);
	assert.throws(() => game.next(), /Finish this turn first/);
	assert.throws(() => game.addTime(10), /No clock is running/);
	const reading = lastDisplay(display);
	assert.equal(reading.current?.question.text, null);
	assert.equal(reading.current?.playerId, game.players[0].id);
	// The host already sees the question and the answer.
	assert.equal(lastHost(host).secret?.text, quiz.questions[0].text);
	assert.deepEqual(lastHost(host).secret?.correct, [0]);

	game.startTimer();
	assert.throws(() => game.startTimer(), /already running/);
	const answering = lastDisplay(display);
	assert.equal(answering.phase, 'answering');
	assert.equal(answering.current?.question.text, quiz.questions[0].text);
	assert.equal(answering.current?.clock?.remainingMs, 20_000);
	assert.equal(answering.current?.clock?.running, true);

	game.judge({ answer: correctOf(quiz, 0) });
	const revealed = lastDisplay(display);
	assert.equal(revealed.phase, 'revealed');
	assert.deepEqual(revealed.current?.correct, [0]);
	assert.deepEqual(revealed.current?.main, {
		playerId: game.players[0].id, answer: 0, correct: true, points: 200,
	});
	assert.equal(revealed.players[0].score, 200);
	assert.throws(() => game.judge({ answer: 0 }), /Nothing to judge/);
	game.next();
	assert.equal(lastDisplay(display).phase, 'reading');
	assert.equal(lastDisplay(display).current?.playerId, game.players[1].id);
	assertNoLeaks(quiz, display);
});

test('the clock runs out on the server, extra time brings it back and is logged', async () => {
	const {
		quiz, game, host, display,
	} = await setup();
	await game.start();
	game.startTimer();
	mock.timers.tick(19_999);
	assert.equal(lastDisplay(display).phase, 'answering');
	mock.timers.tick(1);
	assert.equal(lastDisplay(display).phase, 'timeup');
	assert.equal(lastDisplay(display).current?.clock?.remainingMs, 0);
	assert.throws(() => game.addTime(4), /5 to 60 seconds/);
	assert.throws(() => game.addTime(61), /5 to 60 seconds/);
	assert.throws(() => game.addTime('10'), /5 to 60 seconds/);
	game.addTime(10);
	const back = lastDisplay(display);
	assert.equal(back.phase, 'answering');
	assert.equal(back.current?.clock?.remainingMs, 10_000);
	assert.equal(back.current?.clock?.durationMs, 30_000);
	// Extra time while running adds to the old end.
	mock.timers.tick(4_000);
	game.addTime(5);
	assert.equal(lastDisplay(display).current?.clock?.remainingMs, 11_000);
	assert.deepEqual(lastHost(host).log.map((entry) => entry.kind), ['extraTime', 'extraTime', 'start']);
	mock.timers.tick(11_000);
	assert.equal(lastDisplay(display).phase, 'timeup');
	// The host can still record what was said at the buzzer.
	game.judge({ answer: correctOf(quiz, 0) });
	assert.equal(lastDisplay(display).phase, 'revealed');
});

test('rebound: drawn in secret, revealed after the countdown, half points, ruled-out option refused', async () => {
	const {
		quiz, game, host, display,
	} = await setup({ players: 3 });
	await game.start();
	game.startTimer();
	const missed = wrongOf(quiz, 0);
	game.judge({ answer: missed });
	const drawing = lastDisplay(display);
	assert.equal(drawing.phase, 'drawing');
	assert.equal(drawing.current?.draw?.remainingMs, REBOUND_DRAW_MS);
	assert.deepEqual(drawing.current?.main, {
		playerId: game.players[0].id, answer: missed, correct: false, points: 0,
	});
	// Neither screen knows the drawn player yet.
	const hostDrawing = lastHost(host);
	assert.equal(hostDrawing.current?.clock, null);
	assert.equal(hostDrawing.current?.rebound, null);
	assert.ok(!hostDrawing.log.some((entry) => entry.kind === 'draw'));
	assert.equal(hostDrawing.history[0].rebound, null);
	assert.throws(() => game.judge({ answer: 0 }), /Nothing to judge/);
	assert.throws(() => game.next(), /Finish this turn first/);

	mock.timers.tick(REBOUND_DRAW_MS);
	const rebound = lastDisplay(display);
	assert.equal(rebound.phase, 'answering');
	assert.equal(rebound.current?.clock?.rebound, true);
	assert.notEqual(rebound.current?.clock?.playerId, game.players[0].id);
	assert.equal(rebound.current?.clock?.remainingMs, reboundSeconds(20) * 1000);
	assert.equal(rebound.current?.excluded, missed);
	assert.equal(lastHost(host).log[0].kind, 'draw');
	assert.throws(() => game.judge({ answer: missed }), /already given/);
	assert.throws(() => game.judge({ answer: 7 }), /Invalid answer/);
	assert.throws(() => game.judge({}), /Invalid answer/);

	game.judge({ answer: correctOf(quiz, 0) });
	const revealed = lastDisplay(display);
	assert.equal(revealed.phase, 'revealed');
	const reboundPlayer = revealed.players.find((player) => player.id === rebound.current?.clock?.playerId)!;
	assert.equal(reboundPlayer.score, 100);
	assert.equal(reboundPlayer.rebounds, 1);
	assert.equal(reboundPlayer.reboundWins, 1);
	assert.equal(reboundPlayer.played, 0);
	assert.deepEqual(lastHost(host).history[0].rebound, {
		playerId: reboundPlayer.id, answer: 0, correct: true, points: 100,
	});
	assertNoLeaks(quiz, display);
});

test('rebound off: a wrong answer goes straight to the reveal', async () => {
	const { quiz, game, display } = await setup({ settings: { rebound: false } });
	await game.start();
	game.startTimer();
	game.judge({ answer: wrongOf(quiz, 0) });
	assert.equal(lastDisplay(display).phase, 'revealed');
	assert.equal(lastDisplay(display).current?.rebound, null);
});

test('no answer counts as wrong and is stored without an option', async () => {
	const { game, display } = await setup({ settings: { rebound: false } });
	await game.start();
	game.startTimer();
	game.judge({ answer: null });
	assert.deepEqual(lastDisplay(display).current?.main, {
		playerId: game.players[0].id, answer: null, correct: false, points: 0,
	});
	await game.stop();
	const saved = queries.find((query) => query.sql.includes('INSERT INTO player_answers'));
	assert.equal(saved?.params[2], null);
});

test('Right/Wrong judging: verdicts only, a right one is stored with the correct option', async () => {
	const {
		quiz, game, host, display,
	} = await setup({ settings: { judging: 'verdict' } });
	await game.start();
	game.startTimer();
	assert.throws(() => game.judge({ answer: 0 }), /Invalid verdict/);
	game.judge({ correct: true });
	assert.deepEqual(lastDisplay(display).current?.main, {
		playerId: game.players[0].id, answer: null, correct: true, points: 200,
	});
	game.next();
	game.startTimer();
	game.judge({ correct: false });
	assert.equal(lastDisplay(display).phase, 'drawing');
	// No option to rule out without choice judging.
	mock.timers.tick(REBOUND_DRAW_MS);
	assert.equal(lastDisplay(display).current?.excluded, null);
	game.judge({ correct: false });
	assert.equal(lastHost(host).phase, 'revealed');
	await game.stop();
	const saved = queries.filter((query) => query.sql.includes('INSERT INTO player_answers'));
	assert.equal(saved.length, 3);
	assert.equal(saved[0].params[1], quiz.questions[0].id);
	assert.equal(saved[0].params[2], quiz.questions[0].answers[0].id);
	assert.equal(saved[0].params[4], 200);
	assert.equal(saved[1].params[2], null);
	assert.equal(saved[2].params[2], null);
});

test('Right/Wrong judging is an open question: the projector never gets the options, only the right answer at the end', async () => {
	const {
		quiz, game, host, display,
	} = await setup({ players: 2, questions: 4, settings: { judging: 'verdict' } });
	await game.start();
	for (let turn = 0; turn < 4; turn++) {
		const question = quiz.questions[lastHost(host).current!.question.index];
		game.startTimer();
		const asked = lastDisplay(display);
		assert.equal(asked.current?.question.text, question.text);
		assert.equal(asked.current?.question.answers, null);
		assert.equal(asked.current?.answer, null);
		// The host still has it all, to judge.
		assert.deepEqual(lastHost(host).secret?.answers, question.answers.map((answer) => answer.text));
		game.judge({ correct: turn % 2 === 0 });
		if (turn % 2) {
			mock.timers.tick(REBOUND_DRAW_MS);
			game.judge({ correct: false });
		}
		const revealed = lastDisplay(display);
		assert.equal(revealed.phase, 'revealed');
		assert.equal(revealed.current?.answer, question.answers[correctOf(quiz, quiz.questions.indexOf(question))].text);
		assert.equal(revealed.current?.question.answers, null);
		game.next();
	}
	// Not one wrong option ever reached the projector.
	const sent = JSON.stringify(display.messages);
	for (const question of quiz.questions) {
		question.answers.filter((answer) => !answer.isCorrect).forEach((answer) => assert.ok(!sent.includes(answer.text), `${answer.text} shown`));
	}
	assertNoLeaks(quiz, display);
});

test('tap-the-answer judging shows the options, and no separate answer text', async () => {
	const { quiz, game, display } = await setup({ settings: { rebound: false } });
	await game.start();
	game.startTimer();
	assert.equal(lastDisplay(display).current?.question.answers?.length, 4);
	game.judge({ answer: correctOf(quiz, 0) });
	assert.equal(lastDisplay(display).current?.answer, null);
	assert.deepEqual(lastDisplay(display).current?.correct, [0]);
});

test('fixing a verdict recomputes scores and ranks, in the open', async () => {
	const { quiz, game, host } = await setup({ players: 2, questions: 4, settings: { rebound: false } });
	await game.start();
	game.startTimer();
	assert.throws(() => game.fix(0, false, { answer: 0 }), /Wait until this turn is over/);
	game.judge({ answer: wrongOf(quiz, 0) });
	game.next();
	game.startTimer();
	game.judge({ answer: correctOf(quiz, 1) });
	let state = lastHost(host);
	assert.deepEqual(state.players.map((player) => [player.score, player.rank]), [[0, 2], [400, 1]]);

	// Turn 0 was right after all (the host misheard).
	game.fix(0, false, { answer: correctOf(quiz, 0) });
	state = lastHost(host);
	assert.deepEqual(state.players.map((player) => [player.score, player.rank]), [[200, 2], [400, 1]]);
	assert.equal(state.log[0].kind, 'fix');
	assert.deepEqual(state.log[0].params, {
		player: 'Player 1', question: 1, from: 'wrong', to: 'right',
	});
	const historyTurn0 = state.history.find((entry) => entry.turn === 0)!;
	assert.equal(historyTurn0.main.correct, true);
	await flush();
	const rewrite = queries.findLast((query) => query.sql.includes('INSERT INTO player_answers'))!;
	assert.match(rewrite.sql, /ON CONFLICT/);
	assert.equal(rewrite.params[5], 200);

	// And turn 1 wrong: the ranking flips.
	game.fix(1, false, { answer: wrongOf(quiz, 1) });
	assert.deepEqual(lastHost(host).players.map((player) => [player.score, player.rank]), [[200, 1], [0, 2]]);
	assert.throws(() => game.fix(1, true, { answer: 0 }), /Nothing to fix/);
	assert.throws(() => game.fix(5, false, { answer: 0 }), /Turn not found/);
	assert.throws(() => game.fix('0', false, { answer: 0 }), /Turn not found/);
});

test('ending early is refused mid-round; a full game saves ranks and closes the run', async () => {
	const {
		quiz, game, host, display,
	} = await setup({ players: 3, questions: 9 });
	await game.start();
	const played: number[] = [];
	for (let turn = 0; turn < 9; turn++) {
		const state = lastHost(host);
		played.push(state.current!.question.index);
		game.startTimer();
		// Alternate right and wrong (with rebounds) to cover both.
		if (turn % 2) {
			game.judge({ answer: wrongOf(quiz, state.current!.question.index) });
			mock.timers.tick(REBOUND_DRAW_MS);
			game.judge({ answer: correctOf(quiz, state.current!.question.index) });
		} else {
			game.judge({ answer: correctOf(quiz, state.current!.question.index) });
		}
		if (turn === 1) {
			assert.equal(lastHost(host).canFinish, false);
			assert.throws(() => game.finishEarly(), /after a full round/);
		}
		if (turn === 2) {
			assert.equal(lastHost(host).canFinish, true);
		}
		if (turn < 8) {
			game.next();
		}
	}
	assert.equal(new Set(played).size, 9);
	game.next();
	assert.equal(lastDisplay(display).phase, 'finished');
	await flush();
	const ranks = queries.find((query) => query.sql.startsWith('UPDATE players p SET rank'));
	assert.ok(ranks, 'ranks saved');
	assert.ok(queries.some((query) => query.sql.startsWith('UPDATE runs SET ended_at')), 'run closed');
	const final = lastDisplay(display).players;
	// Each player played 3 of its own questions.
	assert.ok(final.every((player) => player.played === 3));
	assert.deepEqual(ranks.params[2], final.map((player) => player.score));
	assertNoLeaks(quiz, display);
});

test('a fix after the end also updates the saved ranks', async () => {
	const { quiz, game, host } = await setup({ players: 2, questions: 2, settings: { rebound: false } });
	await game.start();
	game.startTimer();
	game.judge({ answer: correctOf(quiz, 0) });
	game.next();
	game.startTimer();
	game.judge({ answer: wrongOf(quiz, 1) });
	game.next();
	await flush();
	assert.equal(lastHost(host).phase, 'finished');
	queries = [];
	game.fix(1, false, { answer: correctOf(quiz, 1) });
	await flush();
	const standings = queries.find((query) => query.sql.startsWith('UPDATE players p SET rank'));
	assert.ok(standings, 'ranks saved again');
	// Player 2 scored on question 2 (difficulty 2): 400 beats 200.
	assert.deepEqual(standings.params, [[1, 2], [2, 1], [200, 400]]);
});

test('finishing after a full round ends the game for good', async () => {
	const { quiz, game, display } = await setup({ players: 2, questions: 6 });
	await game.start();
	for (let turn = 0; turn < 2; turn++) {
		game.startTimer();
		game.judge({ answer: correctOf(quiz, lastDisplay(display).current!.question.index) });
		if (turn === 0) {
			game.next();
		}
	}
	game.finishEarly();
	assert.equal(lastDisplay(display).phase, 'finished');
	assert.throws(() => game.next(), /Finish this turn first/);
	assert.throws(() => game.startTimer(), /not running/);
});

test('stop ends it at any time, tells both screens, keeps the results', async () => {
	const { game, host, display } = await setup();
	await game.start();
	game.startTimer();
	await game.stop();
	assert.equal(host.messages.at(-1)?.type, 'closed');
	assert.equal(display.messages.at(-1)?.type, 'closed');
	assert.ok(queries.some((query) => query.sql.startsWith('UPDATE runs SET ended_at')));
	assert.equal(games.has(1), false);
	// The timer was cleared: nothing fires afterwards.
	const count = display.messages.length;
	mock.timers.tick(60_000);
	assert.equal(display.messages.length, count);
});

test('only the host console can send commands; projectors are read-only', async () => {
	const { game, host, display } = await setup();
	const stranger = fakeSocket();
	for (const socket of [display, stranger]) {
		await assert.rejects(handleSpokenCommand(socket.ws, { type: 'add-player', name: 'Hackers', avatar: 'fox' }, game), /Only the host/);
		await assert.rejects(handleSpokenCommand(socket.ws, { type: 'start' }, game), /Only the host/);
		await assert.rejects(handleSpokenCommand(socket.ws, { type: 'stop' }, game), /Only the host/);
	}
	assert.equal(game.players.length, 3);
	assert.equal(game.phase, 'lobby');
	assert.equal(await handleSpokenCommand(host.ws, { type: 'add-player', name: 'Verts', avatar: 'fox' }, game), true);
	assert.equal(game.players.length, 4);
	await assert.rejects(handleSpokenCommand(host.ws, {
		type: 'spoken-settings', judging: 'other' as never, rebound: true, shuffle: true, rounds: null,
	}, game), /Invalid judging mode/);
	await assert.rejects(handleSpokenCommand(host.ws, {
		type: 'spoken-settings', judging: 'choice', rebound: true, shuffle: true, rounds: 0,
	}, game), /Invalid number of rounds/);
	await assert.rejects(handleSpokenCommand(host.ws, { type: 'add-player', name: 'Bleus', avatar: '' }, game), /Invalid avatar/);
	await handleSpokenCommand(host.ws, {
		type: 'spoken-settings', judging: 'verdict', rebound: false, shuffle: false, rounds: 1,
	}, game);
	assert.deepEqual(game.settings, {
		judging: 'verdict', rebound: false, shuffle: false, rounds: 1,
	});
	await handleSpokenCommand(host.ws, { type: 'start' }, game);
	assert.equal(lastHost(host).turnsCount, 4);
	assert.equal(await handleSpokenCommand(host.ws, { type: 'stop' }, game), false);
});

test('a second host device becomes a remote, and can take the full console', async () => {
	const { game, host, display } = await setup();
	const phone = fakeSocket();
	game.attachHost(phone.ws);
	assert.equal(host.closed, false, 'the console stays open');
	assert.equal(lastHost(host).isConsole, true);
	assert.equal(lastHost(phone).isConsole, false);
	assert.equal(lastHost(host).remotesCount, 1);
	assert.equal(lastHost(phone).consoleConnected, true);
	// Both get the full host view (answers included), the projector does not.
	assert.ok('secret' in lastHost(phone));
	assert.ok(!('isConsole' in lastDisplay(display)));

	game.useConsoleHere(phone.ws);
	assert.equal(lastHost(phone).isConsole, true);
	assert.equal(lastHost(host).isConsole, false);
	assert.equal(lastHost(phone).remotesCount, 1);
	// A projector can't take it.
	game.useConsoleHere(display.ws);
	assert.equal(lastHost(phone).isConsole, true);

	game.disconnect(phone.ws);
	assert.equal(game.console, null);
	assert.equal(lastHost(host).consoleConnected, false);
	assert.equal(game.hostConnected, true);
	game.disconnect(host.ws);
	assert.equal(game.hostConnected, false);
	game.disconnect(display.ws);
	assert.equal(game.displays.size, 0);
});

test('a phone remote runs the game like the console', async () => {
	const {
		quiz, game, host, display,
	} = await setup({ settings: { rebound: false } });
	const phone = fakeSocket();
	game.attachHost(phone.ws);
	await handleSpokenCommand(phone.ws, { type: 'start' }, game);
	await handleSpokenCommand(phone.ws, { type: 'start-timer' }, game);
	await handleSpokenCommand(phone.ws, { type: 'add-time', seconds: 10 }, game);
	await handleSpokenCommand(phone.ws, { type: 'judge', answer: correctOf(quiz, 0) }, game);
	assert.equal(lastHost(host).phase, 'revealed');
	assert.equal(lastDisplay(display).phase, 'revealed');
	await handleSpokenCommand(phone.ws, {
		type: 'fix', turn: 0, rebound: false, answer: null,
	}, game);
	assert.equal(lastHost(host).log[0].kind, 'fix');
	// The `display` message (phone games' "show the board here") hands it the full console.
	await handleSpokenCommand(phone.ws, { type: 'display' }, game);
	assert.equal(lastHost(phone).isConsole, true);
	await assert.rejects(handleSpokenCommand(display.ws, { type: 'display' }, game), /Only the host/);
	// Stopping tells every host device.
	assert.equal(await handleSpokenCommand(phone.ws, { type: 'stop' }, game), false);
	for (const socket of [host, phone, display]) {
		assert.equal(socket.messages.at(-1)?.type, 'closed');
	}
});

test('a long game with rebounds on keeps every rule', async () => {
	const {
		quiz, game, host, display,
	} = await setup({ players: 5, questions: 23, settings: { shuffle: true } });
	await game.start();
	assert.equal(lastHost(host).turnsCount, 20);
	const random = seeded(11);
	for (let turn = 0; turn < 20; turn++) {
		const question = lastHost(host).current!.question.index;
		game.startTimer();
		if (random(3) === 0) {
			game.judge({ answer: correctOf(quiz, question) });
		} else {
			game.judge({ answer: wrongOf(quiz, question) });
			mock.timers.tick(REBOUND_DRAW_MS);
			if (random(2)) {
				mock.timers.tick(reboundSeconds(20) * 1000);
				assert.equal(lastHost(host).phase, 'timeup');
			}
			game.judge({ answer: random(2) ? correctOf(quiz, question) : null });
		}
		game.next();
	}
	const state = lastHost(host);
	assert.equal(state.phase, 'finished');
	assert.ok(state.players.every((player) => player.played === 4));
	// Scores add up from the history.
	const total = state.history.reduce((sum, entry) => sum + entry.main.points + (entry.rebound?.points ?? 0), 0);
	assert.equal(state.players.reduce((sum, player) => sum + player.score, 0), total);
	assertNoLeaks(quiz, display);
});
