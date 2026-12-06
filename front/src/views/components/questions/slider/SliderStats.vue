<script setup lang="ts">
// Results of one slider question: every guess on the scale, the right band, and a few numbers.
import { computed } from 'vue';
import SliderTrack from '@/views/components/questions/slider/SliderTrack.vue';
import type { QuestionDraft, RunAnswer } from '@/interfaces/Quiz/QuizInterface';
import { DEFAULT_SLIDER, formatAnswer, formatAverage, formatValue } from '@/utils/Slider';
import { t } from '@/i18n';

const props = defineProps<{ question: QuestionDraft; given: RunAnswer[] }>();

const settings = computed(() => props.question.slider ?? DEFAULT_SLIDER);
const guesses = computed(() => props.given.flatMap((entry) => (entry.value === null ? [] : [entry.value])));
const facts = computed(() => {
	const list = guesses.value;
	const format = (value: number): string => formatValue(value, settings.value.step);

	// An ungraded question (forms) has no answer to show, only the guesses.
	const answer = props.question.graded === false ? [] : [{ label: t('slider.answer'), value: formatAnswer(settings.value) }];

	return [...answer, { label: t('slider.average'), value: formatAverage(list, settings.value.step) ?? '–' }, { label: t('slider.spread'), value: list.length ? `${format(Math.min(...list))} – ${format(Math.max(...list))}` : '–' }];
});
</script>

<template>
	<div class="q-chart">
		<SliderTrack :range="settings" :correct="question.graded !== false ? settings : null" :guesses="guesses" />
	</div>
	<ul class="facts selectable">
		<li v-for="fact in facts" :key="fact.label">
			<span class="muted">{{ fact.label }}</span>
			<strong>{{ fact.value }}</strong>
		</li>
	</ul>
</template>

<style scoped>
.q-chart {
	align-self: center;
	padding: 0.5rem 0.25rem;
}

.facts {
	display: flex;
	flex-direction: column;
	gap: 0.35rem;
	margin: 0;
	padding: 0;
	list-style: none;
}

.facts li {
	display: flex;
	justify-content: space-between;
	gap: 0.5rem;
	padding: 0.35rem 0.6rem;
	border-radius: var(--radius-sm);
	background: var(--surface);
}
</style>
