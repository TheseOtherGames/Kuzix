<script setup lang="ts">
// Read-only scale: the range, the correct band, every guess as a dot (stacked like a dot plot) and one highlighted value.
// Shared by the host board, the remote, the results and the previews.
import { computed } from 'vue';
import type { SliderSettings } from '@/interfaces/Quiz/QuizInterface';
import { formatAnswer, formatValue, isInRange, percentOf, type SliderRange } from '@/utils/Slider';
import { t } from '@/i18n';

const props = defineProps<{
	range: SliderRange;
	correct?: Pick<SliderSettings, 'correctMin' | 'correctMax'> | null;
	guesses?: number[];
	marker?: number | null;
	size?: 'md' | 'lg';
}>();

// Guesses within the same 2% slice stack upwards instead of hiding each other.
const BUCKET_PERCENT = 2;

const dots = computed(() => {
	const heights = new Map<number, number>();

	return (props.guesses ?? []).map((guess) => {
		const left = percentOf(guess, props.range);
		const bucket = Math.round(left / BUCKET_PERCENT);
		const level = heights.get(bucket) ?? 0;
		heights.set(bucket, level + 1);

		return { left, level, right: props.correct ? isInRange(guess, props.correct) : null };
	});
});
const stackHeight = computed(() => Math.max(0, ...dots.value.map((dot) => dot.level + 1)));

const band = computed(() => {
	if (!props.correct) {
		return null;
	}
	const left = percentOf(props.correct.correctMin, props.range);

	return { left, width: percentOf(props.correct.correctMax, props.range) - left, exact: props.correct.correctMin === props.correct.correctMax };
});

const label = computed(() => {
	const parts = [t('slider.trackLabel', { min: formatValue(props.range.min, props.range.step), max: formatValue(props.range.max, props.range.step) })];
	if (props.correct) {
		parts.push(t('slider.answerIs', { answer: formatAnswer({ ...props.correct, step: props.range.step }) }));
	}
	if (props.guesses?.length) {
		parts.push(t('slider.guessesCount', { n: props.guesses.length }));
	}

	return parts.join('. ');
});
</script>

<template>
	<figure class="slider-track" :class="size ?? 'md'" role="img" :aria-label="label" :style="{ '--stack': stackHeight }">
		<div class="plot">
			<span
				v-for="(dot, dotIndex) in dots"
				:key="dotIndex"
				class="dot"
				:class="{ right: dot.right === true, wrong: dot.right === false }"
				:style="{ left: `${dot.left}%`, '--level': dot.level, '--delay': `${dotIndex * 30}ms` }"
			></span>
		</div>
		<div class="bar">
			<span v-if="band" class="band" :class="{ exact: band.exact }" :style="{ left: `${band.left}%`, width: `${band.width}%` }">
				<span class="band-label">{{ formatAnswer({ ...correct!, step: range.step }) }}</span>
			</span>
			<span v-if="marker !== null && marker !== undefined" class="marker" :style="{ left: `${percentOf(marker, range)}%` }">
				<span class="marker-label">{{ formatValue(marker, range.step) }}</span>
			</span>
		</div>
		<div class="ends">
			<span>{{ formatValue(range.min, range.step) }}</span>
			<span>{{ formatValue(range.max, range.step) }}</span>
		</div>
	</figure>
</template>

<style scoped>
.slider-track {
	--dot: 0.75rem;
	--bar: 1.1rem;
	width: 100%;
	margin: 0;
	padding-inline: calc(var(--dot) / 2);
}

.lg {
	--dot: clamp(0.9rem, 1.6vw, 1.4rem);
	--bar: clamp(1.4rem, 3vh, 2.2rem);
	font-size: clamp(1rem, 2vw, 1.6rem);
}

.plot {
	position: relative;
	height: calc(var(--stack) * var(--dot) * 0.85 + 0.3rem);
	max-height: 8rem;
}

.dot {
	position: absolute;
	bottom: calc(var(--level) * var(--dot) * 0.85 + 0.15rem);
	width: var(--dot);
	height: var(--dot);
	border: 2px solid var(--surface);
	border-radius: 50%;
	background: var(--text-muted);
	transform: translateX(-50%);
	animation: drop 0.35s var(--delay) ease-out backwards;
}

.dot.right {
	background: var(--success);
}

.dot.wrong {
	background: var(--danger);
}

.bar {
	position: relative;
	height: var(--bar);
	border: 2px solid var(--border);
	border-radius: 999px;
	background:
		repeating-linear-gradient(90deg, transparent 0 calc(10% - 2px), color-mix(in srgb, var(--text-muted) 35%, transparent) calc(10% - 2px) 10%),
		var(--surface-2);
	box-shadow: inset 0 0.15rem 0 color-mix(in srgb, black 15%, transparent);
}

.band {
	position: absolute;
	top: -0.25rem;
	bottom: -0.25rem;
	min-width: 0.6rem;
	border-radius: 999px;
	background: var(--btn-success);
	box-shadow: 0 0 0 3px color-mix(in srgb, var(--btn-success) 35%, transparent);
	animation: grow 0.4s ease-out;
}

.band.exact {
	transform: translateX(-50%);
}

.band-label,
.marker-label {
	position: absolute;
	bottom: calc(100% + 0.35rem);
	left: 50%;
	padding: 0.1em 0.55em;
	border-radius: 999px;
	font-weight: 700;
	white-space: nowrap;
	transform: translateX(-50%);
}

.band-label {
	top: calc(100% + 0.35rem);
	bottom: auto;
	background: var(--btn-success);
	color: var(--on-color);
}

.marker {
	position: absolute;
	top: 50%;
	width: calc(var(--bar) * 1.5);
	height: calc(var(--bar) * 1.5);
	border: 3px solid var(--surface);
	border-radius: 50%;
	background: var(--color-3);
	box-shadow: 0 0.2rem 0 color-mix(in srgb, var(--color-3) 55%, black);
	transform: translate(-50%, -50%);
	animation: pop 0.3s;
}

.marker-label {
	background: var(--color-3);
	color: #1e2230;
}

.ends {
	display: flex;
	justify-content: space-between;
	margin-top: 0.3rem;
	color: var(--text-muted);
	font-weight: 600;
}

/* The band label sits under the bar: keep room so it never covers the end labels' line on its own. */
.slider-track:has(.band) .ends {
	margin-top: 2.1em;
}

@keyframes drop {
	from {
		opacity: 0;
		transform: translate(-50%, -0.8rem);
	}
}

@keyframes grow {
	from {
		opacity: 0;
		clip-path: inset(0 50%);
	}
}

@keyframes pop {
	50% {
		transform: translate(-50%, -50%) scale(1.2);
	}
}
</style>
