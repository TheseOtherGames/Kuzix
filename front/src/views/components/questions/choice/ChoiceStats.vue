<script setup lang="ts">
// Results of one choice question: how many picked each answer (chart + list).
import { computed } from 'vue';
import AnswerChart from '@/views/components/game/AnswerChart.vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import type { QuestionDraft, RunAnswer } from '@/interfaces/Quiz/QuizInterface';
import { ANSWER_COLORS, ANSWER_ICONS } from '@/utils/Answers';

const props = defineProps<{ question: QuestionDraft; given: RunAnswer[] }>();

const counts = computed(() => props.question.answers.map((_, answerIndex) => props.given.filter((entry) => entry.answer === answerIndex).length));
const correctIndexes = computed(() => props.question.answers.flatMap((answer, answerIndex) => (answer.isCorrect ? [answerIndex] : [])));
</script>

<template>
	<div class="q-chart"><AnswerChart :counts="counts" :correct="correctIndexes" /></div>
	<ul class="q-answers selectable">
		<li v-for="(answer, answerIndex) in question.answers" :key="answerIndex" :class="{ correct: answer.isCorrect }" :style="{ '--answer-color': ANSWER_COLORS[answerIndex] }">
			<span class="symbol"><AppIcon :name="ANSWER_ICONS[answerIndex]" /></span>
			<span class="answer-text">{{ answer.text }}</span>
			<AppIcon v-if="answer.isCorrect" class="ok" name="check" />
			<span class="answer-count">{{ counts[answerIndex] }}</span>
		</li>
	</ul>
</template>

<style scoped>
.q-chart {
	min-height: 11rem;
}

.q-answers {
	display: flex;
	flex-direction: column;
	gap: 0.35rem;
	margin: 0;
	padding: 0;
	list-style: none;
}

.q-answers li {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	padding: 0.35rem 0.6rem;
	border-left: 0.3rem solid var(--answer-color);
	border-radius: var(--radius-sm);
	background: var(--surface);
	opacity: 0.75;
}

.q-answers li.correct {
	opacity: 1;
	font-weight: 600;
}

.symbol {
	color: var(--answer-color);
}

.answer-text {
	flex: 1;
	min-width: 0;
	overflow-wrap: anywhere;
}

.ok {
	color: var(--success);
}

.answer-count {
	font-variant-numeric: tabular-nums;
	font-weight: 700;
}
</style>
