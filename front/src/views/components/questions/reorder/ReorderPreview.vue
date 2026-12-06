<script setup lang="ts">
// Read-only items of a question: shuffled, except for admins who get the right order.
import ReorderChips from '@/views/components/questions/reorder/ReorderChips.vue';
import type { QuestionPreview } from '@/interfaces/Quiz/QuizInterface';

defineProps<{ question: QuestionPreview }>();
</script>

<template>
	<ReorderChips v-if="question.reorder" class="preview" :items="question.reorder.items" />
</template>

<style scoped>
.preview {
	justify-content: flex-start;
	padding-top: 0.25rem;
}
</style>
