import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QUESTION_KINDS } from './question.kinds';
import type { Question } from './quiz.types';
import { PLANS } from '../user/plans';

const base = {
	id: 1,
	text: 'Q',
	timeLimit: 20,
	difficulty: 1,
	image: null,
	graded: true,
	required: false,
};

test('choice: parse and judge', () => {
	const { choice } = QUESTION_KINDS;
	assert.throws(() => choice.parse({ answers: [{ text: 'a', isCorrect: false }, { text: 'b', isCorrect: false }] }, 'Q1', PLANS.free), /correct/);
	const question: Question = {
		...base,
		type: 'choice',
		answers: [{ id: 10, text: 'a', isCorrect: false }, { id: 11, text: 'b', isCorrect: true }],
	};
	assert.deepEqual(choice.judge(question, 1), {
		correct: true, answerId: 11, value: null, pin: null,
	});
	assert.equal(choice.judge(question, 2), null);
	assert.equal(choice.judge(question, 0.5), null);
	assert.deepEqual(choice.reveal(question, [1, 1, 0]), { correct: [1], counts: [1, 2] });
});

test('slider: parse, judge an exact value and a range', () => {
	const { slider } = QUESTION_KINDS;
	const settings = {
		min: 0,
		max: 100,
		step: 1,
		correctMin: 40,
		correctMax: 60,
	};
	assert.deepEqual(slider.parse({ slider: settings }, 'Q1', PLANS.free), { answers: [], slider: settings });
	assert.throws(() => slider.parse({ slider: { ...settings, correctMax: 101 } }, 'Q1', PLANS.free), /inside/);
	assert.throws(() => slider.parse({ slider: { ...settings, max: 0 } }, 'Q1', PLANS.free), /below/);
	assert.throws(() => slider.parse({ slider: { ...settings, step: 0.001 } }, 'Q1', PLANS.free), /step/);
	assert.throws(() => slider.parse({}, 'Q1', PLANS.free), /numbers/);

	const range: Question = {
		...base, type: 'slider', answers: [], slider: settings,
	};
	assert.deepEqual(slider.judge(range, 40), {
		correct: true, answerId: null, value: 40, pin: null,
	});
	assert.equal(slider.judge(range, 61)?.correct, false);
	assert.equal(slider.judge(range, 101), null);
	assert.equal(slider.judge(range, Number.NaN), null);
	assert.equal(slider.judge(range, { x: 0.5, y: 0.5 }), null);

	const exact: Question = { ...range, slider: { ...settings, correctMin: 42, correctMax: 42 } };
	assert.equal(slider.judge(exact, 42)?.correct, true);
	assert.equal(slider.judge(exact, 43)?.correct, false);
	assert.deepEqual(slider.view(exact), { answers: [], slider: { min: 0, max: 100, step: 1 } });
});

test('pin: parse needs a picture and an area, judge inside a concave shape', () => {
	const { pin } = QUESTION_KINDS;
	// An L: the notch at the top right is outside.
	const area = [
		{ x: 0.1, y: 0.1 },
		{ x: 0.5, y: 0.1 },
		{ x: 0.5, y: 0.5 },
		{ x: 0.9, y: 0.5 },
		{ x: 0.9, y: 0.9 },
		{ x: 0.1, y: 0.9 },
	];
	assert.deepEqual(pin.parse({ image: 'a'.repeat(32), pin: { area } }, 'Q1', PLANS.free), { answers: [], pin: { area } });
	assert.throws(() => pin.parse({ image: null, pin: { area } }, 'Q1', PLANS.free), /picture/);
	assert.throws(() => pin.parse({ image: 'a'.repeat(32), pin: { area: area.slice(0, 2) } }, 'Q1', PLANS.free), /points/);
	assert.throws(() => pin.parse({ image: 'a'.repeat(32), pin: { area: [...area, { x: 1.2, y: 0 }] } }, 'Q1', PLANS.free), /points/);

	const question: Question = {
		...base, type: 'pin', image: 'a'.repeat(32), answers: [], pin: { area },
	};
	assert.deepEqual(pin.judge(question, { x: 0.3, y: 0.3, extra: 1 }), {
		correct: true, answerId: null, value: null, pin: { x: 0.3, y: 0.3 },
	});
	assert.equal(pin.judge(question, { x: 0.7, y: 0.3 })?.correct, false);
	assert.equal(pin.judge(question, { x: 0.7, y: 0.7 })?.correct, true);
	assert.equal(pin.judge(question, { x: 0.95, y: 0.95 })?.correct, false);
	assert.equal(pin.judge(question, 1), null);
	assert.equal(pin.judge(question, { x: -0.1, y: 0.5 }), null);
	assert.deepEqual(pin.reveal(question, [{ x: 0.3, y: 0.3 }, 2]).pin, { area, pins: [{ x: 0.3, y: 0.3 }] });
	assert.deepEqual(pin.preview(question, false), { answers: [] });
});

test('reorder: parse, shuffle, judge an order', () => {
	const { reorder } = QUESTION_KINDS;
	const items = [
		'The',
		'cat',
		'sat',
		'down',
	];
	assert.deepEqual(reorder.parse({ reorder: { items: [' The ', 'cat'] } }, 'Q1', PLANS.free), { answers: [], reorder: { items: ['The', 'cat'] } });
	assert.throws(() => reorder.parse({ reorder: { items: ['Alone'] } }, 'Q1', PLANS.free), /items/);
	assert.throws(() => reorder.parse({ reorder: { items: ['A', ''] } }, 'Q1', PLANS.free), /items/);
	assert.throws(() => reorder.parse({}, 'Q1', PLANS.free), /items/);
	const seven = { reorder: { items: [
		'1',
		'2',
		'3',
		'4',
		'5',
		'6',
		'7',
	] } };
	assert.throws(() => reorder.parse(seven, 'Q1', PLANS.free), /too many/);
	assert.equal(reorder.parse(seven, 'Q1', { ...PLANS.free, maxReorderItems: -1 }).reorder?.items.length, 7);

	const question: Question = {
		...base, type: 'reorder', answers: [], reorder: { items },
	};
	const shown = reorder.view(question).items!;
	assert.notDeepEqual(shown, items);
	assert.deepEqual([...shown].sort(), [...items].sort());
	assert.deepEqual(reorder.view(question).items, shown);
	assert.deepEqual(reorder.judge(question, items), {
		correct: true,
		answerId: null,
		value: null,
		pin: null,
		order: [
			0,
			1,
			2,
			3,
		],
	});
	assert.equal(reorder.judge(question, [...items].reverse())?.correct, false);
	assert.equal(reorder.judge(question, [
		'The',
		'The',
		'cat',
		'sat',
	]), null);
	assert.equal(reorder.judge(question, ['The', 'cat', 'sat']), null);
	assert.equal(reorder.judge(question, [
		0,
		1,
		2,
		3,
	]), null);
	assert.equal(reorder.judge(question, 1), null);
	// Equal texts are interchangeable.
	const twice: Question = { ...question, reorder: { items: ['a', 'b', 'a'] } };
	assert.deepEqual(reorder.judge(twice, ['a', 'b', 'a'])?.order, [0, 1, 2]);
	// Each player gets their own shuffle, never the right one.
	const long: Question = { ...question,
		reorder: { items: [
			'1',
			'2',
			'3',
			'4',
			'5',
			'6',
		] } };
	const seen = Array.from({ length: 20 }, (_, seed) => reorder.view(long, seed).items!.join());
	assert.ok(new Set(seen).size > 10);
	assert.ok(!seen.includes('1,2,3,4,5,6'));
	assert.deepEqual(reorder.view(long, 7), reorder.view(long, 7));
	const reversed = [...items].reverse();
	assert.deepEqual(reorder.reveal(question, [items, reversed, 2]).reorder?.orders, [
		[
			0,
			1,
			2,
			3,
		],
		[
			3,
			2,
			1,
			0,
		],
	]);
	assert.deepEqual(reorder.preview(question, false).reorder?.items, shown);
});

test('ungraded questions need no right answer', () => {
	const { choice, slider, pin } = QUESTION_KINDS;
	const answers = [{ text: 'a', isCorrect: true }, { text: 'b', isCorrect: false }];
	assert.deepEqual(choice.parse({ graded: false, answers }, 'Q1', PLANS.free).answers.map((answer) => answer.isCorrect), [false, false]);
	const settings = {
		min: 0,
		max: 10,
		step: 1,
		correctMin: 99,
		correctMax: 99,
	};
	assert.deepEqual(slider.parse({ graded: false, slider: settings }, 'Q1', PLANS.free).slider, {
		...settings, correctMin: 0, correctMax: 10,
	});
	assert.equal(pin.parse({ graded: false, image: 'a'.repeat(32) }, 'Q1', PLANS.free).pin?.area.length, 4);
});
