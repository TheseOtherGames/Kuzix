<script setup lang="ts">
import { computed } from 'vue';
import TimerRing from '@/views/components/game/TimerRing.vue';
import type { Guess, PlayerState } from '@/interfaces/Game/GameInterface';
import { kindOf } from '@/utils/QuestionKinds';
import { t } from '@/i18n';

const props = defineProps<{ question: NonNullable<PlayerState['question']> }>();
const emit = defineEmits<{ answer: [value: Guess] }>();

const kind = computed(() => kindOf(props.question.type));
</script>

<template>
	<section class="answering">
		<div class="timer-row">
			<TimerRing size="sm" :remaining-ms="question.remainingMs" :duration="question.timeLimit" running />
			<span class="muted">{{ t(kind.padHint) }}</span>
		</div>
		<component :is="kind.pad" :key="question.index" :question="question" @answer="emit('answer', $event)" />
	</section>
</template>

<style scoped>
.answering {
	display: flex;
	flex: 1;
	flex-direction: column;
	gap: 0.75rem;
	padding: 0.75rem;
}

.timer-row {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 0.75rem;
}

.answering > :last-child {
	flex: 1;
}

@media (min-width: 900px) {
	.answering {
		width: min(100%, 56rem);
		margin: 0 auto;
	}
}
</style>
