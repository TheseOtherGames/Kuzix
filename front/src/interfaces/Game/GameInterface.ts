import type { GameMode, RevealMode } from '@/interfaces/Quiz/QuizInterface';

export type GamePhase = 'lobby' | 'countdown' | 'question' | 'reveal' | 'end';

// Present only during the `countdown` phase, before question `index` starts.
export interface CountdownState {
	index: number;
	remainingMs: number;
}

export interface PlayerPublic {
	id: number;
	nickname: string;
	avatar: string;
	score: number;
	rank: number;
	connected: boolean;
	answered: boolean;
}

export interface HostState {
	mode: GameMode;
	phase: GamePhase;
	paused: boolean;
	code: string | null;
	title: string;
	revealMode: RevealMode;
	countdownSeconds: number;
	/** Aloud mode: the display hides the answers while the question runs (the remotes still show them). */
	hideAnswers: boolean;
	countdown: CountdownState | null;
	questionsCount: number;
	/** Seats allowed by the owner's plan; null until known. */
	maxPlayers: number | null;
	/** This device shows the board; false = it is a remote (phone, second computer). */
	isDisplay: boolean;
	displayConnected: boolean;
	remotesCount: number;
	players: PlayerPublic[];
	/** Aloud mode: whose turn it is (countdown, question and reveal); null otherwise. */
	turnPlayerId: number | null;
	question: {
		index: number;
		text: string;
		timeLimit: number;
		difficulty: number;
		answers: string[];
		remainingMs: number;
		cancelled: boolean;
	} | null;
	reveal: {
		correct: number[];
		counts: number[];
	} | null;
}

export interface PlayerState {
	phase: GamePhase;
	paused: boolean;
	code: string | null;
	title: string;
	questionsCount: number;
	countdown: CountdownState | null;
	playersCount: number;
	hostConnected: boolean;
	playerToken: string;
	me: {
		nickname: string;
		avatar: string;
		score: number | null;
		rank: number | null;
	};
	question: {
		index: number;
		answersCount: number;
		timeLimit: number;
		remainingMs: number;
		cancelled: boolean;
	} | null;
	myAnswer: number | null;
	/** The closest player with a higher score, when scores are visible; null when leading. */
	ahead: {
		nickname: string;
		avatar: string;
		gap: number;
	} | null;
	result: {
		correct: boolean;
		points: number;
	} | null;
}

export type ClientMessage =
	| { type: 'host'; quizUid: string; token: string }
	| { type: 'join'; code: string; nickname: string; avatar: string; token?: string }
	| { type: 'rejoin'; playerToken: string }
	| { type: 'next' }
	| { type: 'pause'; paused: boolean }
	| { type: 'settings'; revealMode: RevealMode; countdown: number; hideAnswers: boolean }
	| { type: 'display' }
	| { type: 'stop' }
	| { type: 'cancel-question' }
	| { type: 'profile'; nickname: string; avatar: string }
	| { type: 'kick'; playerId: number }
	| { type: 'answer'; index: number }
	| { type: 'add-player'; nickname: string; avatar: string }
	| { type: 'judge'; index: number | null };

export type ServerMessage =
	| { type: 'host-state'; state: HostState }
	| { type: 'player-state'; state: PlayerState }
	| { type: 'closed' }
	| { type: 'kicked' }
	| { type: 'error'; message: string };
