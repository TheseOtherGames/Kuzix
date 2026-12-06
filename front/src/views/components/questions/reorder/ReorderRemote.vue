<script setup lang="ts">
// Host remote: the shuffled items (the right order at reveal); aloud, the host taps them in the order the player says.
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
}>();

const emit = defineEmits<{ judge: [value: string[] | null] }>();

const reveal = computed(() => (props.state.phase === 'reveal' ? props.state.reveal?.reorder ?? null : null));
const right = computed(() => reveal.value?.orders.filter((order) => isRightOrder(order, reveal.value!.items)).length ?? 0);
</script>

<template>
	<div class="reorder">
		<template v-if="judging">
			<p class="muted">{{ t('reorder.judgeHint') }}</p>
			<ReorderPad :question="question" @answer="emit('judge', $event)" />
		</template>
		<template v-else-if="reveal">
			<ReorderChips :items="reveal.items" tone="good" numbered />
			<p class="muted">{{ t('reorder.rightCount', { n: right, total: reveal.orders.length }) }}</p>
		</template>
		<ReorderChips v-else :items="question.items ?? []" />
	</div>
</template>

<style scoped>
.reorder {
	display: grid;
	gap: 0.5rem;
	width: 100%;
}

.reorder p {
	margin: 0;
	text-align: center;
}
</style>
