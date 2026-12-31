import type { UserRole } from '../user/user.types';

export type RevealMode = 'question' | 'end';

// phones: players join with the code on their phones. aloud: no phones, players answer out loud in turns, the host judges.
export type GameMode = 'phones' | 'aloud';

// What a run is: a live game, or a form accepting responses (one player per response).
export type RunMode = GameMode | 'form';

// quiz: played live. form: filled by anyone with its link (/forms/<uid>) while open; questions may have no right answer.
export type QuizKind = 'quiz' | 'form';

export interface AnswerInput {
	text: string;
	isCorrect: boolean;
}

// How a question is asked and judged; each one is a kind in question.kinds.ts.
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

// Common fields + one optional block per type that needs its own settings. answers is empty for types without answers.
export interface QuestionInput {
	type: QuestionType;
	text: string;
	timeLimit: number;
	difficulty: number;
	answers: AnswerInput[];
	slider?: SliderSettings;
	pin?: PinSettings;
	reorder?: ReorderSettings;
	// Picture shown with the question: hash of an `images` row (GET /api/images/:hash), null = none (required for pin).
	image: string | null;
	// false = no right or wrong answer (forms only; always true in a quiz).
	graded: boolean;
	// true = a form response must answer it (forms only; always false in a quiz).
	required: boolean;
}

export interface QuizInput {
	kind: QuizKind;
	// Forms only (ignored by quizzes): what each response must give (both off = anonymous), and whether it sees its score once sent.
	askName: boolean;
	askEmail: boolean;
	showScore: boolean;
	title: string;
	revealMode: RevealMode;
	countdown: number;
	// Full-screen ranking every N questions during a game (0 = never).
	rankingEvery: number;
	questions: QuestionInput[];
}

export interface Answer extends AnswerInput {
	id: number;
}

export interface Question extends Omit<QuestionInput, 'answers'> {
	id: number;
	answers: Answer[];
}

export type Moderation = 'warned' | 'banned';

export interface Quiz {
	id: number;
	uid: string;
	code: string | null;
	ownerId: number;
	kind: QuizKind;
	askName: boolean;
	askEmail: boolean;
	showScore: boolean;
	title: string;
	revealMode: RevealMode;
	countdown: number;
	rankingEvery: number;
	questions: Question[];
}

export interface QuizDetail extends Quiz {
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

// Read-only preview. Library: correct answers stay hidden so players can't look them up; admin: `correct` = answer indexes.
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

// A form as the people filling it see it: no correct answers. Same fields as a player's question, so the phone pads render it.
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
	// Choice: the answer texts (answersCount for the pads).
	answers: string[];
	answersCount: number;
	required: boolean;
	slider?: Pick<SliderSettings, 'min' | 'max' | 'step'>;
	// Reorder: shuffled.
	items?: string[];
}

// One answer per question, in order; null = skipped. Each one is a Guess (answer index, slider value, pin point, reorder texts).
export interface FormSubmission {
	// Only read when the form asks for them; a logged-in user's email comes from their account.
	nickname: string;
	email: string;
	answers: unknown[];
}

// Sent back after a submission: right answers among the graded questions. Empty when the form hides the score.
export interface FormResult {
	correct?: number;
	graded?: number;
}
