import type { IncomingMessage, Server } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import type { ClientMessage } from './game.types';
import type { Quiz } from '../quiz/quiz.types';
import { verifyToken } from '../auth/auth.service';
import { assert, HttpError } from '../../core/httpError';
import { createLimiter } from '../../core/rateLimit';
import { findQuizIdByCode, findQuizIdByUid, findSpokenRunByDisplayToken, getOpenRun, getQuiz, MAX_COUNTDOWN } from '../quiz/quiz.service';
import { cleanAvatar, cleanUsername, findUserById } from '../user/user.service';
import { PLANS } from '../user/plans';
import { Game, send, type GamePlayer } from './game';
import { findPlayerByToken, games } from './game.registry';
import { MAX_PLAYERS, SpokenGame } from './spoken/spoken.game';
import { handleSpokenCommand } from './spoken/spoken.server';

interface Session {
	game: Game | SpokenGame;
	player?: GamePlayer;
}

const isOver = (game: Game | SpokenGame): boolean => (game instanceof Game ? game.phase === 'end' : game.phase === 'finished');

// Returns the live game of an open quiz, or a just-finished one so its results stay reachable.
// The run's mode decides the kind of game: phones or out loud in the room.
const loadGame = async (quiz: Quiz): Promise<Game | SpokenGame | null> => {
	const run = await getOpenRun(quiz.id);
	const current = games.get(quiz.id);
	if (current && (current.runId === run?.id || (!run && isOver(current)))) {
		return current;
	}
	if (!run) {
		return null;
	}
	const game = run.mode === 'spoken' ? new SpokenGame(quiz, run.id, run.displayToken!) : new Game(quiz, run.id);
	games.set(quiz.id, game);

	return game;
};

// The owner's game, for both kinds of host greeting.
const loadOwnedGame = async (quizUid: unknown, token: unknown): Promise<Game | SpokenGame> => {
	const userId = verifyToken(String(token))?.userId ?? null;
	const quizId = await findQuizIdByUid(quizUid);
	const quiz = quizId ? await getQuiz(quizId) : null;
	assert(quiz && userId === quiz.ownerId, 'Quiz not found', 404);
	const game = await loadGame(quiz);
	assert(game, 'Open the quiz before hosting it', 409);

	return game;
};

// Projector links are 128-bit random, but wrong ones are still capped per IP like join codes.
const displayGuesses = createLimiter(30, 60_000);

// Codes are only 6 digits, so wrong guesses are capped per IP; right ones never count, so a classroom
// behind one IP joins freely. ip null = unknown client (proxy not forwarding it): not limited.
const codeGuesses = createLimiter(60, 60_000);

export const findGameByCode = async (raw: unknown, ip: string | null): Promise<Game | null> => {
	assert(!ip || !codeGuesses.wait(ip), 'Too many wrong codes, try again in a minute', 429);
	const code = String(raw).toLowerCase();
	const quizId = /^[a-z0-9]{6}$/.test(code) ? await findQuizIdByCode(code) : null;
	const quiz = quizId ? await getQuiz(quizId) : null;
	const game = quiz ? await loadGame(quiz) : null;
	if (!game && ip) {
		codeGuesses.hit(ip);
	}

	// Out-loud games have no join code, so this is only a safety net.
	return game instanceof Game ? game : null;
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
	// Once a socket is in an out-loud game, all it can send are out-loud commands (checked there: host only).
	if (session?.game instanceof SpokenGame) {
		return await handleSpokenCommand(ws, message, session.game) ? session : null;
	}
	switch (message.type) {
		case 'host': {
			const game = await loadOwnedGame(message.quizUid, message.token);
			assert(game instanceof Game, 'This quiz is open to play out loud', 409);
			game.maxPlayers = (await findUserById(game.quiz.ownerId))?.limits.maxPlayers ?? PLANS.free.maxPlayers;
			game.attachHost(ws);

			return { game };
		}
		case 'spoken-host': {
			assert(!session, 'Already in a game', 409);
			const game = await loadOwnedGame(message.quizUid, message.token);
			assert(game instanceof SpokenGame, 'This quiz is open for phones', 409);
			const maxPlayers = (await findUserById(game.quiz.ownerId))?.limits.maxPlayers ?? PLANS.free.maxPlayers;
			game.maxPlayers = Math.min(MAX_PLAYERS, maxPlayers);
			game.attachHost(ws);

			return { game };
		}
		case 'spoken-display': {
			assert(!session, 'Already in a game', 409);
			assert(!ip || !displayGuesses.wait(ip), 'Too many wrong links, try again in a minute', 429);
			const run = await findSpokenRunByDisplayToken(message.token);
			const quiz = run ? await getQuiz(run.quizId) : null;
			const game = quiz ? await loadGame(quiz) : null;
			if (!(game instanceof SpokenGame) || game.displayToken !== message.token) {
				if (ip) {
					displayGuesses.hit(ip);
				}

				throw new HttpError(404, 'This projector link is not valid any more');
			}
			game.attachDisplay(ws);

			return { game };
		}
		case 'join': {
			// One seat per connection: the client sends join once, as its greeting.
			assert(!session, 'Already in a game', 409);
			const game = await findGameByCode(message.code, ip);
			assert(game, 'No open quiz with this code', 404);
			const userId = message.token ? verifyToken(String(message.token))?.userId ?? null : null;
			assert(userId !== game.quiz.ownerId, 'You cannot join your own quiz, host it instead', 403);
			// The owner's plan sets the seat count (read per join, so an upgrade applies to the open game).
			const maxPlayers = (await findUserById(game.quiz.ownerId))?.limits.maxPlayers ?? PLANS.free.maxPlayers;
			const player = await game.addPlayer(ws, cleanUsername(message.nickname), cleanAvatar(message.avatar), userId, maxPlayers);

			return { game, player };
		}
		case 'rejoin': {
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
			session.game.setSettings(message.revealMode, message.countdown);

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

export const attachGameServer = (server: Server): void => {
	const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
	wss.on('connection', (ws, req) => {
		const ip = clientIp(req);
		let session: Session | null = null;
		// One message at a time per socket, so each one sees the session the previous one left (no double join).
		let queue = Promise.resolve();
		const receive = async (raw: string): Promise<void> => {
			let message: ClientMessage;
			try {
				message = JSON.parse(raw);
			} catch {
				return;
			}
			try {
				const next = await handle(ws, ip, message, session);
				if (next && next.game !== session?.game) {
					session?.game.disconnect(ws);
				}
				session = next;
			} catch (error) {
				if (!(error instanceof HttpError)) {
					console.error(error);
				}
				send(ws, { type: 'error', message: error instanceof HttpError ? error.message : 'Something went wrong' });
			}
		};
		ws.on('message', (raw) => {
			queue = queue.then(() => receive(raw.toString()));
		});
		ws.on('close', () => {
			session?.game.disconnect(ws);
		});
	});
};
