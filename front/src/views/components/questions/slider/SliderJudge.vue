<script setup lang="ts">
// Aloud: the host sets the value the player said, then validates it.
import { ref } from 'vue';
import SliderInput from '@/views/components/questions/slider/SliderInput.vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import { snap, type SliderRange } from '@/utils/Slider';
import { t } from '@/i18n';

const props = defineProps<{ range: SliderRange; size?: 'md' | 'lg' }>();
const emit = defineEmits<{ judge: [value: number] }>();

const value = ref(snap((props.range.min + props.range.max) / 2, props.range));
</script>

<template>
	<form class="judge" @submit.prevent="emit('judge', value)">
		<p class="muted">{{ t('slider.judgeHint') }}</p>
		<div class="controls" :class="size ?? 'md'">
			<SliderInput v-model="value" :range="range" :size="size" />
			<BaseButton type="submit" size="lg" variant="success" block><AppIcon name="check" /> {{ t('slider.validate') }}</BaseButton>
		</div>
	</form>
</template>

<style scoped>
.judge {
	display: flex;
	flex-direction: column;
	align-items: stretch;
	gap: 0.75rem;
	width: 100%;
}

.controls {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
}

.controls.lg {
	flex-direction: row;
	align-items: center;
	gap: 1.5rem;
}

.controls.lg > :last-child {
	flex-shrink: 0;
	width: auto;
}

@media (max-width: 860px) {
	.controls.lg {
		flex-direction: column;
		align-items: stretch;
	}
}

.judge p {
	margin: 0;
	text-align: center;
}
</style>
