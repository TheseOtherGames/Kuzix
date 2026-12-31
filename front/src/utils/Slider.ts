import type { SliderSettings } from '@/interfaces/Quiz/QuizInterface';
import { locale } from '@/i18n';

export type SliderRange = Pick<SliderSettings, 'min' | 'max' | 'step'>;

export const DEFAULT_SLIDER: SliderSettings = {
	min: 0,
	max: 100,
	step: 1,
	correctMin: 50,
	correctMax: 50,
};

// Same cap as the server (question.kinds.ts): a phone slider can't place more positions than that.
export const MAX_SLIDER_STEPS = 10000;

const decimalsOf = (value: number): number => {
	const text = String(value);

	return text.includes('.') ? text.split('.')[1].length : 0;
};

// Nearest position on the step grid, rounded to the range's decimals (a 0.5 start keeps its half with a step of 1) so 0.1 + 0.2 never shows 0.30000000000000004.
export const snap = (value: number, { min, max, step }: SliderRange): number => {
	const snapped = min + Math.round((value - min) / step) * step;

	return Number(Math.min(max, Math.max(min, snapped)).toFixed(Math.max(decimalsOf(min), decimalsOf(max), decimalsOf(step))));
};

const format = (value: number, decimals: number): string => {
	return value.toLocaleString(locale.value, { maximumFractionDigits: decimals, useGrouping: Math.abs(value) >= 10000 });
};

// As precise as the step, or as the value when it is finer (a 10.5 end with a step of 1); no separator below 10,000, so years read "1969", not "1,969".
export const formatValue = (value: number, step: number): string => {
	return format(value, Math.max(decimalsOf(step), decimalsOf(value)));
};

// An average gets one decimal more than the step: 1965.3 on a scale of years.
export const formatAverage = (values: number[], step: number): string | null => {
	return values.length ? format(values.reduce((sum, value) => sum + value, 0) / values.length, decimalsOf(step / 10)) : null;
};

// "42" for an exact answer, "40 – 60" for a range.
export const formatAnswer = ({ correctMin, correctMax, step }: Pick<SliderSettings, 'correctMin' | 'correctMax' | 'step'>): string => {
	return correctMin === correctMax ? formatValue(correctMin, step) : `${formatValue(correctMin, step)} – ${formatValue(correctMax, step)}`;
};

// Position on the track, 0 to 100.
export const percentOf = (value: number, { min, max }: Pick<SliderRange, 'min' | 'max'>): number => {
	return max > min ? ((value - min) / (max - min)) * 100 : 0;
};

export const isInRange = (value: number, { correctMin, correctMax }: Pick<SliderSettings, 'correctMin' | 'correctMax'>): boolean => {
	return value >= correctMin && value <= correctMax;
};

// Mirrors the server checks, so the editor can point at the field before saving.
export const sliderProblem = (settings: SliderSettings): 'range' | 'step' | 'answer' | null => {
	const {
		min, max, step, correctMin, correctMax,
	} = settings;
	if (![
		min,
		max,
		step,
		correctMin,
		correctMax,
	].every(Number.isFinite) || min >= max) {
		return 'range';
	}
	if (step <= 0 || (max - min) / step > MAX_SLIDER_STEPS) {
		return 'step';
	}

	return min <= correctMin && correctMin <= correctMax && correctMax <= max ? null : 'answer';
};
