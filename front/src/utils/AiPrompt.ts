import type { QuestionType, QuizDraft } from '@/interfaces/Quiz/QuizInterface';
import type { MessageKey } from '@/locales/en';
import { locale, t, tp } from '@/i18n';
import { AI_TYPES, QUESTION_KINDS } from '@/utils/QuestionKinds';
import { maxReorderItems } from '@/utils/Reorder';

export type AiPromptOptions = {
	topic: string;
	count: number;
	// Question types the AI may use (at least one); each adds its own rules and example to the prompt.
	types: QuestionType[];
	answers: number;
	correctMin: number;
	correctMax: number;
	time: number;
	difficulty: number;
	language: string;
	notes: string;
};

export const defaultAiPromptOptions = (): AiPromptOptions => ({
	topic: '', count: 10, types: ['choice'], answers: 4, correctMin: 1, correctMax: 1, time: 20, difficulty: 0, language: locale.value, notes: '',
});

const clamp = (value: number, min: number, max: number, fallback: number): number =>
	Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;

// The form fills the {params}; the rules stay in sync with the server's parseQuizInput (and question.kinds.ts per type).
export const buildAiPrompt = (ai: AiPromptOptions, maxQuestions: number): string => {
	// Registry order, unknown or duplicate entries dropped; never empty.
	const types = AI_TYPES.filter((type) => ai.types.includes(type));
	const used = types.length ? types : ['choice' as const];
	const answers = clamp(ai.answers, 2, 6, 4);
	const correctMin = clamp(ai.correctMin, 1, answers, 1);
	const correctMax = clamp(ai.correctMax, correctMin, answers, correctMin);
	// Every type's rules get the same params; each one only uses its own.
	const params = {
		answers,
		// No limit still asks for short lists: a phone shows them all at once.
		reorderItems: Math.min(maxReorderItems(), 12),
		correct: correctMin === correctMax
			? tp('dash.ai.correctExact', correctMin)
			: t('dash.ai.correctRange', { min: correctMin, max: correctMax }),
	};
	const prompt = t('dash.aiPrompt', {
		topic: ai.topic.trim() || '[?]',
		count: clamp(ai.count, 1, maxQuestions, 10),
		types: used.length === 1
			? t('dash.ai.typesOne', { type: used[0] })
			: t('dash.ai.typesMix', { types: used.map((type) => `"${type}"`).join(', ') }),
		time: clamp(ai.time, 5, 120, 20),
		difficulty: ai.difficulty ? `${ai.difficulty} (${t(`q.level.${ai.difficulty}` as MessageKey)})` : t('dash.ai.mixed'),
		language: t(`dash.ai.lang.${ai.language}` as MessageKey),
	});
	const rules = used.map((type) => t(QUESTION_KINDS[type].aiRules!, params)).join('\n');
	const notes = ai.notes.trim() ? `\n${t('dash.ai.notesLine', { notes: ai.notes.trim() })}` : '';
	// The JSON example is kept out of i18n: its braces would be read as {params}.
	const example: QuizDraft = {
		title: 'Quiz title',
		revealMode: 'question',
		countdown: 3,
		rankingEvery: 2,
		questions: used.map((type) => QUESTION_KINDS[type].aiExample!),
	};

	return `${prompt}\n${rules}${notes}\n\n${JSON.stringify(example, null, 2)}`;
};
