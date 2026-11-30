<script setup lang="ts">
// Read-only answers of a question (library, dashboard update, admin); `correct` only comes for admins.
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import type { QuestionPreview } from '@/interfaces/Quiz/QuizInterface';
import { ANSWER_COLORS, ANSWER_ICONS } from '@/utils/Answers';

defineProps<{ question: QuestionPreview }>();
</script>

<template>
	<ul class="answers selectable">
		<li v-for="(answer, answerIndex) in question.answers" :key="answerIndex" :class="{ correct: question.correct?.includes(answerIndex) }" :style="{ '--answer-color': ANSWER_COLORS[answerIndex] }">
			<span class="symbol"><AppIcon :name="ANSWER_ICONS[answerIndex]" /></span>
			<span class="answer-text">{{ answer }}</span>
			<AppIcon v-if="question.correct?.includes(answerIndex)" class="ok" name="check" />
		</li>
	</ul>
</template>

<style scoped>
.answers {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(min(100%, 13rem), 1fr));
	gap: 0.5rem;
	margin: 0;
	padding: 0;
	list-style: none;
}

.answers li {
	display: flex;
	align-items: center;
	gap: 0.55rem;
	padding: 0.45rem 0.6rem;
	border: 1px solid color-mix(in srgb, var(--answer-color) 45%, var(--border));
	border-radius: var(--radius-sm);
	background: color-mix(in srgb, var(--answer-color) 10%, var(--surface));
	font-size: 0.92rem;
	overflow-wrap: anywhere;
}

.answers li.correct {
	outline: 2px solid var(--btn-success);
	outline-offset: 1px;
	font-weight: 600;
}

.symbol {
	flex-shrink: 0;
	display: grid;
	place-items: center;
	width: 1.7rem;
	height: 1.7rem;
	border-radius: 0.5rem;
	background: var(--answer-color);
	color: var(--on-color);
	box-shadow: 0 0.12rem 0 color-mix(in srgb, var(--answer-color) 55%, black);
}

.ok {
	flex-shrink: 0;
	margin-left: auto;
	color: var(--success);
}
</style>
