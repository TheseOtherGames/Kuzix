<script setup lang="ts">
// Results of one pin question: every pin on the picture, green inside the right area, red outside.
import { computed } from 'vue';
import PinImage from '@/views/components/questions/pin/PinImage.vue';
import type { QuestionDraft, RunAnswer } from '@/interfaces/Quiz/QuizInterface';

const props = defineProps<{ question: QuestionDraft; given: RunAnswer[] }>();

const pins = computed(() => props.given.flatMap((entry) => (entry.pin ? [entry.pin] : [])));
</script>

<template>
	<div class="q-chart">
		<PinImage v-if="question.image" :image="question.image" :area="question.graded !== false ? question.pin?.area : undefined" :pins="pins" />
	</div>
</template>

<style scoped>
.q-chart {
	--pin-height: 18rem;
	align-self: center;
}
</style>
