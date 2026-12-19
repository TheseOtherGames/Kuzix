import type { GameMode, PinPoint, QuestionType, RevealMode, SliderSettings } from '@/interfaces/Quiz/QuizInterface';

export type GamePhase = 'lobby' | 'countdown' | 'question' | 'reveal' | 'end';

// Present only during the `countdown` phase, before question `index` starts.
export interface CountdownState {
	index: number;
	remainingMs: number;
}

// What players see of a slider while the question runs (the correct range comes with the reveal).
export type SliderRange = Pick<SliderSettings, 'min' | 'max' | 'step'>;

// What a player sends: choice = answer index, slider = guessed value, pin = spot on the picture,
// reorder = the item texts in the order chosen.
export type Guess = number | PinPoint | string[];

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
	/** Full-screen ranking after every N-th reveal (0 = never). */
	rankingEvery: number;
	/** The full-screen ranking is up (reveal phase, before the next question): scores and ranks before the last question. */
	ranking: { playerId: number; previousScore: number; previousRank: number }[] | null;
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
		type: QuestionType;
		text: string;
		/** Hash for /api/images/:hash; null = no picture. */
		image: string | null;
		timeLimit: number;
		difficulty: number;
		/** Empty for types without answers (slider, pin). */
		answers: string[];
		slider?: SliderRange;
		/** Reorder: the items, shuffled. */
		items?: string[];
		remainingMs: number;
		cancelled: boolean;
	} | null;
	reveal: {
		/** Choice: indexes of the right answers and how many players picked each answer (empty for other types). */
		correct: number[];
		counts: number[];
		/** Slider: the right range and every guess. */
		slider?: {
			correctMin: number;
			correctMax: number;
			guesses: number[];
		};
		/** Pin: the right area and every pin dropped. */
		pin?: {
			area: PinPoint[];
			pins: PinPoint[];
		};
		/** Reorder: the items in the right order and every order given (positions in `items`). */
		reorder?: {
			items: string[];
			orders: number[][];
		};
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
		type: QuestionType;
		answersCount: number;
		slider?: SliderRange;
		/** Reorder: the items, shuffled for this player (players need the texts to order them). */
		items?: string[];
		/** Pin: the picture to drop the pin on (the only type that shows it on phones); null otherwise. */
		image: string | null;
		timeLimit: number;
		remainingMs: number;
		cancelled: boolean;
	} | null;
	myAnswer: Guess | null;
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
	| { type: 'settings'; revealMode: RevealMode; countdown: number; hideAnswers: boolean; rankingEvery: number }
	| { type: 'display' }
	| { type: 'stop' }
	| { type: 'cancel-question' }
	| { type: 'profile'; nickname: string; avatar: string }
	| { type: 'kick'; playerId: number }
	| { type: 'answer'; index: Guess }
	| { type: 'add-player'; nickname: string; avatar: string }
	/** Same meaning as `answer`; null = no answer. */
	| { type: 'judge'; index: Guess | null };

export type ServerMessage =
	| { type: 'host-state'; state: HostState }
	| { type: 'player-state'; state: PlayerState }
	| { type: 'closed' }
	| { type: 'kicked' }
	| { type: 'error'; message: string };
