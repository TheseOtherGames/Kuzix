<script setup lang="ts">
// Results of one reorder question: the right order and how many found it.
import { computed } from 'vue';
import ReorderChips from '@/views/components/questions/reorder/ReorderChips.vue';
import type { QuestionDraft, RunAnswer } from '@/interfaces/Quiz/QuizInterface';
import { t } from '@/i18n';

const props = defineProps<{ question: QuestionDraft; given: RunAnswer[] }>();

const orders = computed(() => props.given.filter((entry) => entry.order));
const right = computed(() => orders.value.filter((entry) => entry.isCorrect).length);
</script>

<template>
	<div class="q-chart">
		<ReorderChips :items="question.reorder?.items ?? []" :tone="question.graded === false ? undefined : 'good'" numbered />
	</div>
	<p v-if="question.graded !== false" class="facts">{{ t('reorder.rightCount', { n: right, total: orders.length }) }}</p>
</template>

<style scoped>
.q-chart {
	align-self: center;
	padding: 0.5rem 0.25rem;
}

.facts {
	align-self: center;
	margin: 0;
	font-weight: 600;
}
</style>
