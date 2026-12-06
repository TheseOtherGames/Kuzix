<script setup lang="ts">
// Player phone: one coloured shape per answer (the texts are on the host screen).
// A form has no host screen: it passes the texts, and the pick stays highlighted so it can be changed.
import { ref } from 'vue';
import AnswerGrid from '@/views/components/game/AnswerGrid.vue';

defineProps<{ question: { answersCount: number; answers?: string[] } }>();
const emit = defineEmits<{ answer: [index: number] }>();

const selected = ref<number | null>(null);

const pick = (index: number): void => {
	selected.value = index;
	emit('answer', index);
};
</script>

<template>
	<AnswerGrid :count="question.answersCount" :texts="question.answers" :selected="selected" @select="pick" />
</template>
