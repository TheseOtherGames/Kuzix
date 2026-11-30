<script setup lang="ts">
// Interactive scale: big readout, a thick native range input and -/+ buttons for fine steps.
// Used by the player's phone and by the host judging a spoken answer (aloud).
import { computed } from 'vue';
import { formatValue, snap, type SliderRange } from '@/utils/Slider';
import { t } from '@/i18n';

const props = defineProps<{ range: SliderRange; size?: 'md' | 'lg' }>();
const value = defineModel<number>({ required: true });

const nudge = (steps: number): void => {
	value.value = snap(value.value + steps * props.range.step, props.range);
};

const fill = computed(() => `${((value.value - props.range.min) / (props.range.max - props.range.min)) * 100}%`);
</script>

<template>
	<div class="slider-input" :class="size ?? 'md'">
		<output class="readout" aria-live="polite">{{ formatValue(value, range.step) }}</output>
		<div class="row">
			<button type="button" class="nudge" :disabled="value <= range.min" :aria-label="t('slider.less')" @click="nudge(-1)">−</button>
			<input
				v-model.number="value"
				type="range"
				:min="range.min"
				:max="range.max"
				:step="range.step"
				:aria-label="t('slider.trackLabel', { min: formatValue(range.min, range.step), max: formatValue(range.max, range.step) })"
				:style="{ '--fill': fill }"
			/>
			<button type="button" class="nudge" :disabled="value >= range.max" :aria-label="t('slider.more')" @click="nudge(1)">+</button>
		</div>
		<div class="ends">
			<span>{{ formatValue(range.min, range.step) }}</span>
			<span>{{ formatValue(range.max, range.step) }}</span>
		</div>
	</div>
</template>

<style scoped>
.slider-input {
	--thumb: 2.6rem;
	--rail: 1.2rem;
	display: flex;
	flex-direction: column;
	align-items: stretch;
	gap: 0.5rem;
	width: 100%;
}

.lg {
	--thumb: clamp(2.2rem, 4.5vh, 3.2rem);
	--rail: clamp(1rem, 2vh, 1.5rem);
	display: grid;
	grid-template-columns: auto minmax(0, 1fr);
	align-items: center;
	column-gap: 1rem;
	row-gap: 0.2rem;
}

/* Projector: the readout sits left of the slider, so the board keeps its height. */
.lg .readout {
	grid-row: span 2;
	font-size: clamp(1.8rem, 4vw, 3rem);
}

.lg .ends {
	grid-column: 2;
}

.readout {
	align-self: center;
	min-width: 5ch;
	padding: 0.15em 0.6em;
	border-radius: 999px;
	background: var(--color-3);
	color: #1e2230;
	font-size: clamp(2.2rem, 9vw, 3.6rem);
	font-weight: 800;
	font-variant-numeric: tabular-nums;
	text-align: center;
	box-shadow: 0 0.3rem 0 color-mix(in srgb, var(--color-3) 55%, black);
}

.row {
	display: flex;
	align-items: center;
	gap: 0.6rem;
}

.nudge {
	display: grid;
	flex-shrink: 0;
	place-items: center;
	width: 3rem;
	height: 3rem;
	border: 2px solid var(--border);
	border-radius: 50%;
	background: var(--surface);
	color: var(--text);
	font: inherit;
	font-size: 1.6rem;
	font-weight: 700;
	cursor: pointer;
	/* no double-tap zoom on fast repeated taps */
	touch-action: manipulation;
	box-shadow: 0 0.2rem 0 color-mix(in srgb, var(--surface) 55%, black);
	transition: transform 0.12s, border-color 0.15s;
}

.nudge:hover:not(:disabled) {
	border-color: var(--accent-line);
	transform: translateY(-0.1rem);
}

.nudge:active:not(:disabled) {
	transform: translateY(0.15rem);
	box-shadow: none;
}

.nudge:disabled {
	opacity: 0.4;
	cursor: not-allowed;
}

input[type='range'] {
	flex: 1;
	height: var(--thumb);
	margin: 0;
	padding: 0;
	border: none;
	background: none;
	cursor: pointer;
	appearance: none;
	touch-action: none;
}

input[type='range']:focus-visible {
	outline: 3px solid var(--focus-ring);
	outline-offset: 4px;
	border-radius: 999px;
}

input[type='range']::-webkit-slider-runnable-track {
	height: var(--rail);
	border: 2px solid var(--border);
	border-radius: 999px;
	background: linear-gradient(90deg, var(--color-2) var(--fill), var(--surface-2) var(--fill));
}

input[type='range']::-moz-range-track {
	height: var(--rail);
	border: 2px solid var(--border);
	border-radius: 999px;
	background: linear-gradient(90deg, var(--color-2) var(--fill), var(--surface-2) var(--fill));
}

input[type='range']::-webkit-slider-thumb {
	width: var(--thumb);
	height: var(--thumb);
	margin-top: calc((var(--rail) - 4px - var(--thumb)) / 2);
	border: 4px solid var(--surface);
	border-radius: 50%;
	background: var(--color-3);
	box-shadow: 0 0.25rem 0 color-mix(in srgb, var(--color-3) 55%, black);
	appearance: none;
	transition: transform 0.12s;
}

input[type='range']::-moz-range-thumb {
	width: var(--thumb);
	height: var(--thumb);
	border: 4px solid var(--surface);
	border-radius: 50%;
	background: var(--color-3);
	box-shadow: 0 0.25rem 0 color-mix(in srgb, var(--color-3) 55%, black);
}

input[type='range']:active::-webkit-slider-thumb {
	transform: scale(1.12);
}

.ends {
	display: flex;
	justify-content: space-between;
	padding-inline: 3.6rem;
	color: var(--text-muted);
	font-weight: 600;
}
</style>
