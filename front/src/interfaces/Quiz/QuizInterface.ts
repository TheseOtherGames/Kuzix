import type { UserRole } from '@/interfaces/User/UserInterface';

export type RevealMode = 'question' | 'end';

// phones: players join with the code on their phones. aloud: no phones, players answer out loud in turns, the host judges.
export type GameMode = 'phones' | 'aloud';

// What a run is: a live game, or a form accepting responses (one player per response).
export type RunMode = GameMode | 'form';

// quiz: played live. form: filled by anyone with its link (/forms/<uid>) while open; questions may have no right answer.
export type QuizKind = 'quiz' | 'form';

export interface AnswerDraft {
	text: string;
	isCorrect: boolean;
}

// How a question is asked and judged (server: question.kinds.ts).
export type QuestionType = 'choice' | 'slider' | 'pin' | 'reorder';

// Players guess a value in [min, max] (by step); right inside [correctMin, correctMax] (equal = one exact value).
export interface SliderSettings {
	min: number;
	max: number;
	step: number;
	correctMin: number;
	correctMax: number;
}

// A spot on the question picture, as fractions of its width (x) and height (y), 0 to 1.
export interface PinPoint {
	x: number;
	y: number;
}

// Players drop a pin on the picture; right inside `area`, a polygon (3+ points, joined in order, last one back to the first).
export interface PinSettings {
	area: PinPoint[];
}

// Players put the items back in order (shown shuffled); right only when every item is in its place. `items` = the right order.
export interface ReorderSettings {
	items: string[];
}

// answers is empty for types without answers (slider, pin); slider/pin are set on their own type only.
export interface QuestionDraft {
	type: QuestionType;
	text: string;
	timeLimit: number;
	difficulty: number;
	answers: AnswerDraft[];
	slider?: SliderSettings;
	pin?: PinSettings;
	reorder?: ReorderSettings;
	// Hash for /api/images/:hash (utils/Images.ts); missing or null = no picture (required for pin).
	image?: string | null;
	// false = no right or wrong answer (forms only); missing = graded.
	graded?: boolean;
	// true = a form response must answer it (forms only); missing = optional.
	required?: boolean;
}

export interface QuizDraft {
	// Missing = quiz (exports made before forms existed).
	kind?: QuizKind;
	// Forms only: what each response must give (both off = anonymous), and whether it sees its score once sent. Missing = true.
	askName?: boolean;
	askEmail?: boolean;
	showScore?: boolean;
	title: string;
	revealMode: RevealMode;
	countdown: number;
	/** Full-screen ranking every N questions during a game (0 = never). */
	rankingEvery: number;
	questions: QuestionDraft[];
}

export type Moderation = 'warned' | 'banned';

export interface Quiz extends QuizDraft {
	uid: string;
	code: string | null;
	hasAnswers: boolean;
}

export interface QuizSummary {
	uid: string;
	kind: QuizKind;
	code: string | null;
	title: string;
	isOpen: boolean;
	questionsCount: number;
	runsCount: number;
	// Players over every visible run: a form's responses.
	playersCount: number;
	createdAt: string;
	isPublic: boolean;
	moderation: Moderation | null;
	moderationReason: string | null;
	// Set on a copy of a library quiz.
	source: QuizSource | null;
}

export interface QuizSource {
	uid: string;
	title: string;
	owner: string;
	// False once the source is unpublished, deleted or banned: nothing to pull any more.
	available: boolean;
	updateAvailable: boolean;
}

// Library preview hides the correct answers; the admin preview adds `correct` (answer indexes).
export interface QuizPreview {
	uid: string;
	title: string;
	owner: string;
	questions: QuestionPreview[];
}

export interface QuestionPreview {
	type: QuestionType;
	text: string;
	timeLimit: number;
	difficulty: number;
	image: string | null;
	answers: string[];
	correct?: number[];
	// The correct range (correctMin/correctMax) only comes for admins, like `correct`.
	slider?: Partial<SliderSettings>;
	// The area only comes for admins too.
	pin?: Partial<PinSettings>;
	// Shuffled, in the right order only for admins.
	reorder?: ReorderSettings;
}

export interface PublicQuiz {
	uid: string;
	title: string;
	owner: string;
	ownerUid: string;
	ownerAvatar: string;
	ownerRole: UserRole | null;
	questionsCount: number;
	downloads: number;
	updatedAt: string;
	moderation: Moderation | null;
	isOwn: boolean;
	// The viewer has an open (not yet reviewed) report on it.
	reported: boolean;
	// The viewer already has a (not deleted) copy of it.
	copied: boolean;
}

// Public creator card: only reachable while the user has at least one library quiz.
export interface PublicProfile {
	uid: string;
	username: string;
	avatar: string;
	role: UserRole | null;
	createdAt: string;
	quizzes: PublicQuiz[];
}

export interface RunPlayer {
	id: number;
	nickname: string;
	// Form responses that asked for it; null otherwise.
	email: string | null;
	avatar: string;
	score: number;
	rank: number | null;
	answers: RunAnswer[];
}

// One answer given by a player; question and answer are 0-based positions in the quiz.
export interface RunAnswer {
	question: number;
	// Position of the chosen answer; null = asked but not answered (aloud turns), or a type without answers.
	answer: number | null;
	// Slider guess.
	value: number | null;
	// Pin dropped on the picture.
	pin: PinPoint | null;
	// Reorder: the order given, as positions in the right order ([0, 1, 2…] = right).
	order: number[] | null;
	isCorrect: boolean;
	timeMs: number;
	points: number;
}

export interface Run {
	id: number;
	mode: RunMode;
	startedAt: string;
	endedAt: string | null;
	players: RunPlayer[];
}

export interface PlayerAnswerDetail {
	question: string;
	answer: string | null;
	// false = no right answer to compare with (or a form that hides its score).
	graded: boolean;
	isCorrect: boolean;
	points: number;
	maxPoints: number;
	timeMs: number | null;
	timeLimit: number;
	correctAnswer: string;
}

// A form as the people filling it see it (no correct answers). Same fields as a player's question, so the phone pads render it.
export interface FormView {
	uid: string;
	title: string;
	askName: boolean;
	askEmail: boolean;
	questions: FormQuestion[];
}

export interface FormQuestion {
	type: QuestionType;
	text: string;
	image: string | null;
	answers: string[];
	answersCount: number;
	required: boolean;
	slider?: Pick<SliderSettings, 'min' | 'max' | 'step'>;
	items?: string[];
}

// Sent back after a submission: right answers among the graded questions.
export interface FormResult {
	// Missing when the form hides the score.
	correct?: number;
	graded?: number;
}
