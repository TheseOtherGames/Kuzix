<script setup lang="ts">
// Player phone: the shuffled items in one coloured list; drag them (or focus one and use the arrow keys) into the right
// order, then validate. Also the aloud judge on the board and remote. Sends the texts in the order chosen (see Guess).
import { computed, ref } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import { randomColors } from '@/utils/Reorder';
import { t } from '@/i18n';

const props = defineProps<{ question: { items?: string[] } }>();
const emit = defineEmits<{ answer: [value: string[]] }>();

const items = computed(() => props.question.items ?? []);
// Indexes in `items`, in the order the player has put them.
const order = ref(items.value.map((_, itemIndex) => itemIndex));
const colors = randomColors(items.value.length);
const dragging = ref<number | null>(null);
const list = ref<HTMLElement | null>(null);

const moveTo = (itemIndex: number, slot: number): void => {
	const from = order.value.indexOf(itemIndex);
	if (from !== slot && slot >= 0 && slot < order.value.length) {
		order.value.splice(from, 1);
		order.value.splice(slot, 0, itemIndex);
	}
};

const grab = (event: PointerEvent, itemIndex: number): void => {
	dragging.value = itemIndex;
	(event.currentTarget as Element).setPointerCapture(event.pointerId);
};

// The dragged item takes the slot of the item whose centre is nearest the pointer; the others slide (TransitionGroup).
// Layout offsets, not getBoundingClientRect: the slide animation moves chips with transforms, which would make the
// target jump back and forth while they travel.
const drag = (event: PointerEvent): void => {
	if (dragging.value === null || !list.value) {
		return;
	}
	const origin = list.value.getBoundingClientRect();
	const x = event.clientX - origin.left;
	const y = event.clientY - origin.top;
	const chips = [...list.value.querySelectorAll<HTMLElement>('.chip')];
	let nearest = 0;
	let best = Infinity;
	chips.forEach((chip, slot) => {
		const distance = Math.hypot(x - (chip.offsetLeft + chip.offsetWidth / 2), y - (chip.offsetTop + chip.offsetHeight / 2));
		if (distance < best) {
			best = distance;
			nearest = slot;
		}
	});
	moveTo(dragging.value, nearest);
};

const KEY_MOVES: Record<string, number> = {
	ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1,
};

const nudge = (event: KeyboardEvent, itemIndex: number): void => {
	const offset = KEY_MOVES[event.key];
	if (offset) {
		event.preventDefault();
		moveTo(itemIndex, order.value.indexOf(itemIndex) + offset);
	}
};
</script>

<template>
	<form class="pad" @submit.prevent="emit('answer', order.map((itemIndex) => items[itemIndex]))">
		<div ref="list" class="list">
			<TransitionGroup tag="ol" name="slide" class="items" :aria-label="t('reorder.yourOrder')">
				<li
					v-for="(itemIndex, slot) in order"
					:key="itemIndex"
					class="chip"
					:class="{ dragging: dragging === itemIndex }"
					:style="{ '--item-color': colors[itemIndex] }"
					tabindex="0"
					:aria-label="t('reorder.itemAt', { item: items[itemIndex], n: slot + 1, total: order.length })"
					@pointerdown.prevent="grab($event, itemIndex)"
					@pointermove="drag"
					@pointerup="dragging = null"
					@pointercancel="dragging = null"
					@keydown="nudge($event, itemIndex)"
				>
					<span class="number">{{ slot + 1 }}</span>{{ items[itemIndex] }}
				</li>
			</TransitionGroup>
		</div>
		<BaseButton type="submit" size="lg" variant="success" block :disabled="!items.length"><AppIcon name="check" /> {{ t('reorder.validate') }}</BaseButton>
	</form>
</template>

<style scoped>
.pad {
	display: flex;
	flex-direction: column;
	justify-content: center;
	gap: 1.25rem;
	width: min(100%, 48rem);
	margin: 0 auto;
}

/* Offset parent of the chips, so their offsets are measured from here. */
.list {
	position: relative;
}

.items {
	display: flex;
	flex-wrap: wrap;
	justify-content: center;
	gap: 0.6rem;
	margin: 0;
	padding: 0;
	list-style: none;
}

.chip {
	display: inline-flex;
	align-items: center;
	gap: 0.45em;
	min-height: 3.2rem;
	padding: 0.4em 1em 0.4em 0.5em;
	border-radius: 999px;
	background: var(--item-color);
	color: var(--on-color);
	font-size: 1.2rem;
	font-weight: 700;
	text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
	overflow-wrap: anywhere;
	box-shadow: 0 0.3rem 0 color-mix(in srgb, var(--item-color) 55%, black);
	cursor: grab;
	touch-action: none;
	user-select: none;
	transition: transform 0.15s, box-shadow 0.15s;
}

.chip:hover {
	transform: translateY(-2px);
	box-shadow: 0 0.4rem 0 color-mix(in srgb, var(--item-color) 55%, black);
}

.chip:focus-visible {
	outline: 3px solid var(--focus-ring);
	outline-offset: 2px;
}

.chip.dragging {
	z-index: 1;
	transform: scale(1.08) rotate(-2deg);
	box-shadow: 0 0.6rem 1rem rgb(0 0 0 / 30%);
	cursor: grabbing;
}

.number {
	display: grid;
	place-items: center;
	min-width: 1.7em;
	height: 1.7em;
	border-radius: 50%;
	background: rgba(0, 0, 0, 0.25);
	font-size: 0.8em;
}

.slide-move {
	transition: transform 0.2s ease;
}
</style>
