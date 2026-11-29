import type { WebSocket } from 'ws';
import type { ClientMessage } from '../game.types';
import type { SpokenGame } from './spoken.game';
import { MAX_ROUNDS } from './spoken.game';
import { assert } from '../../../core/httpError';
import { cleanAvatar } from '../../user/user.service';

// Every command of an out-loud game comes from the host's devices (console or remotes): a projector socket
// (which only ever says `spoken-display`) or anyone else gets "Only the host can do that". Returns false to drop the session (stop).
export const handleSpokenCommand = async (ws: WebSocket, message: ClientMessage, game: SpokenGame): Promise<boolean> => {
	assert(game.isHost(ws), 'Only the host can do that', 403);
	switch (message.type) {
		case 'add-player':
			game.addPlayer(message.name, cleanAvatar(message.avatar));

			return true;
		case 'rename-player':
			game.renamePlayer(message.playerId, message.name);

			return true;
		case 'remove-player':
			game.removePlayer(message.playerId);

			return true;
		case 'move-player':
			game.movePlayer(message.playerId, message.delta);

			return true;
		case 'shuffle-players':
			game.shufflePlayers();

			return true;
		case 'spoken-settings': {
			const {
				judging, rebound, shuffle, rounds,
			} = message;
			assert(judging === 'choice' || judging === 'verdict', 'Invalid judging mode');
			assert(typeof rebound === 'boolean' && typeof shuffle === 'boolean', 'Invalid settings');
			assert(rounds === null || (Number.isInteger(rounds) && rounds >= 1 && rounds <= MAX_ROUNDS), 'Invalid number of rounds');
			game.setSettings({
				judging, rebound, shuffle, rounds,
			});

			return true;
		}
		case 'start':
			await game.start();

			return true;
		case 'start-timer':
			game.startTimer();

			return true;
		case 'judge':
			game.judge({ answer: message.answer, correct: message.correct });

			return true;
		case 'add-time':
			game.addTime(message.seconds);

			return true;
		case 'next':
			game.next();

			return true;
		case 'fix':
			game.fix(message.turn, message.rebound, { answer: message.answer, correct: message.correct });

			return true;
		case 'finish':
			game.finishEarly();

			return true;
		// Same message as a phone game's "show the board here": this device takes the full console.
		case 'display':
			game.useConsoleHere(ws);

			return true;
		case 'stop':
			await game.stop();

			return false;
		default:
			return true;
	}
};
