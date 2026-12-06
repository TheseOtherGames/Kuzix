<script setup lang="ts">
// Host board, centre at reveal: the items in the right order and how many players got it.
import { computed } from 'vue';
import ReorderChips from '@/views/components/questions/reorder/ReorderChips.vue';
import type { HostState } from '@/interfaces/Game/GameInterface';
import { isRightOrder } from '@/utils/Reorder';
import { t } from '@/i18n';

const props = defineProps<{
	state: HostState;
	question: NonNullable<HostState['question']>;
}>();

const reveal = computed(() => props.state.reveal?.reorder ?? null);
const right = computed(() => reveal.value?.orders.filter((order) => isRightOrder(order, reveal.value!.items)).length ?? 0);
</script>

<template>
	<div v-if="reveal" class="summary">
		<p class="label">{{ t('reorder.answer') }}</p>
		<ReorderChips class="answer" :items="reveal.items" tone="good" numbered size="lg" />
		<p class="line">{{ t('reorder.rightCount', { n: right, total: reveal.orders.length }) }}</p>
	</div>
</template>

<style scoped>
.summary {
	display: grid;
	justify-items: center;
	gap: 0.75rem;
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
	animation: pop 0.35s;
}

.line {
	font-weight: 600;
}

@keyframes pop {
	50% {
		transform: scale(1.06);
	}
}
</style>
