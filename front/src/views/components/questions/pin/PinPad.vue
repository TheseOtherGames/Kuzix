<script setup lang="ts">
// Player phone: tap the picture to drop the pin, drag it (or tap elsewhere, or use the arrow keys) to move it, then validate. Also the aloud judge on the board and remote.
import { ref } from 'vue';
import PinImage from '@/views/components/questions/pin/PinImage.vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import type { PinPoint } from '@/interfaces/Quiz/QuizInterface';
import { t } from '@/i18n';

defineProps<{ question: { image: string | null } }>();
const emit = defineEmits<{ answer: [value: PinPoint] }>();

const marker = ref<PinPoint | null>(null);
</script>

<template>
	<form class="pad" @submit.prevent="marker && emit('answer', marker)">
		<PinImage v-if="question.image" class="picture" :image="question.image" :marker="marker" picking movable @pick="marker = $event" @move="marker = $event" />
		<BaseButton type="submit" size="lg" variant="success" block :disabled="!marker"><AppIcon name="check" /> {{ t('pin.validate') }}</BaseButton>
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

.picture {
	--pin-height: 58dvh;
}
</style>
