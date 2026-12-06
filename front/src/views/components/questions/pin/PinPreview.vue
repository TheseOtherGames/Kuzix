<script setup lang="ts">
// Read-only area of a question: only admins get it (the list already shows the picture to everyone else).
import PinImage from '@/views/components/questions/pin/PinImage.vue';
import type { QuestionPreview } from '@/interfaces/Quiz/QuizInterface';

defineProps<{ question: QuestionPreview }>();
</script>

<template>
	<PinImage v-if="question.image && question.pin?.area" class="preview" :image="question.image" :area="question.pin.area" />
</template>

<style scoped>
.preview {
	--pin-height: 12rem;
	margin-top: 0.5rem;
}
</style>
