<script setup lang="ts">
// Host remote: the picture (with the area and pins at reveal); aloud, the host drops the pin the player described.
import { computed } from 'vue';
import PinImage from '@/views/components/questions/pin/PinImage.vue';
import PinPad from '@/views/components/questions/pin/PinPad.vue';
import type { HostState } from '@/interfaces/Game/GameInterface';
import type { PinPoint } from '@/interfaces/Quiz/QuizInterface';
import { isInArea } from '@/utils/Pin';
import { t } from '@/i18n';

const props = defineProps<{
	state: HostState;
	question: NonNullable<HostState['question']>;
	judging: boolean;
}>();

const emit = defineEmits<{ judge: [value: PinPoint | null] }>();

const reveal = computed(() => (props.state.phase === 'reveal' ? props.state.reveal?.pin ?? null : null));
const right = computed(() => reveal.value?.pins.filter((pin) => isInArea(pin, reveal.value!.area)).length ?? 0);
</script>

<template>
	<div class="pin">
		<template v-if="judging">
			<p class="muted">{{ t('pin.judgeHint') }}</p>
			<PinPad :question="question" @answer="emit('judge', $event)" />
		</template>
		<template v-else-if="question.image">
			<PinImage :image="question.image" :area="reveal?.area" :pins="reveal?.pins ?? []" />
			<p v-if="reveal" class="muted">{{ t('pin.rightCount', { n: right, total: reveal.pins.length }) }}</p>
		</template>
	</div>
</template>

<style scoped>
.pin {
	--pin-height: 40vh;
	display: grid;
	gap: 0.5rem;
	width: 100%;
}

.pin p {
	margin: 0;
	text-align: center;
}
</style>
