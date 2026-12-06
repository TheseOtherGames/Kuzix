import type { QuestionDraft } from '@/interfaces/Quiz/QuizInterface';
import { ANSWER_COLORS } from '@/utils/Answers';
import { auth } from '@/utils/Auth';
import { limitCap } from '@/utils/Roles';

// Same limits as the server (question.kinds.ts); the item count is capped by the author's plan/role.
export const MIN_REORDER_ITEMS = 2;
export const MAX_REORDER_TEXT = 80;

// `order` = positions in the right order; equal texts are interchangeable, like the server's judge.
export const isRightOrder = (order: number[], items: string[]): boolean => order.every((position, index) => items[position] === items[index]);

export const orderText = (order: number[], items: string[]): string => order.map((position) => items[position] ?? '').join(' ');

export const maxReorderItems = (): number => limitCap(auth.user?.limits.maxReorderItems ?? 0);

// The editor's "split" helper: one item per word, up to the limit.
export const splitSentence = (sentence: string): string[] => sentence.split(/\s+/).filter(Boolean).slice(0, maxReorderItems());

export const reorderProblem = (question: QuestionDraft): 'items' | 'tooMany' | null => {
	const items = question.reorder?.items ?? [];
	if (items.length < MIN_REORDER_ITEMS || !items.every((item) => item.trim())) {
		return 'items';
	}

	return items.length > maxReorderItems() ? 'tooMany' : null;
};

// A colour per item from the answer palette, in random order: the palette is shuffled then repeated, so neighbours in
// the starting order never share a colour. Index it by item, not by slot, so a colour follows its item when moved.
export const randomColors = (count: number): string[] => {
	const palette = [...ANSWER_COLORS];
	for (let index = palette.length - 1; index > 0; index -= 1) {
		const other = Math.floor(Math.random() * (index + 1));
		[palette[index], palette[other]] = [palette[other], palette[index]];
	}

	return Array.from({ length: count }, (_, index) => palette[index % palette.length]);
};
