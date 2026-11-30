<script setup lang="ts">
// Host board, centre at reveal: the right answer, how many found it, and the crowd's average guess.
import { computed } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import type { HostState } from '@/interfaces/Game/GameInterface';
import { formatAnswer, formatAverage, isInRange } from '@/utils/Slider';
import { t } from '@/i18n';

const props = defineProps<{
	state: HostState;
	question: NonNullable<HostState['question']>;
}>();

const reveal = computed(() => props.state.reveal?.slider ?? null);
const step = computed(() => props.question.slider?.step ?? 1);
const right = computed(() => reveal.value?.guesses.filter((guess) => isInRange(guess, reveal.value!)).length ?? 0);
const average = computed(() => formatAverage(reveal.value?.guesses ?? [], step.value));
</script>

<template>
	<div v-if="reveal" class="summary">
		<p class="label">{{ t('slider.answer') }}</p>
		<p class="answer"><AppIcon name="check" /> {{ formatAnswer({ ...reveal, step }) }}</p>
		<p class="line">{{ t('slider.rightCount', { n: right, total: reveal.guesses.length }) }}</p>
		<p v-if="average" class="line muted">{{ t('slider.avgGuess', { value: average }) }}</p>
	</div>
</template>

<style scoped>
.summary {
	display: grid;
	justify-items: center;
	gap: 0.4rem;
	font-size: clamp(1rem, 2vw, 1.6rem);
	text-align: center;
}

.summary p {
	margin: 0;
}

.label {
	color: var(--text-muted);
	font-weight: 600;
	text-transform: uppercase;
	letter-spacing: 0.08em;
}

.answer {
	display: inline-flex;
	align-items: center;
	gap: 0.4em;
	padding: 0.15em 0.7em;
	border-radius: 999px;
	background: var(--btn-success);
	color: var(--on-color);
	font-size: clamp(2.2rem, 5.5vw, 4.8rem);
	font-weight: 800;
	box-shadow: 0 0.3rem 0 color-mix(in srgb, var(--btn-success) 55%, black);
	animation: pop 0.35s;
}

.line {
	font-weight: 600;
}

@keyframes pop {
	50% {
		transform: scale(1.1);
	}
}
</style>
