// Everything the front does differently per question type (mirror of server/src/features/quiz/question.kinds.ts).
// Screens never test `question.type`: they render the kind's components and call its helpers.
//
// Adding a type: extend QuestionType + its settings block (QuizInterface.ts, GameInterface.ts), give it a folder
// views/components/questions/<type>/ with one component per piece below, an icon, `qtype.<type>`/`qtype.<type>Hint`
// keys (+ its own), its AI prompt rules (`dash.ai.rules.<type>`) and an entry in QUESTION_KINDS.
//
// Component contracts (props → emits):
// - editor   v-model: QuestionDraft (its own fields only; text/time/difficulty are shared)
// - board    { state: HostState, question: HostQuestion, judging, aloud } → judge(value | null), remote()   bottom of the host board
// - reveal   { state: HostState, question: HostQuestion }                                                     centre of the board at reveal
// - remote   { state: HostState, question: HostQuestion, judging }        → judge(value | null)               host phone remote
// - pad      { question: PlayerQuestion }                                  → answer(value)                    player phone
// value = what the server judges (Guess): answer index, slider value, pin point or reorder texts.
// - stats    { question: QuestionDraft, given: RunAnswer[] }                                                  results, one question
// - preview  { question: QuestionPreview }                                                                    library / admin preview
import type { Component } from 'vue';
import type { HostState } from '@/interfaces/Game/GameInterface';
import type { QuestionDraft, QuestionType, RunAnswer } from '@/interfaces/Quiz/QuizInterface';
import type { MessageKey } from '@/locales/en';
import { formatValue, isInRange, sliderProblem, DEFAULT_SLIDER } from '@/utils/Slider';
import { formatPin, isInArea, pinProblem } from '@/utils/Pin';
import { isRightOrder, orderText, reorderProblem } from '@/utils/Reorder';
import ChoiceFields from '@/views/components/questions/choice/ChoiceFields.vue';
import ChoiceBoard from '@/views/components/questions/choice/ChoiceBoard.vue';
import ChoiceReveal from '@/views/components/questions/choice/ChoiceReveal.vue';
import ChoiceRemote from '@/views/components/questions/choice/ChoiceRemote.vue';
import ChoicePad from '@/views/components/questions/choice/ChoicePad.vue';
import ChoiceStats from '@/views/components/questions/choice/ChoiceStats.vue';
import ChoicePreview from '@/views/components/questions/choice/ChoicePreview.vue';
import SliderFields from '@/views/components/questions/slider/SliderFields.vue';
import SliderBoard from '@/views/components/questions/slider/SliderBoard.vue';
import SliderReveal from '@/views/components/questions/slider/SliderReveal.vue';
import SliderRemote from '@/views/components/questions/slider/SliderRemote.vue';
import SliderPad from '@/views/components/questions/slider/SliderPad.vue';
import SliderStats from '@/views/components/questions/slider/SliderStats.vue';
import SliderPreview from '@/views/components/questions/slider/SliderPreview.vue';
import PinFields from '@/views/components/questions/pin/PinFields.vue';
import PinBoard from '@/views/components/questions/pin/PinBoard.vue';
import PinReveal from '@/views/components/questions/pin/PinReveal.vue';
import PinRemote from '@/views/components/questions/pin/PinRemote.vue';
import PinPad from '@/views/components/questions/pin/PinPad.vue';
import PinStats from '@/views/components/questions/pin/PinStats.vue';
import PinPreview from '@/views/components/questions/pin/PinPreview.vue';
import ReorderFields from '@/views/components/questions/reorder/ReorderFields.vue';
import ReorderBoard from '@/views/components/questions/reorder/ReorderBoard.vue';
import ReorderReveal from '@/views/components/questions/reorder/ReorderReveal.vue';
import ReorderRemote from '@/views/components/questions/reorder/ReorderRemote.vue';
import ReorderPad from '@/views/components/questions/reorder/ReorderPad.vue';
import ReorderStats from '@/views/components/questions/reorder/ReorderStats.vue';
import ReorderPreview from '@/views/components/questions/reorder/ReorderPreview.vue';

const DEFAULT_ANSWERS = 4;

// Forms may ask without a right answer; a missing flag (quizzes, old drafts) means graded.
export const isGraded = (question: Pick<QuestionDraft, 'graded'>): boolean => question.graded !== false;

export interface QuestionKind {
	icon: string;
	label: MessageKey;
	hint: MessageKey;
	// Phone instruction under the timer.
	padHint: MessageKey;
	// Aloud "hide the answers": true when the board shows answer texts a player could read.
	hidesAnswers: boolean;
	// The question picture is required (and shown on phones): the editor drops "optional" and the Remove button.
	needsImage: boolean;
	// The type's own fields for a new question, or one switched to this type.
	create: () => Pick<QuestionDraft, 'answers' | 'slider' | 'pin' | 'reorder'>;
	// Checked before saving: the message to show (gets { n } = question number), or null. An ungraded question (forms,
	// `graded: false`) skips the right-answer checks; its editor hides those fields too.
	problem: (question: QuestionDraft) => MessageKey | null;
	// Aloud: what the turn player said was right (true), wrong (false) or nothing (null).
	verdict: (reveal: NonNullable<HostState['reveal']>) => boolean | null;
	// A player's answer as text (answers CSV).
	answerText: (question: QuestionDraft, entry: RunAnswer) => string;
	// AI prompt: the rules for this type (gets the form params, see buildAiPrompt) and one question of the JSON example.
	// null = the AI can't write this type (pin needs a picture), so the prompt form doesn't offer it.
	aiRules: MessageKey | null;
	aiExample: QuestionDraft | null;
	editor: Component;
	board: Component;
	reveal: Component;
	remote: Component;
	pad: Component;
	stats: Component;
	preview: Component;
}

const SLIDER_PROBLEMS = {
	range: 'editor.sliderRange',
	step: 'editor.sliderStep',
	answer: 'editor.sliderAnswer',
} as const;

const PIN_PROBLEMS = {
	image: 'editor.pinImage',
	area: 'editor.pinArea',
} as const;

const REORDER_PROBLEMS = {
	items: 'editor.reorderItems',
	tooMany: 'editor.reorderTooMany',
} as const;

export const QUESTION_KINDS: Record<QuestionType, QuestionKind> = {
	choice: {
		icon: 'choice',
		label: 'qtype.choice',
		hint: 'qtype.choiceHint',
		padHint: 'play.pick',
		hidesAnswers: true,
		needsImage: false,
		create: () => ({ answers: Array.from({ length: DEFAULT_ANSWERS }, (_, answerIndex) => ({ text: '', isCorrect: answerIndex === 0 })) }),
		problem: (question) => (!isGraded(question) || question.answers.some((answer) => answer.isCorrect) ? null : 'editor.missingCorrect'),
		verdict: (reveal) => {
			const given = reveal.counts.findIndex((count) => count > 0);

			return given < 0 ? null : reveal.correct.includes(given);
		},
		answerText: (question, entry) => (entry.answer === null ? '' : question.answers[entry.answer]?.text ?? ''),
		aiRules: 'dash.ai.rules.choice',
		aiExample: {
			type: 'choice',
			text: 'Question text?',
			timeLimit: 20,
			difficulty: 2,
			answers: [{ text: 'Right answer', isCorrect: true }, { text: 'Wrong answer', isCorrect: false }],
		},
		editor: ChoiceFields,
		board: ChoiceBoard,
		reveal: ChoiceReveal,
		remote: ChoiceRemote,
		pad: ChoicePad,
		stats: ChoiceStats,
		preview: ChoicePreview,
	},
	slider: {
		icon: 'slider',
		label: 'qtype.slider',
		hint: 'qtype.sliderHint',
		padHint: 'play.slide',
		hidesAnswers: false,
		needsImage: false,
		create: () => ({ answers: [], slider: { ...DEFAULT_SLIDER } }),
		problem: (question) => {
			const problem = question.slider ? sliderProblem(question.slider) : 'range';
			if (problem === 'answer' && !isGraded(question)) {
				return null;
			}

			return problem && SLIDER_PROBLEMS[problem];
		},
		verdict: (reveal) => {
			const guess = reveal.slider?.guesses[0];

			return guess === undefined ? null : isInRange(guess, reveal.slider!);
		},
		answerText: (question, entry) => (entry.value === null ? '' : formatValue(entry.value, question.slider?.step ?? 1)),
		aiRules: 'dash.ai.rules.slider',
		aiExample: {
			type: 'slider',
			text: 'In which year did the event happen?',
			timeLimit: 20,
			difficulty: 3,
			answers: [],
			slider: {
				min: 1900,
				max: 2000,
				step: 1,
				correctMin: 1969,
				correctMax: 1969,
			},
		},
		editor: SliderFields,
		board: SliderBoard,
		reveal: SliderReveal,
		remote: SliderRemote,
		pad: SliderPad,
		stats: SliderStats,
		preview: SliderPreview,
	},
	pin: {
		icon: 'pin',
		label: 'qtype.pin',
		hint: 'qtype.pinHint',
		padHint: 'play.pinIt',
		hidesAnswers: false,
		needsImage: true,
		create: () => ({ answers: [], pin: { area: [] } }),
		problem: (question) => {
			const problem = pinProblem(question);
			if (problem === 'area' && !isGraded(question)) {
				return null;
			}

			return problem && PIN_PROBLEMS[problem];
		},
		verdict: (reveal) => {
			const pin = reveal.pin?.pins[0];

			return pin === undefined ? null : isInArea(pin, reveal.pin!.area);
		},
		answerText: (_, entry) => (entry.pin ? formatPin(entry.pin) : ''),
		aiRules: null,
		aiExample: null,
		editor: PinFields,
		board: PinBoard,
		reveal: PinReveal,
		remote: PinRemote,
		pad: PinPad,
		stats: PinStats,
		preview: PinPreview,
	},
	reorder: {
		icon: 'reorder',
		label: 'qtype.reorder',
		hint: 'qtype.reorderHint',
		padHint: 'play.reorder',
		// The board must show the items: players need them to answer, even aloud.
		hidesAnswers: false,
		needsImage: false,
		create: () => ({ answers: [], reorder: { items: ['', '', ''] } }),
		problem: (question) => {
			const problem = reorderProblem(question);

			return problem && REORDER_PROBLEMS[problem];
		},
		verdict: (reveal) => {
			const order = reveal.reorder?.orders[0];

			return order === undefined ? null : isRightOrder(order, reveal.reorder!.items);
		},
		answerText: (question, entry) => (entry.order ? orderText(entry.order, question.reorder?.items ?? []) : ''),
		aiRules: 'dash.ai.rules.reorder',
		aiExample: {
			type: 'reorder',
			text: 'Put the words in order to make the proverb.',
			timeLimit: 30,
			difficulty: 2,
			answers: [],
			reorder: { items: ['Practice', 'makes', 'perfect'] },
		},
		editor: ReorderFields,
		board: ReorderBoard,
		reveal: ReorderReveal,
		remote: ReorderRemote,
		pad: ReorderPad,
		stats: ReorderStats,
		preview: ReorderPreview,
	},
};

export const QUESTION_TYPES = Object.keys(QUESTION_KINDS) as QuestionType[];
// The types the AI prompt can ask for.
export const AI_TYPES = QUESTION_TYPES.filter((type) => QUESTION_KINDS[type].aiRules);

// Unknown types (a newer server) fall back to choice rather than crashing a screen.
export const kindOf = (type: QuestionType | undefined): QuestionKind => QUESTION_KINDS[type ?? 'choice'] ?? QUESTION_KINDS.choice;
