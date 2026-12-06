import type pg from 'pg';
import type { Guess, HostState } from '../game/game.types';
import type { PinPoint, Question, QuestionInput, QuestionPreview, QuestionType, SliderSettings } from './quiz.types';
import { assert } from '../../core/httpError';
import type { PlanLimits } from '../user/user.types';
import { limitCap } from '../user/roles';

export const MIN_ANSWERS = 2;
export const MAX_ANSWERS = 6;
const MAX_SLIDER_VALUE = 1e9;
// Keeps a slider usable on a phone: at most this many positions between min and max.
const MAX_SLIDER_STEPS = 10000;
export const MIN_PIN_POINTS = 3;
export const MAX_PIN_POINTS = 40;
export const MIN_REORDER_ITEMS = 2;
const MAX_REORDER_TEXT = 80;

type Db = pg.Pool | pg.PoolClient;
type TypeFields = Pick<QuestionInput, 'answers' | 'slider' | 'pin' | 'reorder'>;

// How a player's answer is saved (player_answers row).
export interface JudgedAnswer {
	correct: boolean;
	answerId: number | null;
	value: number | null;
	pin: PinPoint | null;
	// Reorder: positions in the right order, in the order given (what is saved; the game keeps the texts sent).
	order?: number[];
}

// Everything that depends on the question type. Adding a type: extend QuestionType (both copies + the schema CHECK),
// add its optional settings block to QuestionInput if it needs one (+ its table), and a kind below.
// Outside this file, only the SQL texts of a player's report (getPlayerAnswers) know the types.
export interface QuestionKind {
	// Validates the type's own fields of a question body; `label` prefixes the error messages. `limits` = the author's.
	// `graded: false` (forms) needs no right answer: stored as one that matches anything, and never counted as right.
	parse(question: Partial<QuestionInput>, label: string, limits: PlanLimits): TypeFields;
	insert(db: pg.PoolClient, questionId: number, question: QuestionInput): Promise<void>;
	// The type's own fields of this quiz's questions, by question id.
	load(db: Db, quizId: number): Promise<Map<number, Partial<Question>>>;
	// A player's answer as sent (see Guess); null = not a valid answer.
	judge(question: Question, answer: unknown): JudgedAnswer | null;
	// What anyone may see while the question runs (players only get answers.length, never the texts).
	// `seed` = the player's id (0 for the host), for types that shuffle per player so neighbours see different orders.
	view(question: Question, seed?: number): Pick<NonNullable<HostState['question']>, 'answers' | 'slider' | 'items'>;
	// Players need the question picture on their phone (pin); otherwise it only shows on the host board.
	phoneImage: boolean;
	// `given` = every valid answer given to this question.
	reveal(question: Question, given: Guess[]): NonNullable<HostState['reveal']>;
	preview(question: Question, withCorrect: boolean): Pick<QuestionPreview, 'answers' | 'correct' | 'slider' | 'pin' | 'reorder'>;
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
		const graded = question.graded !== false;
		assert(
			Array.isArray(question.answers) && question.answers.length >= MIN_ANSWERS && question.answers.length <= MAX_ANSWERS,
			`${label}: ${MIN_ANSWERS} to ${MAX_ANSWERS} answers required`,
		);
		question.answers.forEach((answer) => {
			assert(answer && isString(answer.text, 120), `${label}: every answer needs a text (max 120 characters)`);
		});
		assert(!graded || question.answers.some((answer) => answer.isCorrect === true), `${label}: at least one answer must be correct`);

		return { answers: question.answers.map((answer) => ({ text: answer.text.trim(), isCorrect: graded && answer.isCorrect === true })) };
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
		const chosen = Number.isInteger(answer) ? question.answers[answer as number] : undefined;

		return chosen ? {
			correct: chosen.isCorrect, answerId: chosen.id, value: null, pin: null,
		} : null;
	},
	view: (question) => ({ answers: question.answers.map((answer) => answer.text) }),
	phoneImage: false,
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
		// Ungraded: the whole range is "right", which keeps the table's CHECK and every reader unchanged.
		const settings = question.slider && (question.graded !== false ? question.slider : { ...question.slider, correctMin: question.slider.min, correctMax: question.slider.max });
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

		return {
			correct: answer >= settings.correctMin && answer <= settings.correctMax, answerId: null, value: answer, pin: null,
		};
	},
	view: (question) => ({ answers: [], slider: sliderRange(question.slider!) }),
	phoneImage: false,
	reveal: (question, given) => ({
		correct: [],
		counts: [],
		slider: {
			correctMin: question.slider!.correctMin,
			correctMax: question.slider!.correctMax,
			guesses: given.filter((guess) => typeof guess === 'number'),
		},
	}),
	preview: (question, withCorrect) => ({ answers: [], slider: withCorrect ? question.slider! : sliderRange(question.slider!) }),
};

const isPinPoint = (value: unknown): value is PinPoint => {
	const point = value as PinPoint | null;

	return typeof point === 'object' && point !== null && [point.x, point.y].every((coordinate) => typeof coordinate === 'number' && coordinate >= 0 && coordinate <= 1);
};

// Even-odd ray casting. Coordinates are fractions of the picture, which keeps inside/outside whatever its size or ratio.
export const isInArea = ({ x, y }: PinPoint, area: PinPoint[]): boolean => {
	let inside = false;
	area.forEach((point, index) => {
		const previous = area[(index + area.length - 1) % area.length];
		if ((point.y > y) !== (previous.y > y) && x < ((previous.x - point.x) * (y - point.y)) / (previous.y - point.y) + point.x) {
			inside = !inside;
		}
	});

	return inside;
};

const WHOLE_PICTURE: PinPoint[] = [
	{ x: 0, y: 0 },
	{ x: 1, y: 0 },
	{ x: 1, y: 1 },
	{ x: 0, y: 1 },
];

const pin: QuestionKind = {
	parse: (question, label) => {
		assert(question.image, `${label}: a pin question needs a picture`);
		// Ungraded: the whole picture is the area.
		const area = question.graded !== false ? question.pin?.area : WHOLE_PICTURE;
		assert(
			Array.isArray(area) && area.length >= MIN_PIN_POINTS && area.length <= MAX_PIN_POINTS && area.every(isPinPoint),
			`${label}: the pin area needs ${MIN_PIN_POINTS} to ${MAX_PIN_POINTS} points on the picture`,
		);

		return { answers: [], pin: { area: area.map(({ x, y }) => ({ x, y })) } };
	},
	insert: async (db, questionId, question) => {
		const { area } = question.pin!;
		await db.query(
			`INSERT INTO question_pin_points (question_id, position, x, y)
			SELECT $1, point.position - 1, point.x, point.y FROM unnest($2::float8[], $3::float8[]) WITH ORDINALITY AS point(x, y, position)`,
			[questionId, area.map((point) => point.x), area.map((point) => point.y)],
		);
	},
	load: async (db, quizId) => {
		const { rows } = await db.query<PinPoint & { questionId: number }>(
			`SELECT p.question_id AS "questionId", p.x, p.y
			FROM question_pin_points p JOIN questions q ON q.id = p.question_id
			WHERE q.quiz_id = $1 ORDER BY p.question_id, p.position`,
			[quizId],
		);
		const byQuestion = new Map<number, Partial<Question>>();
		for (const { questionId, ...point } of rows) {
			const fields = byQuestion.get(questionId) ?? { pin: { area: [] } };
			fields.pin!.area.push(point);
			byQuestion.set(questionId, fields);
		}

		return byQuestion;
	},
	judge: (question, answer) => {
		if (!isPinPoint(answer)) {
			return null;
		}
		const point = { x: answer.x, y: answer.y };

		return {
			correct: isInArea(point, question.pin!.area), answerId: null, value: null, pin: point,
		};
	},
	view: () => ({ answers: [] }),
	phoneImage: true,
	reveal: (question, given) => ({
		correct: [],
		counts: [],
		pin: { area: question.pin!.area, pins: given.filter(isPinPoint) },
	}),
	preview: (question, withCorrect) => ({ answers: [], ...(withCorrect && { pin: question.pin }) }),
};

// mulberry32: a tiny seeded generator, so a shuffle is the same on every call.
const seededRandom = (seed: number): (() => number) => {
	let state = seed;

	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
		mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;

		return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
	};
};

// Positions of the items in the order one viewer sees them. Seeded by the question id and the viewer (player id, 0 for
// the host), so every snapshot of a player agrees while each player, in each game, gets their own order.
export const shuffledPositions = (question: Question, seed = 0): number[] => {
	const { items } = question.reorder!;
	const random = seededRandom(question.id ^ Math.imul(seed, 0x9e3779b1));
	const positions = items.map((_, position) => position);
	for (let index = positions.length - 1; index > 0; index -= 1) {
		const other = Math.floor(random() * (index + 1));
		[positions[index], positions[other]] = [positions[other], positions[index]];
	}
	// Never hand out the answer: a shuffle that reads right is turned by one.
	if (positions.every((position, index) => items[position] === items[index])) {
		positions.push(positions.shift()!);
	}

	return positions;
};

// Item positions for texts given in order; each text takes the first unused item with that text, so equal texts are
// interchangeable. null = not exactly the items (missing, extra or unknown text).
const orderOf = (items: string[], answer: unknown): number[] | null => {
	if (!Array.isArray(answer) || answer.length !== items.length) {
		return null;
	}
	const unused = items.map((_, position) => position);
	const order: number[] = [];
	for (const text of answer) {
		const found = unused.findIndex((position) => items[position] === text);
		if (found < 0) {
			return null;
		}
		order.push(unused.splice(found, 1)[0]);
	}

	return order;
};

const shuffledItems = (question: Question, seed?: number): string[] => shuffledPositions(question, seed).map((position) => question.reorder!.items[position]);

const reorder: QuestionKind = {
	parse: (question, label, limits) => {
		const items = question.reorder?.items;
		assert(
			Array.isArray(items) && items.length >= MIN_REORDER_ITEMS && items.every((item) => isString(item, MAX_REORDER_TEXT)),
			`${label}: at least ${MIN_REORDER_ITEMS} items to order required (max ${MAX_REORDER_TEXT} characters each)`,
		);
		assert(items.length <= limitCap(limits.maxReorderItems), `${label}: too many items to order for your plan`);

		return { answers: [], reorder: { items: items.map((item) => item.trim()) } };
	},
	insert: async (db, questionId, question) => {
		await db.query(
			`INSERT INTO question_reorder_items (question_id, position, text)
			SELECT $1, item.position - 1, item.text FROM unnest($2::text[]) WITH ORDINALITY AS item(text, position)`,
			[questionId, question.reorder!.items],
		);
	},
	load: async (db, quizId) => {
		const { rows } = await db.query<{ questionId: number; text: string }>(
			`SELECT r.question_id AS "questionId", r.text
			FROM question_reorder_items r JOIN questions q ON q.id = r.question_id
			WHERE q.quiz_id = $1 ORDER BY r.question_id, r.position`,
			[quizId],
		);
		const byQuestion = new Map<number, Partial<Question>>();
		for (const { questionId, text } of rows) {
			const fields = byQuestion.get(questionId) ?? { reorder: { items: [] } };
			fields.reorder!.items.push(text);
			byQuestion.set(questionId, fields);
		}

		return byQuestion;
	},
	// The answer is the item texts in the order given, so it does not depend on the shuffle that player saw (or the host,
	// judging aloud).
	judge: (question, answer) => {
		const { items } = question.reorder!;
		const order = orderOf(items, answer);

		return order && {
			correct: order.every((position, index) => items[position] === items[index]), answerId: null, value: null, pin: null, order,
		};
	},
	view: (question, seed) => ({ answers: [], items: shuffledItems(question, seed) }),
	phoneImage: false,
	reveal: (question, given) => ({
		correct: [],
		counts: [],
		reorder: { items: question.reorder!.items, orders: given.map((answer) => orderOf(question.reorder!.items, answer)).filter((order) => order !== null) },
	}),
	preview: (question, withCorrect) => ({
		answers: [],
		reorder: withCorrect ? question.reorder! : { items: shuffledItems(question) },
	}),
};

export const QUESTION_KINDS: Record<QuestionType, QuestionKind> = {
	choice, slider, pin, reorder,
};

export const isQuestionType = (value: unknown): value is QuestionType => {
	return typeof value === 'string' && Object.hasOwn(QUESTION_KINDS, value);
};
