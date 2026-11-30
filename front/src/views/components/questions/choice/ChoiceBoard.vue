<script setup lang="ts">
// Host board, bottom: the answer tiles (live in aloud mode, the host taps what the player said).
import { computed } from 'vue';
import AnswerGrid from '@/views/components/game/AnswerGrid.vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import type { HostState } from '@/interfaces/Game/GameInterface';
import { t } from '@/i18n';

const props = defineProps<{
	state: HostState;
	question: NonNullable<HostState['question']>;
	judging: boolean;
	aloud: boolean;
}>();

const emit = defineEmits<{ judge: [index: number | null]; remote: [] }>();

const showReveal = computed(() => props.state.phase === 'reveal' && props.state.revealMode === 'question');
// Aloud "hide answers": the display never shows the answer tiles; the host judges from a remote.
const hideTexts = computed(() => props.aloud && props.state.hideAnswers);
// Aloud reveal: the tile of the answer said stays on screen, whatever the reveal mode or "hide answers".
const shownGiven = computed(() => {
	if (!props.aloud || props.state.phase !== 'reveal') {
		return null;
	}
	const index = props.state.reveal?.counts.findIndex((count) => count > 0) ?? -1;

	return index < 0 ? null : index;
});
</script>

<template>
	<AnswerGrid
		v-if="!hideTexts || shownGiven !== null"
		class="answers"
		:count="question.answers.length"
		:texts="question.answers"
		:class="{ single: shownGiven !== null }"
		:selected="shownGiven"
		:only="shownGiven"
		:correct="showReveal ? state.reveal?.correct : null"
		:counts="showReveal && !aloud ? state.reveal?.counts : null"
		:disabled="!judging"
		@select="emit('judge', $event)"
	/>
	<div v-else-if="state.phase === 'question' && !state.remotesCount" class="need-remote">
		<AppIcon name="warning" />
		<span>{{ t('aloud.needRemote') }}</span>
		<BaseButton @click="emit('remote')"><AppIcon name="phone" /> {{ t('aloud.connectRemote') }}</BaseButton>
	</div>
</template>

<style scoped>
.need-remote {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: center;
	gap: 0.75rem 1rem;
	padding: clamp(0.75rem, 2vh, 1.25rem) clamp(1rem, 3vw, 2rem);
	border-radius: calc(var(--radius) * 1.5);
	background: var(--surface);
	box-shadow: var(--shadow);
	font-size: clamp(1.1rem, 2vw, 1.6rem);
	font-weight: 600;
	text-align: center;
}

.answers {
	--tile-min-height: clamp(3.5rem, 10vh, 7rem);
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: clamp(0.5rem, 1.5vh, 1rem) clamp(0.5rem, 1.5vw, 1rem);
}

.answers.single {
	grid-template-columns: minmax(0, 40rem);
	justify-content: center;
}

.answers :deep(.tile) {
	min-height: var(--tile-min-height);
}

.answers :deep(.text) {
	font-size: clamp(1.1rem, 2.4vw, 2.1rem);
}

.answers :deep(.symbol) {
	font-size: clamp(1.6rem, 3vw, 2.6rem);
}

@media (max-width: 860px) {
	.answers {
		grid-template-columns: minmax(0, 1fr);
	}
}
</style>
