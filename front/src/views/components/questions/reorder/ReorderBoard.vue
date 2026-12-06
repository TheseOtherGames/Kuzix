<script setup lang="ts">
// Host board, bottom: the shuffled items. Aloud, the host taps them in the order the player says, and the reveal shows it.
import { computed } from 'vue';
import ReorderChips from '@/views/components/questions/reorder/ReorderChips.vue';
import ReorderPad from '@/views/components/questions/reorder/ReorderPad.vue';
import type { HostState } from '@/interfaces/Game/GameInterface';
import { isRightOrder } from '@/utils/Reorder';
import { t } from '@/i18n';

const props = defineProps<{
	state: HostState;
	question: NonNullable<HostState['question']>;
	judging: boolean;
	aloud: boolean;
}>();

const emit = defineEmits<{ judge: [value: string[] | null]; remote: [] }>();

const reveal = computed(() => (props.state.phase === 'reveal' ? props.state.reveal?.reorder ?? null : null));
// Aloud reveal: the order said stays on screen, green or red only with the per-question reveal.
const said = computed(() => {
	const order = props.aloud ? reveal.value?.orders[0] : undefined;
	if (!order) {
		return null;
	}
	const items = reveal.value!.items;
	const right: 'good' | 'bad' = isRightOrder(order, items) ? 'good' : 'bad';

	return { items: order.map((position) => items[position]), tone: props.state.revealMode === 'question' ? right : null };
});
</script>

<template>
	<div v-if="judging" class="panel">
		<p class="muted">{{ t('reorder.judgeHint') }}</p>
		<ReorderPad :question="question" @answer="emit('judge', $event)" />
	</div>
	<div v-else-if="said" class="panel">
		<ReorderChips :items="said.items" :tone="said.tone" numbered size="lg" />
	</div>
	<div v-else-if="!reveal" class="panel">
		<ReorderChips :items="question.items ?? []" size="lg" />
	</div>
</template>

<style scoped>
.panel {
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
