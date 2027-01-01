import type { QuizDraft } from '@/interfaces/Quiz/QuizInterface';
import type { MessageKey } from '@/locales/en';
import { isGraded, kindOf } from '@/utils/QuestionKinds';

// One remark of Kubi about a quiz being written. `question` = index of the question to show, if any.
export interface QuizRemark {
	key: MessageKey;
	question?: number;
}

const ENOUGH_TO_COMPARE = 4;

// What would stop the save first, then what would make a better quiz.
export const quizRemarks = (quiz: QuizDraft): QuizRemark[] => {
	const remarks: QuizRemark[] = [];
	if (!quiz.title.trim()) {
		remarks.push({ key: 'advice.editor.title' });
	}
	quiz.questions.forEach((question, index) => {
		const problem = kindOf(question.type).problem(question);
		if (!question.text.trim()) {
			remarks.push({ key: 'advice.editor.text', question: index });
		} else if (question.answers.some((answer) => !answer.text.trim())) {
			remarks.push({ key: 'advice.editor.answers', question: index });
		} else if (problem) {
			remarks.push({ key: problem, question: index });
		}
	});
	if (remarks.length) {
		return remarks;
	}
	if (quiz.kind !== 'form' && quiz.questions.length >= ENOUGH_TO_COMPARE) {
		const choices = quiz.questions.filter((question) => question.type === 'choice' && isGraded(question));
		const spots = new Set(choices.map((question) => question.answers.findIndex((answer) => answer.isCorrect)));
		if (choices.length >= ENOUGH_TO_COMPARE && spots.size === 1) {
			remarks.push({ key: 'advice.editor.sameSpot' });
		}
		if (new Set(quiz.questions.map((question) => question.type)).size === 1) {
			remarks.push({ key: 'advice.editor.sameType' });
		}
	}

	return remarks.length ? remarks : [{ key: 'advice.editor.ready' }];
};
