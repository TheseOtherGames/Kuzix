<script setup lang="ts">
// Player phone: one coloured shape per answer (the texts are on the host screen).
import AnswerGrid from '@/views/components/game/AnswerGrid.vue';
import type { PlayerState } from '@/interfaces/Game/GameInterface';

defineProps<{ question: NonNullable<PlayerState['question']> }>();
const emit = defineEmits<{ answer: [index: number] }>();
</script>

<template>
	<AnswerGrid :count="question.answersCount" @select="emit('answer', $event)" />
</template>
