<script setup lang="ts">
// Host board, bottom: the scale. Players' guesses and the right band show at reveal; aloud, the host sets the spoken value here.
import { computed } from 'vue';
import SliderJudge from '@/views/components/questions/slider/SliderJudge.vue';
import SliderTrack from '@/views/components/questions/slider/SliderTrack.vue';
import type { HostState } from '@/interfaces/Game/GameInterface';

const props = defineProps<{
	state: HostState;
	question: NonNullable<HostState['question']>;
	judging: boolean;
	aloud: boolean;
}>();

const emit = defineEmits<{ judge: [value: number | null]; remote: [] }>();

const reveal = computed(() => (props.state.phase === 'reveal' ? props.state.reveal?.slider ?? null : null));
const showReveal = computed(() => props.state.revealMode === 'question' && reveal.value !== null);
// Aloud reveal: the value said stays on screen whatever the reveal mode, like the choice tile.
const said = computed(() => (props.aloud ? reveal.value?.guesses[0] ?? null : null));
</script>

<template>
	<div class="scale">
		<SliderJudge v-if="judging" :range="question.slider!" size="lg" @judge="emit('judge', $event)" />
		<SliderTrack
			v-else
			size="lg"
			:range="question.slider!"
			:correct="showReveal ? reveal : null"
			:guesses="showReveal && !aloud ? reveal!.guesses : []"
			:marker="said"
		/>
	</div>
</template>

<style scoped>
.scale {
	width: min(100%, 72rem);
	margin: 0 auto;
	padding: clamp(0.75rem, 2vh, 1.5rem) clamp(1rem, 3vw, 2.5rem);
	border-radius: calc(var(--radius) * 1.5);
	background: var(--surface);
	box-shadow: var(--shadow);
}
</style>
