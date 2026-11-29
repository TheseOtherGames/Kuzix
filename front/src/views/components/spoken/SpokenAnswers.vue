<script setup lang="ts">
import AnswerTile, { type AnswerTileState } from '@/views/components/game/AnswerTile.vue';

// The answer tiles of an out-loud turn, one state per tile (AnswerGrid only knows one picked answer).
// `selectable` makes the tiles buttons for the host; a 'wrong' tile (already given) never is.
const props = defineProps<{
	texts: string[];
	states: AnswerTileState[];
	selectable?: boolean;
}>();

const emit = defineEmits<{ select: [index: number] }>();

const pick = (index: number): void => {
	if (props.selectable && props.states[index] !== 'wrong') {
		emit('select', index);
	}
};
</script>

<template>
	<div class="grid">
		<AnswerTile
			v-for="(text, index) in texts"
			:key="index"
			:index="index"
			:text="text"
			:state="states[index]"
			:disabled="!selectable || states[index] === 'wrong'"
			@select="pick"
		/>
	</div>
</template>

<style scoped>
.grid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: clamp(0.5rem, 1.5vh, 1rem);
}

@media (max-width: 640px) {
	.grid {
		grid-template-columns: 1fr;
	}
}
</style>
