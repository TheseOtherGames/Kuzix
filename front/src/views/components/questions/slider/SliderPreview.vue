<script setup lang="ts">
// Read-only scale of a question; the right band only comes for admins.
import { computed } from 'vue';
import SliderTrack from '@/views/components/questions/slider/SliderTrack.vue';
import type { QuestionPreview } from '@/interfaces/Quiz/QuizInterface';
import { DEFAULT_SLIDER } from '@/utils/Slider';

const props = defineProps<{ question: QuestionPreview }>();

const range = computed(() => ({ ...DEFAULT_SLIDER, ...props.question.slider }));
const correct = computed(() => {
	const { correctMin, correctMax } = props.question.slider ?? {};

	return correctMin === undefined || correctMax === undefined ? null : { correctMin, correctMax };
});
</script>

<template>
	<SliderTrack class="preview" :range="range" :correct="correct" />
</template>

<style scoped>
.preview {
	padding-top: 0.25rem;
}
</style>
