<script setup lang="ts">
// The question picture with the pin layers on top: the right area (polygon), every pin dropped (green inside, red outside)
// and one highlighted pin. `picking` makes the whole picture a button that emits the spot pressed; `movable` also emits
// `move` while the press is held (drag) and on arrow keys, from the current `marker`.
// Shared by the editor, the board, the remote, the phone, the results and the previews.
import { computed, ref } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import type { PinPoint } from '@/interfaces/Quiz/QuizInterface';
import { imageUrl } from '@/utils/Images';
import { isInArea, pointOf } from '@/utils/Pin';
import { t } from '@/i18n';

const props = defineProps<{
	image: string;
	area?: PinPoint[] | null;
	pins?: PinPoint[];
	marker?: PinPoint | null;
	picking?: boolean;
	movable?: boolean;
	// Scale up to the nearest size container (`container-type: size` on a parent), like the board picture.
	fill?: boolean;
}>();

const emit = defineEmits<{ pick: [point: PinPoint]; move: [point: PinPoint] }>();

// Arrow keys move the pin by this fraction of the picture.
const KEY_STEP = 0.02;
const KEY_MOVES: Record<string, [number, number]> = {
	ArrowLeft: [-1, 0],
	ArrowRight: [1, 0],
	ArrowUp: [0, -1],
	ArrowDown: [0, 1],
};

const ratio = ref<number | null>(null);

const measure = (event: Event): void => {
	const image = event.target as HTMLImageElement;
	ratio.value = image.naturalWidth / Math.max(1, image.naturalHeight);
};

const polygon = computed(() => (props.area ?? []).map((point) => `${point.x * 100},${point.y * 100}`).join(' '));
const dots = computed(() => (props.pins ?? []).map((pin) => {
	const right = props.area && props.area.length >= 3 ? isInArea(pin, props.area) : null;

	return { pin, state: right === null ? '' : right ? 'good' : 'bad' };
}));

const place = (point: PinPoint) => ({ left: `${point.x * 100}%`, top: `${point.y * 100}%` });

// Pointer: the spot pressed, then (movable) every spot while the press is held, even outside the picture (clamped).
const held = ref(false);

const press = (event: PointerEvent): void => {
	if (event.button !== 0) {
		return;
	}
	emit('pick', pointOf(event, event.currentTarget as Element));
	if (props.movable) {
		held.value = true;
		(event.currentTarget as Element).setPointerCapture(event.pointerId);
	}
};

const drag = (event: PointerEvent): void => {
	if (held.value) {
		emit('move', pointOf(event, event.currentTarget as Element));
	}
};

// A keyboard press has no pointer position (detail 0): it drops the pin in the middle, to move from there with the arrows.
const keyPick = (event: MouseEvent): void => {
	if (event.detail === 0 && !(props.movable && props.marker)) {
		emit('pick', { x: 0.5, y: 0.5 });
	}
};

const nudge = (event: KeyboardEvent): void => {
	const direction = KEY_MOVES[event.key];
	if (!props.movable || !props.marker || !direction) {
		return;
	}
	event.preventDefault();
	const clamp = (value: number): number => Number(Math.min(1, Math.max(0, value)).toFixed(4));
	emit('move', { x: clamp(props.marker.x + direction[0] * KEY_STEP), y: clamp(props.marker.y + direction[1] * KEY_STEP) });
};
</script>

<template>
	<div class="pin-image" :class="{ picking, fill, loaded: ratio }" :style="{ '--ratio': ratio ?? 1 }">
		<img :src="imageUrl(image)" :alt="t('img.alt')" draggable="false" @load="measure" />
		<svg v-if="area?.length" class="area" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
			<polygon v-if="area.length >= 3" :points="polygon" />
			<polyline v-else :points="polygon" />
		</svg>
		<span v-for="(dot, dotIndex) in dots" :key="dotIndex" class="dot" :class="dot.state" :style="place(dot.pin)"></span>
		<span v-if="marker" class="marker" :style="place(marker)"><AppIcon name="pin" /></span>
		<button
			v-if="picking"
			type="button"
			class="surface"
			:class="{ movable, held }"
			:aria-label="movable ? t('pin.surfaceMove') : t('pin.surface')"
			@pointerdown="press"
			@pointermove="drag"
			@pointerup="held = false"
			@pointercancel="held = false"
			@click="keyPick"
			@keydown="nudge"
		></button>
		<slot />
	</div>
</template>

<style scoped>
.pin-image {
	position: relative;
	width: fit-content;
	max-width: 100%;
	margin: 0 auto;
	line-height: 0;
	opacity: 0;
	transition: opacity 0.2s;
}

.pin-image.loaded {
	opacity: 1;
}

img {
	display: block;
	max-width: 100%;
	max-height: var(--pin-height, 60vh);
	border-radius: var(--radius-sm);
	box-shadow: var(--shadow);
	user-select: none;
	-webkit-user-drag: none;
}

/* Biggest size that fits the container, upscaling small pictures too (max-width/max-height never upscale). */
.pin-image.fill img {
	width: min(100cqw, 100cqh * var(--ratio));
	max-width: none;
	max-height: none;
}

.area {
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	overflow: visible;
	pointer-events: none;
}

.area polygon,
.area polyline {
	fill: color-mix(in srgb, var(--success) 30%, transparent);
	stroke: var(--success);
	stroke-width: 3;
	stroke-linejoin: round;
	vector-effect: non-scaling-stroke;
}

.area polyline {
	fill: none;
}

.dot {
	position: absolute;
	width: 0.9rem;
	height: 0.9rem;
	border: 2px solid #fff;
	border-radius: 50%;
	background: var(--color-3);
	box-shadow: 0 0 0 1px #2a2238;
	transform: translate(-50%, -50%);
	pointer-events: none;
}

.dot.good {
	background: var(--success);
}

.dot.bad {
	background: var(--danger);
}

/* The tip of the pin icon sits on the point. */
.marker {
	position: absolute;
	font-size: clamp(2rem, 4vw, 3rem);
	transform: translate(-50%, -80%);
	pointer-events: none;
	filter: drop-shadow(0 0.15rem 0.2rem rgb(0 0 0 / 35%));
	animation: drop 0.25s ease-out;
}

.marker :deep(svg) {
	display: block;
}

.surface {
	position: absolute;
	inset: 0;
	padding: 0;
	border: none;
	border-radius: var(--radius-sm);
	background: none;
	cursor: crosshair;
}

/* Dragging the pin must not scroll the page on phones. */
.surface.movable {
	touch-action: none;
}

.surface.held {
	cursor: grabbing;
}

.surface:focus-visible {
	outline: 3px solid var(--accent);
	outline-offset: 2px;
}

@keyframes drop {
	from {
		transform: translate(-50%, -140%);
		opacity: 0;
	}
}
</style>
