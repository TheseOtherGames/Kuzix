import type { PlayerPublic } from '@/interfaces/Game/GameInterface';
import type { SpokenLogEntry, SpokenPlayerPublic, SpokenTurnView } from '@/interfaces/Game/SpokenInterface';
import type { AnswerTileState } from '@/views/components/game/AnswerTile.vue';
import type { MessageKey } from '@/locales/en';
import type { RunMode } from '@/interfaces/Quiz/QuizInterface';
import { t } from '@/i18n';

// Podium, FinalRanking and Leaderboard draw players: a player is shown the same way (always "connected").
export const playerEntries = (players: SpokenPlayerPublic[]): PlayerPublic[] => players
	.map((player) => ({
		id: player.id, nickname: player.name, avatar: player.avatar, score: player.score, rank: player.rank, connected: true, answered: false,
	}))
	.sort((first, second) => first.rank - second.rank);

export const playerOf = (players: SpokenPlayerPublic[], playerId: number | null | undefined): SpokenPlayerPublic | undefined => {
	return players.find((player) => player.id === playerId);
};

// Log entries come with raw values; verdict words are translated here.
export const logText = (entry: SpokenLogEntry): string => {
	const params = { ...entry.params };
	for (const key of ['from', 'to'] as const) {
		if (entry.kind === 'fix' && (params[key] === 'right' || params[key] === 'wrong')) {
			params[key] = t(`spoken.verdict.${params[key]}` as MessageKey);
		}
	}

	return t(`spoken.log.${entry.kind}` as MessageKey, params);
};

export const clockTime = (at: number): string => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

// Where the host runs an open quiz: the phone game board or the player console.
export const consolePath = (uid: string, mode: RunMode): string => (mode === 'spoken' ? `/spoken/${uid}` : `/host/${uid}`);

// One tile state per option. Wrong options already given stay crossed; `correct` (known by the host
// from the start, by the projector once revealed) marks the right ones and dims the rest.
export const tileStates = (count: number, current: SpokenTurnView, correct: number[] | null): AnswerTileState[] => {
	const crossed = [current.excluded, current.main?.correct ? null : current.main?.answer, current.rebound?.correct ? null : current.rebound?.answer];

	return Array.from({ length: count }, (_, index): AnswerTileState => {
		if (correct?.includes(index)) {
			return 'correct';
		}
		if (crossed.includes(index)) {
			return 'wrong';
		}

		return current.correct ? 'dimmed' : 'idle';
	});
};
