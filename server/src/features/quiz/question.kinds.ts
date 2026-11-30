import type pg from 'pg';
import type { HostState } from '../game/game.types';
import type { Question, QuestionInput, QuestionPreview, QuestionType, SliderSettings } from './quiz.types';
import { assert } from '../../core/httpError';

export const MIN_ANSWERS = 2;
export const MAX_ANSWERS = 6;
const MAX_SLIDER_VALUE = 1e9;
// Keeps a slider usable on a phone: at most this many positions between min and max.
const MAX_SLIDER_STEPS = 10000;

type Db = pg.Pool | pg.PoolClient;
type TypeFields = Pick<QuestionInput, 'answers' | 'slider'>;

// How a player's answer is saved (player_answers row).
export interface JudgedAnswer {
	correct: boolean;
	answerId: number | null;
	value: number | null;
}

// Everything that depends on the question type. Adding a type: extend QuestionType (both copies + the schema CHECK),
// add its optional settings block to QuestionInput if it needs one (+ its table), and a kind below.
// Outside this file, only the SQL texts of a player's report (getPlayerAnswers) know the types.
export interface QuestionKind {
	// Validates the type's own fields of a question body; `label` prefixes the error messages.
	parse(question: Partial<QuestionInput>, label: string): TypeFields;
	insert(db: pg.PoolClient, questionId: number, question: QuestionInput): Promise<void>;
	// The type's own fields of this quiz's questions, by question id.
	load(db: Db, quizId: number): Promise<Map<number, Partial<Question>>>;
	// A player's answer (choice: answer index, slider: guessed value); null = not a valid answer.
	judge(question: Question, answer: number): JudgedAnswer | null;
	// What anyone may see while the question runs (players only get answers.length, never the texts).
	view(question: Question): Pick<NonNullable<HostState['question']>, 'answers' | 'slider'>;
	// `given` = every answer given to this question.
	reveal(question: Question, given: number[]): NonNullable<HostState['reveal']>;
	preview(question: Question, withCorrect: boolean): Pick<QuestionPreview, 'answers' | 'correct' | 'slider'>;
}

export const isString = (value: unknown, max: number): value is string => {
	return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
};

const isNumber = (value: unknown): value is number => {
	return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= MAX_SLIDER_VALUE;
};

const correctIndexes = (question: Question): number[] => {
	return question.answers.flatMap((answer, index) => (answer.isCorrect ? [index] : []));
};

const choice: QuestionKind = {
	parse: (question, label) => {
		assert(
			Array.isArray(question.answers) && question.answers.length >= MIN_ANSWERS && question.answers.length <= MAX_ANSWERS,
			`${label}: ${MIN_ANSWERS} to ${MAX_ANSWERS} answers required`,
		);
		question.answers.forEach((answer) => {
			assert(answer && isString(answer.text, 120), `${label}: every answer needs a text (max 120 characters)`);
		});
		assert(question.answers.some((answer) => answer.isCorrect === true), `${label}: at least one answer must be correct`);

		return { answers: question.answers.map((answer) => ({ text: answer.text.trim(), isCorrect: answer.isCorrect === true })) };
	},
	insert: async (db, questionId, question) => {
		for (const [position, answer] of question.answers.entries()) {
			await db.query(
				'INSERT INTO answers (question_id, position, text, is_correct) VALUES ($1, $2, $3, $4)',
				[
					questionId,
					position,
					answer.text,
					answer.isCorrect,
				],
			);
		}
	},
	load: async (db, quizId) => {
		const { rows } = await db.query<{ id: number; questionId: number; text: string; isCorrect: boolean }>(
			`SELECT a.id, a.question_id AS "questionId", a.text, a.is_correct AS "isCorrect"
			FROM answers a JOIN questions q ON q.id = a.question_id
			WHERE q.quiz_id = $1 ORDER BY a.position`,
			[quizId],
		);
		const byQuestion = new Map<number, Partial<Question>>();
		for (const { questionId, ...answer } of rows) {
			const fields = byQuestion.get(questionId) ?? { answers: [] };
			fields.answers!.push(answer);
			byQuestion.set(questionId, fields);
		}

		return byQuestion;
	},
	judge: (question, answer) => {
		const chosen = Number.isInteger(answer) ? question.answers[answer] : undefined;

		return chosen ? { correct: chosen.isCorrect, answerId: chosen.id, value: null } : null;
	},
	view: (question) => ({ answers: question.answers.map((answer) => answer.text) }),
	reveal: (question, given) => ({
		correct: correctIndexes(question),
		counts: question.answers.map((_, index) => given.filter((answer) => answer === index).length),
	}),
	preview: (question, withCorrect) => ({
		answers: question.answers.map((answer) => answer.text),
		...(withCorrect && { correct: correctIndexes(question) }),
	}),
};

const sliderRange = ({ min, max, step }: SliderSettings) => ({ min, max, step });

const slider: QuestionKind = {
	parse: (question, label) => {
		const settings = question.slider;
		assert(settings && [
			settings.min,
			settings.max,
			settings.step,
			settings.correctMin,
			settings.correctMax,
		].every(isNumber), `${label}: the slider needs numbers for its range and correct answer`);
		const {
			min, max, step, correctMin, correctMax,
		} = settings;
		assert(min < max, `${label}: the slider start must be below its end`);
		assert(step > 0 && (max - min) / step <= MAX_SLIDER_STEPS, `${label}: the slider step must be positive, with at most ${MAX_SLIDER_STEPS} steps`);
		assert(min <= correctMin && correctMin <= correctMax && correctMax <= max, `${label}: the correct answer must be inside the slider`);

		return {
			answers: [],
			slider: {
				min, max, step, correctMin, correctMax,
			},
		};
	},
	insert: async (db, questionId, question) => {
		const settings = question.slider!;
		await db.query(
			'INSERT INTO question_sliders (question_id, min, max, step, correct_min, correct_max) VALUES ($1, $2, $3, $4, $5, $6)',
			[
				questionId,
				settings.min,
				settings.max,
				settings.step,
				settings.correctMin,
				settings.correctMax,
			],
		);
	},
	load: async (db, quizId) => {
		const { rows } = await db.query<SliderSettings & { questionId: number }>(
			`SELECT s.question_id AS "questionId", s.min, s.max, s.step, s.correct_min AS "correctMin", s.correct_max AS "correctMax"
			FROM question_sliders s JOIN questions q ON q.id = s.question_id
			WHERE q.quiz_id = $1`,
			[quizId],
		);

		return new Map(rows.map(({ questionId, ...settings }) => [questionId, { slider: settings }]));
	},
	// Any value of the range counts, on a step or not: the phone slider decides how fine players can go.
	judge: (question, answer) => {
		const settings = question.slider!;
		if (!isNumber(answer) || answer < settings.min || answer > settings.max) {
			return null;
		}

		return { correct: answer >= settings.correctMin && answer <= settings.correctMax, answerId: null, value: answer };
	},
	view: (question) => ({ answers: [], slider: sliderRange(question.slider!) }),
	reveal: (question, given) => ({
		correct: [],
		counts: [],
		slider: { correctMin: question.slider!.correctMin, correctMax: question.slider!.correctMax, guesses: given },
	}),
	preview: (question, withCorrect) => ({ answers: [], slider: withCorrect ? question.slider! : sliderRange(question.slider!) }),
};

export const QUESTION_KINDS: Record<QuestionType, QuestionKind> = { choice, slider };

export const isQuestionType = (value: unknown): value is QuestionType => {
	return typeof value === 'string' && Object.hasOwn(QUESTION_KINDS, value);
};
