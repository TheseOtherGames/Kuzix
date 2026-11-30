<script setup lang="ts">
// Host board, centre at reveal: how many picked each answer.
import AnswerChart from '@/views/components/game/AnswerChart.vue';
import type { HostState } from '@/interfaces/Game/GameInterface';

defineProps<{
	state: HostState;
	question: NonNullable<HostState['question']>;
}>();
</script>

<template>
	<AnswerChart v-if="state.reveal" class="chart" :counts="state.reveal.counts" :correct="state.reveal.correct" />
</template>

<style scoped>
.chart {
	width: 100%;
}
</style>
