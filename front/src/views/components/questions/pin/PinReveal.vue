<script setup lang="ts">
// Host board, centre at reveal: the picture with the right area and every pin, and how many landed inside.
import { computed } from 'vue';
import PinImage from '@/views/components/questions/pin/PinImage.vue';
import type { HostState } from '@/interfaces/Game/GameInterface';
import { isInArea } from '@/utils/Pin';
import { t } from '@/i18n';

const props = defineProps<{
	state: HostState;
	question: NonNullable<HostState['question']>;
}>();

const reveal = computed(() => props.state.reveal?.pin ?? null);
const right = computed(() => reveal.value?.pins.filter((pin) => isInArea(pin, reveal.value!.area)).length ?? 0);
</script>

<template>
	<div v-if="reveal && question.image" class="summary">
		<div class="box">
			<PinImage fill :image="question.image" :area="reveal.area" :pins="reveal.pins" />
		</div>
		<p>{{ t('pin.rightCount', { n: right, total: reveal.pins.length }) }}</p>
	</div>
</template>

<style scoped>
.summary {
	display: grid;
	grid-template-rows: minmax(0, 1fr) auto;
	gap: 0.5rem;
	width: 100%;
	height: 100%;
	min-height: 0;
}

.box {
	display: grid;
	place-items: center;
	min-height: 0;
	container-type: size;
}

.summary p {
	margin: 0;
	font-size: clamp(1rem, 2vw, 1.6rem);
	font-weight: 600;
	text-align: center;
}
</style>
