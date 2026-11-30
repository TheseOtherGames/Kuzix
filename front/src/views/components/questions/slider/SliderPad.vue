<script setup lang="ts">
// Player phone: slide to a value, then validate (a slider moves too easily to send on every change).
import { ref } from 'vue';
import SliderInput from '@/views/components/questions/slider/SliderInput.vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import type { PlayerState } from '@/interfaces/Game/GameInterface';
import { snap } from '@/utils/Slider';
import { t } from '@/i18n';

const props = defineProps<{ question: NonNullable<PlayerState['question']> }>();
const emit = defineEmits<{ answer: [value: number] }>();

const range = props.question.slider!;
const value = ref(snap((range.min + range.max) / 2, range));
</script>

<template>
	<form class="pad" @submit.prevent="emit('answer', value)">
		<SliderInput v-model="value" :range="range" />
		<BaseButton type="submit" size="lg" variant="success" block><AppIcon name="check" /> {{ t('slider.validate') }}</BaseButton>
	</form>
</template>

<style scoped>
.pad {
	display: flex;
	flex-direction: column;
	justify-content: center;
	gap: 2rem;
	width: min(100%, 36rem);
	margin: 0 auto;
}
</style>
