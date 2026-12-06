import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QUESTION_KINDS } from './question.kinds';
import type { Question } from './quiz.types';

const base = {
	id: 1,
	text: 'Q',
	timeLimit: 20,
	difficulty: 1,
	image: null,
};

test('choice: parse and judge', () => {
	const { choice } = QUESTION_KINDS;
	assert.throws(() => choice.parse({ answers: [{ text: 'a', isCorrect: false }, { text: 'b', isCorrect: false }] }, 'Q1'), /correct/);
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
	assert.deepEqual(slider.parse({ slider: settings }, 'Q1'), { answers: [], slider: settings });
	assert.throws(() => slider.parse({ slider: { ...settings, correctMax: 101 } }, 'Q1'), /inside/);
	assert.throws(() => slider.parse({ slider: { ...settings, max: 0 } }, 'Q1'), /below/);
	assert.throws(() => slider.parse({ slider: { ...settings, step: 0.001 } }, 'Q1'), /step/);
	assert.throws(() => slider.parse({}, 'Q1'), /numbers/);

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
	assert.deepEqual(pin.parse({ image: 'a'.repeat(32), pin: { area } }, 'Q1'), { answers: [], pin: { area } });
	assert.throws(() => pin.parse({ image: null, pin: { area } }, 'Q1'), /picture/);
	assert.throws(() => pin.parse({ image: 'a'.repeat(32), pin: { area: area.slice(0, 2) } }, 'Q1'), /points/);
	assert.throws(() => pin.parse({ image: 'a'.repeat(32), pin: { area: [...area, { x: 1.2, y: 0 }] } }, 'Q1'), /points/);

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
