import type { IncomingMessage, Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import type { ClientMessage } from './game.types';
import type { GameMode, Quiz } from '../quiz/quiz.types';
import { readActiveToken } from '../auth/auth.middleware';
import { config } from '../../core/config';
import { assert, HttpError } from '../../core/httpError';
import { createLimiter } from '../../core/rateLimit';
import { findQuizIdByCode, findQuizIdByUid, getOpenRun, getQuiz, MAX_COUNTDOWN, MAX_RANKING_EVERY } from '../quiz/quiz.service';
import { cleanAvatar, cleanUsername, findUserById } from '../user/user.service';
import { PLANS } from '../user/plans';
import { limitCap, UNLIMITED } from '../user/roles';
import { Game, send, type GamePlayer } from './game';
import { AloudGame } from './aloud.game';
import { findPlayerByToken, games } from './game.registry';

interface Session {
	game: Game;
	player?: GamePlayer;
}

// One class per game mode (runs.mode). A new mode: a Game subclass, its entry here, its host messages in handle().
const GAME_MODES: Record<GameMode, new (quiz: Quiz, runId: number) => Game> = {
	phones: Game,
	aloud: AloudGame,
};

// Returns the live game of an open quiz, or a just-finished one so its results stay reachable.
const loadGame = async (quiz: Quiz): Promise<Game | null> => {
	const run = await getOpenRun(quiz.id);
	const current = games.get(quiz.id);
	if (current && (current.runId === run?.id || (!run && current.phase === 'end'))) {
		return current;
	}
	// A form takes responses over HTTP (features/form), never a live game.
	if (!run || run.mode === 'form') {
		return null;
	}
	const game = new GAME_MODES[run.mode](quiz, run.id);
	games.set(quiz.id, game);

	return game;
};

// Codes are only 6 digits, so wrong guesses are capped per IP; right ones never count, so a classroom
// behind one IP joins freely. ip null = unknown client (proxy not forwarding it): not limited.
const codeGuesses = createLimiter(60, 60_000);

export const findGameByCode = async (raw: unknown, ip: string | null): Promise<Game | null> => {
	const checkGuesses = (): void => assert(!ip || !codeGuesses.wait(ip), 'Too many wrong codes, try again in a minute', 429);
	checkGuesses();
	const code = String(raw).toLowerCase();
	const quizId = /^[a-z0-9]{6}$/.test(code) ? await findQuizIdByCode(code) : null;
	const quiz = quizId ? await getQuiz(quizId) : null;
	const game = quiz ? await loadGame(quiz) : null;
	// Again after the lookup: a burst of parallel guesses all pass the first check before any of them is counted.
	checkGuesses();
	if (!game && ip) {
		codeGuesses.hit(ip);
	}

	return game;
};

// Same rule as Express 'trust proxy' loopback: behind the local nginx, the client is the last X-Forwarded-For entry.
const clientIp = (req: IncomingMessage): string | null => {
	const remote = req.socket.remoteAddress ?? null;
	if (remote !== '127.0.0.1' && remote !== '::1' && remote !== '::ffff:127.0.0.1') {
		return remote;
	}
	const forwarded = req.headers['x-forwarded-for'];

	return typeof forwarded === 'string' ? forwarded.split(',').at(-1)!.trim() : null;
};

const handle = async (ws: WebSocket, ip: string | null, message: ClientMessage, session: Session | null): Promise<Session | null> => {
	switch (message.type) {
		case 'host': {
			assert(!session, 'Already in a game', 409);
			const userId = await readActiveToken(message.token);
			const quizId = await findQuizIdByUid(message.quizUid);
			const quiz = quizId ? await getQuiz(quizId) : null;
			assert(quiz && userId === quiz.ownerId, 'Quiz not found', 404);
			const game = await loadGame(quiz);
			assert(game, 'Open the quiz before hosting it', 409);
			const maxPlayers = (await findUserById(quiz.ownerId))?.limits.maxPlayers ?? PLANS.free.maxPlayers;
			game.maxPlayers = maxPlayers === UNLIMITED ? null : maxPlayers;
			game.attachHost(ws);

			return { game };
		}
		case 'join': {
			// One seat per connection: the client sends join once, as its greeting.
			assert(!session, 'Already in a game', 409);
			const game = await findGameByCode(message.code, ip);
			assert(game, 'No open quiz with this code', 404);
			const userId = await readActiveToken(message.token);
			assert(userId !== game.quiz.ownerId, 'You cannot join your own quiz, host it instead', 403);
			// The owner's plan sets the seat count (read per join, so an upgrade applies to the open game).
			const maxPlayers = limitCap((await findUserById(game.quiz.ownerId))?.limits.maxPlayers ?? PLANS.free.maxPlayers);
			const player = await game.addPlayer(ws, cleanUsername(message.nickname), cleanAvatar(message.avatar), userId, maxPlayers);

			return { game, player };
		}
		case 'rejoin': {
			assert(!session, 'Already in a game', 409);
			const found = findPlayerByToken(String(message.playerToken));
			assert(found, 'Your game session has expired', 410);
			found.game.attachPlayer(found.player, ws);

			return found;
		}
		case 'next': {
			assert(session && !session.player && session.game.isHost(ws), 'Only the host can do that', 403);
			session.game.next();

			return session;
		}
		case 'pause': {
			assert(session && !session.player && session.game.isHost(ws), 'Only the host can do that', 403);
			session.game.setPaused(message.paused === true);

			return session;
		}
		case 'settings': {
			assert(session && !session.player && session.game.isHost(ws), 'Only the host can do that', 403);
			assert(message.revealMode === 'question' || message.revealMode === 'end', 'Invalid reveal mode');
			assert(Number.isInteger(message.countdown) && message.countdown >= 0 && message.countdown <= MAX_COUNTDOWN, 'Invalid countdown');
			assert(typeof message.hideAnswers === 'boolean', 'Invalid settings');
			assert(Number.isInteger(message.rankingEvery) && message.rankingEvery >= 0 && message.rankingEvery <= MAX_RANKING_EVERY, 'Invalid settings');
			session.game.setSettings(message.revealMode, message.countdown, message.hideAnswers, message.rankingEvery);

			return session;
		}
		case 'display': {
			assert(session && !session.player && session.game.isHost(ws), 'Only the host can do that', 403);
			session.game.showHere(ws);

			return session;
		}
		case 'stop': {
			assert(session && !session.player && session.game.isHost(ws), 'Only the host can do that', 403);
			await session.game.stop();

			return null;
		}
		case 'cancel-question': {
			assert(session && !session.player && session.game.isHost(ws), 'Only the host can do that', 403);
			session.game.cancelQuestion();

			return session;
		}
		case 'profile': {
			assert(session?.player, 'Join the game first', 403);
			session.game.updateProfile(session.player, cleanUsername(message.nickname), cleanAvatar(message.avatar));

			return session;
		}
		case 'kick': {
			assert(session && !session.player && session.game.isHost(ws), 'Only the host can do that', 403);
			session.game.kick(Number(message.playerId));

			return session;
		}
		case 'add-player': {
			assert(session && !session.player && session.game.isHost(ws), 'Only the host can do that', 403);
			assert(session.game instanceof AloudGame, 'Players join with the code in this game', 409);
			const maxPlayers = limitCap((await findUserById(session.game.quiz.ownerId))?.limits.maxPlayers ?? PLANS.free.maxPlayers);
			await session.game.addGuest(cleanUsername(message.nickname), cleanAvatar(message.avatar), maxPlayers);

			return session;
		}
		case 'judge': {
			assert(session && !session.player && session.game.isHost(ws), 'Only the host can do that', 403);
			assert(session.game instanceof AloudGame, 'Players answer on their phones in this game', 409);
			session.game.judge(message.index ?? null);

			return session;
		}
		case 'answer': {
			if (session?.player) {
				session.game.answer(session.player, message.index);
			}

			return session;
		}
		default:
			return session;
	}
};

const HEARTBEAT_MS = 30_000;
// Fits a reorder answer of over 250 full-length items; a role allowing more would need answers sent as positions.
const MAX_PAYLOAD = 64 * 1024;
// Per socket and heartbeat: far above a host dragging a settings slider, low enough to stop a flood (each message may query or broadcast).
const MAX_MESSAGES = 300;

// Browsers always send Origin: only our own pages may open a game socket. Compared without the port, which nginx's $host drops.
// No Origin = not a browser, where the header proves nothing anyway.
export const isAllowedOrigin = (origin: string | undefined, host: string | undefined): boolean => {
	const from = origin && URL.parse(origin)?.hostname;

	return !origin || Boolean(from && (from === URL.parse(`http://${host}`)?.hostname || from === URL.parse(config.frontUrl)?.hostname));
};

export const attachGameServer = (server: Server): void => {
	const wss = new WebSocketServer({
		server,
		path: '/ws',
		maxPayload: MAX_PAYLOAD,
		verifyClient: ({ origin, req }: { origin?: string; req: IncomingMessage }) => isAllowedOrigin(origin, req.headers.host),
	});
	wss.on('connection', (ws, req) => {
		const ip = clientIp(req);
		let session: Session | null = null;
		// One message at a time per socket, so each one sees the session the previous one left (no double join).
		let queue = Promise.resolve();
		let received = 0;
		let alive = true;
		// Drops dead connections (no pong) and sockets that never took a seat: clients send their greeting as soon as they connect.
		const heartbeat = setInterval(() => {
			if (!alive || !session) {
				ws.terminate();

				return;
			}
			alive = false;
			received = 0;
			ws.ping();
		}, HEARTBEAT_MS);
		const receive = async (raw: string): Promise<void> => {
			let message: ClientMessage;
			try {
				message = JSON.parse(raw);
			} catch {
				return;
			}
			if (typeof message !== 'object' || message === null) {
				return;
			}
			try {
				session = await handle(ws, ip, message, session);
				// Left while joining: the close event came before there was a session to detach.
				if (ws.readyState !== WebSocket.OPEN) {
					session?.game.disconnect(ws);
				}
			} catch (error) {
				if (!(error instanceof HttpError)) {
					console.error(error);
				}
				send(ws, { type: 'error', message: error instanceof HttpError ? error.message : 'Something went wrong' });
			}
		};
		// Without a listener, a protocol error (a frame over maxPayload, bad UTF-8) is an uncaught exception that stops the
		// whole server. ws closes the socket itself.
		ws.on('error', () => {});
		ws.on('pong', () => {
			alive = true;
		});
		ws.on('message', (raw) => {
			received += 1;
			if (received > MAX_MESSAGES) {
				ws.terminate();
			}
			if (ws.readyState !== WebSocket.OPEN) {
				return;
			}
			queue = queue.then(() => receive(raw.toString()));
		});
		ws.on('close', () => {
			clearInterval(heartbeat);
			session?.game.disconnect(ws);
		});
	});
};
