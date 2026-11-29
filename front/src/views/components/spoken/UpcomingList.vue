<script setup lang="ts">
import SidePanel from '@/views/components/spoken/SidePanel.vue';
import PlayerBadge from '@/views/components/spoken/PlayerBadge.vue';
import type { SpokenQuestionPreview, SpokenPlayerPublic } from '@/interfaces/Game/SpokenInterface';
import { t } from '@/i18n';
import { playerOf } from '@/utils/Spoken';

// Host only: the next questions with their answers, to read ahead.
defineProps<{ upcoming: SpokenQuestionPreview[]; players: SpokenPlayerPublic[] }>();
</script>

<template>
	<SidePanel v-if="upcoming.length" icon="page" :title="t('spoken.upcoming')">
		<ol class="list">
			<li v-for="entry in upcoming" :key="entry.turn">
				<PlayerBadge :player="playerOf(players, entry.playerId)" />
				<p class="text selectable">{{ entry.text }}</p>
				<p class="answer muted">✓ {{ entry.correct.map((index) => entry.answers[index]).join(' / ') }}</p>
			</li>
		</ol>
	</SidePanel>
</template>

<style scoped>
.list {
	display: flex;
	flex-direction: column;
	gap: 0.6rem;
	margin: 0;
	padding: 0;
	list-style: none;
}

li {
	display: flex;
	flex-direction: column;
	gap: 0.2rem;
	font-size: 0.9rem;
}

p {
	margin: 0;
}

.text {
	font-weight: 600;
}
</style>
