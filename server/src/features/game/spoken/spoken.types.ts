// Out-loud mode: players in the room answer out loud, the host judges on a console, a projector shows the board.
// The front mirrors these types in front/src/interfaces/Game/SpokenInterface.ts.

export type SpokenPhase = 'lobby' | 'reading' | 'answering' | 'timeup' | 'drawing' | 'revealed' | 'finished';

// 'choice': the host taps the option the player said, the server decides. 'verdict': the host says right or wrong.
export type SpokenJudging = 'choice' | 'verdict';

export interface SpokenSettings {
	judging: SpokenJudging;
	// After a wrong answer, a fairly drawn other player gets a shorter try for half the points.
	rebound: boolean;
	shuffle: boolean;
	// null = as many full rounds as the questions allow.
	rounds: number | null;
}

export interface SpokenPlayerPublic {
	id: number;
	name: string;
	avatar: string;
	score: number;
	rank: number;
	correct: number;
	played: number;
	rebounds: number;
	reboundWins: number;
}

// The clock of whoever is answering right now (the turn's player or the rebound player).
export interface AttemptClock {
	playerId: number;
	rebound: boolean;
	remainingMs: number;
	durationMs: number;
	running: boolean;
}

export interface AttemptVerdict {
	playerId: number;
	answer: number | null;
	correct: boolean;
	points: number;
}

export interface SpokenTurnView {
	turn: number;
	round: number;
	playerId: number;
	question: {
		index: number;
		difficulty: number;
		timeLimit: number;
		answersCount: number;
		// null while `reading`: the question only shows when the clock starts (no extra thinking time).
		text: string | null;
		// Never sent with Right/Wrong judging: the question is asked open, without its options.
		answers: string[] | null;
	};
	clock: AttemptClock | null;
	// Present during `drawing`: when the rebound player is revealed. The player itself is not sent.
	draw: { remainingMs: number; durationMs: number } | null;
	main: AttemptVerdict | null;
	rebound: AttemptVerdict | null;
	// Answer option already ruled out for the rebound (choice judging).
	excluded: number | null;
	// Only once `revealed`.
	correct: number[] | null;
	// Right/Wrong judging, once `revealed`: the right answer's text (the projector has no options to mark).
	answer: string | null;
}

export interface SpokenDisplayState {
	phase: SpokenPhase;
	title: string;
	settings: SpokenSettings;
	// Play order.
	players: SpokenPlayerPublic[];
	questionsCount: number;
	plannedRounds: number;
	turnsCount: number;
	current: SpokenTurnView | null;
}

export interface SpokenQuestionPreview {
	turn: number;
	playerId: number;
	question: number;
	text: string;
	answers: string[];
	correct: number[];
}

export interface SpokenHistoryEntry {
	turn: number;
	question: number;
	text: string;
	answers: string[];
	correct: number[];
	main: AttemptVerdict;
	rebound: AttemptVerdict | null;
}

export type SpokenLogKind = 'order' | 'start' | 'rename' | 'extraTime' | 'draw' | 'fix' | 'finish' | 'stop';

export interface SpokenLogEntry {
	at: number;
	kind: SpokenLogKind;
	params: Record<string, string | number>;
}

export interface SpokenHostState extends SpokenDisplayState {
	maxPlayers: number;
	displayToken: string;
	displays: number;
	// This device has the full console; false = it is a remote (phone…). Any of them may run the game.
	isConsole: boolean;
	consoleConnected: boolean;
	remotesCount: number;
	// The current question in full, answers included.
	secret: {
		text: string;
		answers: string[];
		correct: number[];
	} | null;
	upcoming: SpokenQuestionPreview[];
	history: SpokenHistoryEntry[];
	log: SpokenLogEntry[];
	// The current round is complete: the host may end the game here and stay fair.
	canFinish: boolean;
}

// How the host judges an attempt: an option index (or null = no answer) with choice judging, a verdict otherwise.
export interface JudgePayload {
	answer?: number | null;
	correct?: boolean;
}
