<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import CountdownNumber from '@/views/components/game/CountdownNumber.vue';
import PlayerBadge from '@/views/components/spoken/PlayerBadge.vue';
import type { SpokenPlayerPublic } from '@/interfaces/Game/SpokenInterface';
import { t } from '@/i18n';

// Suspense only: the server already drew the player and keeps it secret until the countdown ends.
// These spinning names are made up in the browser and have nothing to do with the real draw.
const props = defineProps<{ candidates: SpokenPlayerPublic[]; remainingMs: number }>();

const SPIN_MS = 110;
const shown = ref<SpokenPlayerPublic | undefined>(props.candidates[0]);
let timer: ReturnType<typeof setInterval> | null = null;

onMounted(() => {
	timer = setInterval(() => {
		shown.value = props.candidates[Math.floor(Math.random() * props.candidates.length)];
	}, SPIN_MS);
});

onBeforeUnmount(() => {
	if (timer) {
		clearInterval(timer);
	}
});
</script>

<template>
	<section class="draw">
		<p class="label">{{ t('spoken.drawing') }}</p>
		<div class="spinner" aria-hidden="true">
			<PlayerBadge :key="shown?.id" :player="shown" size="lg" />
		</div>
		<CountdownNumber :remaining-ms="remainingMs" :running="true" />
	</section>
</template>

<style scoped>
.draw {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: clamp(0.75rem, 3vh, 2rem);
}

.label {
	margin: 0;
	color: var(--accent-text);
	font-size: clamp(1.2rem, 3vw, 2.2rem);
	font-weight: 700;
}

.spinner {
	display: grid;
	place-items: center;
	min-height: 5em;
	padding: 0.5em 1.5em;
	border-radius: calc(var(--radius) * 1.5);
	background: var(--surface-2);
	filter: blur(0.5px);
}
</style>
