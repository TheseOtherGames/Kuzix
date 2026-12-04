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
	assert.deepEqual(choice.judge(question, 1), { correct: true, answerId: 11, value: null });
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
	assert.deepEqual(slider.judge(range, 40), { correct: true, answerId: null, value: 40 });
	assert.equal(slider.judge(range, 61)?.correct, false);
	assert.equal(slider.judge(range, 101), null);
	assert.equal(slider.judge(range, Number.NaN), null);

	const exact: Question = { ...range, slider: { ...settings, correctMin: 42, correctMax: 42 } };
	assert.equal(slider.judge(exact, 42)?.correct, true);
	assert.equal(slider.judge(exact, 43)?.correct, false);
	assert.deepEqual(slider.view(exact), { answers: [], slider: { min: 0, max: 100, step: 1 } });
});
