<script setup lang="ts">
// Host board, bottom: nothing while players pin (the picture is in the centre). Aloud, the host drops the pin the player
// described here, and the reveal shows it on the picture.
import { computed } from 'vue';
import PinImage from '@/views/components/questions/pin/PinImage.vue';
import PinPad from '@/views/components/questions/pin/PinPad.vue';
import type { HostState } from '@/interfaces/Game/GameInterface';
import type { PinPoint } from '@/interfaces/Quiz/QuizInterface';
import { t } from '@/i18n';

const props = defineProps<{
	state: HostState;
	question: NonNullable<HostState['question']>;
	judging: boolean;
	aloud: boolean;
}>();

const emit = defineEmits<{ judge: [value: PinPoint | null]; remote: [] }>();

const reveal = computed(() => (props.state.phase === 'reveal' ? props.state.reveal?.pin ?? null : null));
// Aloud reveal: the pin said stays on screen whatever the reveal mode; the area only with the per-question reveal.
const said = computed(() => (props.aloud ? reveal.value?.pins[0] ?? null : null));
</script>

<template>
	<div v-if="judging" class="panel">
		<p class="muted">{{ t('pin.judgeHint') }}</p>
		<PinPad :question="question" @answer="emit('judge', $event)" />
	</div>
	<div v-else-if="said && question.image" class="panel">
		<PinImage :image="question.image" :area="state.revealMode === 'question' ? reveal!.area : null" :marker="said" />
	</div>
</template>

<style scoped>
.panel {
	--pin-height: 34vh;
	display: grid;
	gap: 0.5rem;
	width: min(100%, 72rem);
	margin: 0 auto;
	padding: clamp(0.75rem, 2vh, 1.5rem) clamp(1rem, 3vw, 2.5rem);
	border-radius: calc(var(--radius) * 1.5);
	background: var(--surface);
	box-shadow: var(--shadow);
}

.panel p {
	margin: 0;
	text-align: center;
}
</style>
