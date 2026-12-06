import type { Question } from '../quiz/quiz.types';
import { QUESTION_KINDS, type JudgedAnswer } from '../quiz/question.kinds';
import { assert } from '../../core/httpError';
import { POINTS_PER_DIFFICULTY } from '../game/scoring';

export interface FormAnswerRow {
	questionId: number;
	judged: JudgedAnswer;
	points: number;
}

export interface ScoredForm {
	rows: FormAnswerRow[];
	score: number;
	correct: number;
	graded: number;
}

// Judges one response, `answers[i]` for question i (null = skipped). No timer: a right graded answer gets full points.
// An ungraded answer is kept as given but never counts as right.
export const scoreForm = (questions: Question[], answers: unknown): ScoredForm => {
	assert(Array.isArray(answers) && answers.length === questions.length, 'One answer per question expected');
	const rows = questions.flatMap((question, index): FormAnswerRow[] => {
		const answer = answers[index];
		if (answer === null || answer === undefined) {
			assert(!question.required, `Question ${index + 1}: an answer is required`);

			return [];
		}
		const judged = QUESTION_KINDS[question.type].judge(question, answer);
		assert(judged, `Question ${index + 1}: invalid answer`);
		const correct = question.graded && judged.correct;

		return [{ questionId: question.id, judged: { ...judged, correct }, points: correct ? question.difficulty * POINTS_PER_DIFFICULTY : 0 }];
	});

	return {
		rows,
		score: rows.reduce((sum, row) => sum + row.points, 0),
		correct: rows.filter((row) => row.judged.correct).length,
		graded: questions.filter((question) => question.graded).length,
	};
};
