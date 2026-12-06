<script setup lang="ts">
// Editor: the right area, drawn on the question picture. Each click adds a corner (a segment from the previous one,
// the shape closes back to the first), corners can be dragged, and the last one undone. Ungraded (forms): nothing to draw.
import { computed, ref } from 'vue';
import PinImage from '@/views/components/questions/pin/PinImage.vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import InfoTip from '@/views/components/utils/tooltip/InfoTip.vue';
import Notice from '@/views/components/utils/text/Notice.vue';
import type { PinPoint, QuestionDraft } from '@/interfaces/Quiz/QuizInterface';
import { MAX_PIN_POINTS, MIN_PIN_POINTS, pointOf } from '@/utils/Pin';
import { t, tp } from '@/i18n';

const question = defineModel<QuestionDraft>({ required: true });

// A pin question always has its settings; this only guards a draft edited by hand.
if (!question.value.pin) {
	question.value.pin = { area: [] };
}
const area = computed(() => question.value.pin!.area);
const dragging = ref<number | null>(null);

const add = (point: PinPoint): void => {
	if (area.value.length < MAX_PIN_POINTS) {
		area.value.push(point);
	}
};

const grab = (event: PointerEvent, pointIndex: number): void => {
	dragging.value = pointIndex;
	(event.currentTarget as Element).setPointerCapture(event.pointerId);
};

// The handle's parent is the picture box, the same size as the picture.
const move = (event: PointerEvent, pointIndex: number): void => {
	if (dragging.value === pointIndex) {
		area.value[pointIndex] = pointOf(event, (event.currentTarget as HTMLElement).parentElement!);
	}
};
</script>

<template>
	<fieldset v-if="question.graded !== false" class="pin">
		<legend>{{ t('pin.area') }}<InfoTip :text="t('pin.areaInfo')" /></legend>
		<Notice v-if="!question.image">{{ t('pin.problem.image') }}</Notice>
		<template v-else>
			<PinImage class="drawing" :image="question.image" :area="area" picking @pick="add">
				<button
					v-for="(point, pointIndex) in area"
					:key="pointIndex"
					type="button"
					class="corner"
					:class="{ first: pointIndex === 0, dragging: dragging === pointIndex }"
					:style="{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }"
					:aria-label="t('pin.corner', { n: pointIndex + 1 })"
					@pointerdown.prevent="grab($event, pointIndex)"
					@pointermove="move($event, pointIndex)"
					@pointerup="dragging = null"
					@pointercancel="dragging = null"
				></button>
			</PinImage>
			<div class="tools">
				<span class="muted">{{ area.length < MIN_PIN_POINTS ? t('pin.drawHint') : tp('pin.points', area.length) }}</span>
				<div class="buttons">
					<BaseButton size="sm" variant="ghost" :disabled="!area.length" @click="area.pop()"><AppIcon name="undo" /> {{ t('pin.undo') }}</BaseButton>
					<BaseButton size="sm" variant="ghost" :disabled="!area.length" @click="area.splice(0)"><AppIcon name="trash" /> {{ t('pin.clear') }}</BaseButton>
				</div>
			</div>
		</template>
	</fieldset>
</template>

<style scoped>
.pin {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
	margin: 1rem 0 0;
	padding: 0;
	border: none;
}

legend {
	margin-bottom: 0.25rem;
	font-weight: 500;
}

.drawing {
	--pin-height: 26rem;
}

.corner {
	position: absolute;
	width: 1.1rem;
	height: 1.1rem;
	padding: 0;
	border: 3px solid var(--success);
	border-radius: 50%;
	background: #fff;
	transform: translate(-50%, -50%);
	cursor: grab;
	touch-action: none;
}

.corner.first {
	width: 1.4rem;
	height: 1.4rem;
	background: var(--success);
}

.corner.dragging {
	cursor: grabbing;
}

.tools {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
}

.buttons {
	display: flex;
	gap: 0.5rem;
}
</style>
