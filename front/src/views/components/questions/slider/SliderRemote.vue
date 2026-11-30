<script setup lang="ts">
// Host remote: the scale (and the answer at reveal); aloud, the host sets the spoken value here.
import { computed } from 'vue';
import SliderJudge from '@/views/components/questions/slider/SliderJudge.vue';
import SliderTrack from '@/views/components/questions/slider/SliderTrack.vue';
import type { HostState } from '@/interfaces/Game/GameInterface';
import { isInRange } from '@/utils/Slider';
import { t } from '@/i18n';

const props = defineProps<{
	state: HostState;
	question: NonNullable<HostState['question']>;
	judging: boolean;
}>();

const emit = defineEmits<{ judge: [value: number | null] }>();

const reveal = computed(() => (props.state.phase === 'reveal' ? props.state.reveal?.slider ?? null : null));
const right = computed(() => reveal.value?.guesses.filter((guess) => isInRange(guess, reveal.value!)).length ?? 0);
</script>

<template>
	<SliderJudge v-if="judging" :range="question.slider!" @judge="emit('judge', $event)" />
	<div v-else class="scale">
		<SliderTrack :range="question.slider!" :correct="reveal" :guesses="reveal?.guesses ?? []" />
		<p v-if="reveal" class="muted">{{ t('slider.rightCount', { n: right, total: reveal.guesses.length }) }}</p>
	</div>
</template>

<style scoped>
.scale {
	width: 100%;
}

.scale p {
	margin: 0.5rem 0 0;
}
</style>
