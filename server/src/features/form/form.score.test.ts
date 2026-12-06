import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Question } from '../quiz/quiz.types';
import { scoreForm } from './form.score';

const base = {
	text: 'Q',
	timeLimit: 20,
	difficulty: 2,
	image: null,
	type: 'choice' as const,
	required: false,
	answers: [{ id: 10, text: 'a', isCorrect: true }, { id: 11, text: 'b', isCorrect: false }],
};
const questions: Question[] = [{ ...base, id: 1, graded: true }, { ...base, id: 2, graded: false }, { ...base, id: 3, graded: true }];

test('scoreForm: graded answers score, ungraded and skipped ones do not', () => {
	const scored = scoreForm(questions, [0, 0, null]);
	assert.equal(scored.rows.length, 2);
	assert.deepEqual(scored.rows.map((row) => row.judged.correct), [true, false]);
	assert.equal(scored.score, 400);
	assert.equal(scored.correct, 1);
	assert.equal(scored.graded, 2);
});

test('scoreForm: refuses a wrong count or an invalid answer', () => {
	assert.throws(() => scoreForm(questions, [0]), /One answer per question/);
	assert.throws(() => scoreForm(questions, [0, 5, null]), /Question 2/);
	const withRequired: Question[] = [questions[0], { ...questions[1], required: true }];
	assert.throws(() => scoreForm(withRequired, [0, null]), /Question 2: an answer is required/);
});
