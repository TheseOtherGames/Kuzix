<script setup lang="ts">
// Editor: the scale (start, end, step) and the right answer, an exact value or a range, with a live preview.
import { computed, ref } from 'vue';
import SliderTrack from '@/views/components/questions/slider/SliderTrack.vue';
import InfoTip from '@/views/components/utils/tooltip/InfoTip.vue';
import Notice from '@/views/components/utils/text/Notice.vue';
import type { QuestionDraft, SliderSettings } from '@/interfaces/Quiz/QuizInterface';
import type { MessageKey } from '@/locales/en';
import { DEFAULT_SLIDER, sliderProblem, snap } from '@/utils/Slider';
import { t } from '@/i18n';

const question = defineModel<QuestionDraft>({ required: true });

// A slider question always has its settings; this only guards a draft edited by hand.
if (!question.value.slider) {
	question.value.slider = { ...DEFAULT_SLIDER };
}
const settings = computed(() => question.value.slider as SliderSettings);
const exact = ref(settings.value.correctMin === settings.value.correctMax);

const exactValue = computed({
	get: () => settings.value.correctMin,
	set: (value: number) => {
		settings.value.correctMin = value;
		settings.value.correctMax = value;
	},
});

const setExact = (value: boolean): void => {
	exact.value = value;
	if (value) {
		settings.value.correctMax = settings.value.correctMin;
	} else if (settings.value.correctMax === settings.value.correctMin && !sliderProblem(settings.value)) {
		// Opens a small range around the value so the switch shows at once.
		const width = Math.max(settings.value.step, (settings.value.max - settings.value.min) / 10);
		settings.value.correctMax = snap(settings.value.correctMin + width, settings.value);
	}
};

const problem = computed(() => sliderProblem(settings.value));

// The preview doubles as a slider: drag the exact value, or the nearest bound of the range.
const dragging = ref<'correctMin' | 'correctMax' | null>(null);

const valueAt = (event: PointerEvent): number => {
	const bar = (event.currentTarget as HTMLElement).querySelector('.bar')!.getBoundingClientRect();
	const { min, max } = settings.value;

	return snap(min + ((event.clientX - bar.left) / bar.width) * (max - min), settings.value);
};

const drag = (event: PointerEvent): void => {
	if (!dragging.value) {
		return;
	}
	const value = valueAt(event);
	if (exact.value) {
		exactValue.value = value;
	} else if (dragging.value === 'correctMin') {
		settings.value.correctMin = Math.min(value, settings.value.correctMax);
	} else {
		settings.value.correctMax = Math.max(value, settings.value.correctMin);
	}
};

const grab = (event: PointerEvent): void => {
	(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
	const value = valueAt(event);
	dragging.value = value < (settings.value.correctMin + settings.value.correctMax) / 2 ? 'correctMin' : 'correctMax';
	drag(event);
};
</script>

<template>
	<fieldset class="slider">
		<legend>{{ t('slider.scale') }}<InfoTip :text="t('slider.scaleInfo')" /></legend>
		<div class="grid">
			<label>
				{{ t('slider.start') }}
				<input v-model.number="settings.min" type="number" step="any" required />
			</label>
			<label>
				{{ t('slider.end') }}
				<input v-model.number="settings.max" type="number" step="any" required />
			</label>
			<label>
				{{ t('slider.step') }}<InfoTip :text="t('slider.stepInfo')" />
				<input v-model.number="settings.step" type="number" step="any" min="0" required />
			</label>
		</div>

		<template v-if="question.graded !== false">
		<div class="answer-head">
			<span class="legend">{{ t('slider.answer') }}<InfoTip :text="t('slider.answerInfo')" /></span>
			<div class="toggle" role="group" :aria-label="t('slider.answer')">
				<button type="button" :aria-pressed="exact" @click="setExact(true)">{{ t('slider.exact') }}</button>
				<button type="button" :aria-pressed="!exact" @click="setExact(false)">{{ t('slider.range') }}</button>
			</div>
		</div>
		<div class="grid">
			<label v-if="exact">
				{{ t('slider.value') }}
				<input v-model.number="exactValue" type="number" step="any" required />
			</label>
			<template v-else>
				<label>
					{{ t('slider.from') }}
					<input v-model.number="settings.correctMin" type="number" step="any" required />
				</label>
				<label>
					{{ t('slider.to') }}
					<input v-model.number="settings.correctMax" type="number" step="any" required />
				</label>
			</template>
		</div>
		</template>

		<Notice v-if="problem && (question.graded !== false || problem !== 'answer')">{{ t(`slider.problem.${problem}` as MessageKey) }}</Notice>
		<div v-else-if="question.graded !== false" class="preview">
			<span class="muted">{{ t('slider.preview') }}</span>
			<div class="drag" @pointerdown="grab" @pointermove="drag" @pointerup="dragging = null" @pointercancel="dragging = null">
				<SliderTrack :range="settings" :correct="settings" />
			</div>
		</div>
	</fieldset>
</template>

<style scoped>
.slider {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
	margin: 1rem 0 0;
	padding: 0;
	border: none;
}

legend,
.legend {
	margin-bottom: 0.25rem;
	font-weight: 500;
}

.grid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr));
	gap: 0.75rem;
}

.answer-head {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
	margin-top: 0.25rem;
}

.toggle {
	display: inline-flex;
	padding: 0.2rem;
	border-radius: 999px;
	background: var(--surface-2);
	box-shadow: inset 0 0 0 2px var(--border);
}

.toggle button {
	padding: 0.35rem 0.9rem;
	border: none;
	border-radius: 999px;
	background: none;
	color: var(--text-muted);
	font: inherit;
	font-weight: 600;
	cursor: pointer;
	transition: background 0.15s, color 0.15s;
}

.toggle button:hover:not([aria-pressed='true']) {
	color: var(--text);
}

.toggle button[aria-pressed='true'] {
	background: var(--accent);
	color: var(--on-accent);
}

.preview {
	display: grid;
	gap: 0.4rem;
	padding: 0.75rem 1rem 0.5rem;
	border: 2px dashed var(--border);
	border-radius: var(--radius-sm);
}

.drag {
	cursor: ew-resize;
	touch-action: none;
	user-select: none;
}
</style>
