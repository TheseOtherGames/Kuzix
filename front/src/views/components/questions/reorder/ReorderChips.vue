<script setup lang="ts">
// A row of item chips in random palette colours, numbered when `numbered`; `tone` colours them all instead
// (good = right order, bad = wrong). Shared by the board, reveal, remote, results and previews.
import { computed } from 'vue';
import { randomColors } from '@/utils/Reorder';

const props = defineProps<{
	items: string[];
	numbered?: boolean;
	tone?: 'good' | 'bad' | null;
	size?: 'md' | 'lg';
}>();

// New colours only when the number of items changes (next question), not on every snapshot.
const colors = computed(() => randomColors(props.items.length));
</script>

<template>
	<ol class="chips selectable" :class="[tone, size ?? 'md']">
		<li v-for="(item, itemIndex) in items" :key="itemIndex" :style="tone ? undefined : { '--item-color': colors[itemIndex] }">
			<span v-if="numbered" class="number">{{ itemIndex + 1 }}</span>{{ item }}
		</li>
	</ol>
</template>

<style scoped>
.chips {
	display: flex;
	flex-wrap: wrap;
	justify-content: center;
	gap: 0.5rem;
	margin: 0;
	padding: 0;
	list-style: none;
}

.chips li {
	display: inline-flex;
	align-items: center;
	gap: 0.4em;
	padding: 0.3em 0.8em;
	border: 2px solid transparent;
	border-radius: 999px;
	background: var(--item-color);
	color: var(--on-color);
	font-weight: 700;
	text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
	overflow-wrap: anywhere;
	box-shadow: 0 0.2rem 0 color-mix(in srgb, var(--item-color) 55%, black);
}

.lg li {
	font-size: clamp(1.1rem, 2.4vw, 2rem);
}

.good li {
	--item-color: var(--btn-success);
}

.bad li {
	--item-color: var(--btn-danger);
}

.number {
	display: grid;
	place-items: center;
	min-width: 1.5em;
	height: 1.5em;
	border-radius: 50%;
	background: rgba(0, 0, 0, 0.25);
	font-size: 0.75em;
}
</style>
