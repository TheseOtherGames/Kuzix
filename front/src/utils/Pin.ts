import type { PinPoint, QuestionDraft } from '@/interfaces/Quiz/QuizInterface';

// Same limits as the server (question.kinds.ts).
export const MIN_PIN_POINTS = 3;
export const MAX_PIN_POINTS = 40;

const clamp = (value: number): number => Math.min(1, Math.max(0, value));

// Where the pointer is on `element` (the picture), as fractions of its size; 4 decimals is finer than any screen.
export const pointOf = (event: MouseEvent, element: Element): PinPoint => {
	const box = element.getBoundingClientRect();

	return {
		x: Number(clamp((event.clientX - box.left) / box.width).toFixed(4)),
		y: Number(clamp((event.clientY - box.top) / box.height).toFixed(4)),
	};
};

// Even-odd ray casting, same as the server's judge.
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

// The server checks, as a pin.problem.* key suffix; null = fine.
export const pinProblem = (question: QuestionDraft): 'image' | 'area' | null => {
	if (!question.image) {
		return 'image';
	}

	return (question.pin?.area.length ?? 0) < MIN_PIN_POINTS ? 'area' : null;
};

export const formatPin = ({ x, y }: PinPoint): string => `${Math.round(x * 100)}%, ${Math.round(y * 100)}%`;
