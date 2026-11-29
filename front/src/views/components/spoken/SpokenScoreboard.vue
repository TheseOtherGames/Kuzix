<script setup lang="ts">
import { computed } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import SidePanel from '@/views/components/spoken/SidePanel.vue';
import PlayerBadge from '@/views/components/spoken/PlayerBadge.vue';
import type { SpokenPlayerPublic } from '@/interfaces/Game/SpokenInterface';
import { t } from '@/i18n';

const props = defineProps<{ players: SpokenPlayerPublic[]; activeId?: number | null }>();

const ranked = computed(() => [...props.players].sort((first, second) => first.rank - second.rank));
</script>

<template>
	<SidePanel icon="trophy" :title="t('spoken.scoreboard')">
		<ol class="board">
			<li v-for="player in ranked" :key="player.id" :class="{ active: player.id === activeId }">
				<span class="rank num">{{ player.rank }}</span>
				<PlayerBadge :player="player" />
				<span class="stats muted">
					<span :data-tip="t('spoken.ownCorrect')">{{ player.correct }}/{{ player.played }}</span>
					<span v-if="player.rebounds" :data-tip="t('spoken.reboundWins')"><AppIcon name="refresh" /> {{ player.reboundWins }}/{{ player.rebounds }}</span>
				</span>
				<strong class="score num">{{ player.score }}</strong>
			</li>
		</ol>
	</SidePanel>
</template>

<style scoped>
.board {
	display: flex;
	flex-direction: column;
	gap: 0.3rem;
	margin: 0;
	padding: 0;
	list-style: none;
}

li {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	padding: 0.3rem 0.5rem;
	border-radius: var(--radius-sm);
	background: var(--surface-2);
	transition: background 0.2s;
}

li.active {
	outline: 2px solid var(--accent-line);
}

.rank {
	width: 1.4rem;
	font-weight: 700;
	text-align: center;
}

.stats {
	display: flex;
	gap: 0.5rem;
	margin-left: auto;
	font-size: 0.8rem;
	white-space: nowrap;
}

.score {
	min-width: 3rem;
	text-align: right;
}
</style>
