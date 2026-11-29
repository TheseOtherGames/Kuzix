<script setup lang="ts">
import { computed } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import PlayerBadge from '@/views/components/spoken/PlayerBadge.vue';
import type { AttemptVerdict, SpokenPlayerPublic } from '@/interfaces/Game/SpokenInterface';
import { t } from '@/i18n';
import { playerOf } from '@/utils/Spoken';

const props = defineProps<{
	verdict: AttemptVerdict;
	players: SpokenPlayerPublic[];
	rebound?: boolean;
}>();

const player = computed(() => playerOf(props.players, props.verdict.playerId));
</script>

<template>
	<p class="verdict" :class="verdict.correct ? 'good' : 'bad'">
		<AppIcon :name="verdict.correct ? 'check' : 'cross'" />
		<span v-if="rebound" class="tag" :aria-label="t('spoken.rebound')"><AppIcon name="refresh" /></span>
		<PlayerBadge :player="player" />
		<strong class="points">{{ verdict.correct ? `+${verdict.points}` : t('spoken.wrong') }}</strong>
	</p>
</template>

<style scoped>
.verdict {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	width: 100%;
	margin: 0;
	padding: 0.45rem 0.7rem;
	border-radius: var(--radius-sm);
	background: var(--surface-2);
}

.good > .app-icon {
	color: var(--success);
}

.bad > .app-icon {
	color: var(--danger);
}

.tag {
	color: var(--accent-text);
}

.points {
	margin-left: auto;
	white-space: nowrap;
}

.good .points {
	color: var(--success);
}

.bad .points {
	color: var(--text-muted);
}
</style>
