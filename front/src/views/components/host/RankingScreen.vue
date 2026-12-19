<script setup lang="ts">
// Full-screen ranking between two questions (every `rankingEvery` questions): rows start at their
// previous place and score, then slide to the new place while the score counts up.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import Leaderboard from '@/views/components/game/Leaderboard.vue';
import type { HostState, PlayerPublic } from '@/interfaces/Game/GameInterface';
import { decorOn } from '@/utils/Decor';
import { t } from '@/i18n';

const props = defineProps<{
	players: PlayerPublic[];
	ranking: NonNullable<HostState['ranking']>;
	nextLabel: string;
}>();

const emit = defineEmits<{ next: [] }>();

const LIMIT = 10;
// Time to read the previous ranking (rows slide in for ~0.5 s first).
const DELAY_MS = 2000;
const DURATION_MS = 1500;

// 0 = scores before the last questions, 1 = now.
const progress = ref(0);
const settled = computed(() => progress.value > 0);
const before = computed(() => new Map(props.ranking.map((entry) => [entry.playerId, entry])));

const entries = computed(() => props.players
	.map((player) => {
		const previous = before.value.get(player.id);
		const from = previous?.previousScore ?? player.score;

		return {
			...player,
			score: Math.round(from + (player.score - from) * progress.value),
			rank: settled.value ? player.rank : previous?.previousRank ?? player.rank,
		};
	})
	.sort((first, second) => first.rank - second.rank));

const moves = computed(() => {
	if (!settled.value) {
		return undefined;
	}

	return Object.fromEntries(props.players.map((player) => {
		const previousRank = before.value.get(player.id)?.previousRank ?? player.rank;
		const move = player.rank < previousRank ? 'up' : player.rank > previousRank ? 'down' : 'same';

		return [player.id, move];
	})) as Record<number, 'up' | 'down' | 'same'>;
});

let frame = 0;
let timeout = 0;

onMounted(() => {
	if (!decorOn.motion || matchMedia('(prefers-reduced-motion: reduce)').matches) {
		progress.value = 1;

		return;
	}
	timeout = window.setTimeout(() => {
		const start = performance.now();
		const tick = (now: number): void => {
			const linear = Math.min(1, (now - start) / DURATION_MS);
			// Ease out: fast at first, slows down near the final score. Never exactly 0, so the order switches on the first frame.
			progress.value = Math.max(0.001, 1 - (1 - linear) ** 3);
			if (linear < 1) {
				frame = requestAnimationFrame(tick);
			}
		};
		frame = requestAnimationFrame(tick);
	}, DELAY_MS);
});

onBeforeUnmount(() => {
	clearTimeout(timeout);
	cancelAnimationFrame(frame);
});
</script>

<template>
	<section class="ranking" :class="{ settled }">
		<h1 class="ranking-title"><AppIcon name="trophy" /> {{ t('host.rankingTitle') }}</h1>
		<Leaderboard :entries="entries" :limit="LIMIT" :moves="moves" />
		<BaseButton size="lg" @click="emit('next')">{{ nextLabel }}</BaseButton>
	</section>
</template>

<style scoped>
.ranking {
	display: flex;
	flex: 1;
	flex-direction: column;
	align-items: center;
	gap: clamp(0.75rem, 2.5vh, 1.5rem);
	min-height: 0;
	padding: clamp(1rem, 3vh, 2rem) clamp(1rem, 3vw, 2rem);
	overflow-y: auto;
}

.ranking-title {
	margin: 0;
	font-size: clamp(2rem, 6vh, 4rem);
}

.ranking > :deep(ol.leaderboard) {
	width: min(100%, 48rem);
	gap: clamp(0.25rem, 1vh, 0.5rem);
	font-size: clamp(1rem, 2.6vh, 1.6rem);
}

.ranking :deep(.row) {
	padding-block: clamp(0.25rem, 1vh, 0.6rem);
}

/* Reordering moves the rows in the DOM, which replays their slide-in (from transparent): drop it once they move. */
.settled :deep(.row) {
	animation: none;
}
</style>
