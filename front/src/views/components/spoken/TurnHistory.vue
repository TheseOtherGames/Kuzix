<script setup lang="ts">
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import SidePanel from '@/views/components/spoken/SidePanel.vue';
import PlayerBadge from '@/views/components/spoken/PlayerBadge.vue';
import type { AttemptVerdict, SpokenHistoryEntry, SpokenJudging, SpokenPlayerPublic } from '@/interfaces/Game/SpokenInterface';
import { t } from '@/i18n';
import { playerOf } from '@/utils/Spoken';

const props = defineProps<{
	history: SpokenHistoryEntry[];
	players: SpokenPlayerPublic[];
	judging: SpokenJudging;
	// The turn being played can only be fixed once it is over.
	lockedTurn: number | null;
}>();

const emit = defineEmits<{ fix: [entry: SpokenHistoryEntry, rebound: boolean] }>();

const said = (entry: SpokenHistoryEntry, verdict: AttemptVerdict): string => {
	if (verdict.answer !== null) {
		return entry.answers[verdict.answer];
	}

	if (verdict.correct) {
		return t('spoken.right');
	}

	return props.judging === 'verdict' ? t('spoken.wrong') : t('spoken.noAnswer');
};
</script>

<template>
	<SidePanel icon="check" :title="t('spoken.history')">
		<p v-if="!history.length" class="muted empty">{{ t('spoken.historyEmpty') }}</p>
		<ol v-else class="list">
			<li v-for="entry in history" :key="entry.turn">
				<p class="text">{{ entry.turn + 1 }}. {{ entry.text }}</p>
				<template v-for="(verdict, attempt) in [entry.main, entry.rebound]" :key="attempt">
					<div v-if="verdict" class="attempt" :class="verdict.correct ? 'good' : 'bad'">
						<AppIcon :name="verdict.correct ? 'check' : 'cross'" />
						<AppIcon v-if="attempt === 1" class="rebound" name="refresh" />
						<PlayerBadge :player="playerOf(players, verdict.playerId)" />
						<span class="said muted">{{ said(entry, verdict) }}</span>
						<button
							v-if="entry.turn !== lockedTurn"
							type="button"
							class="fix"
							:data-tip="t('spoken.fix')"
							:aria-label="t('spoken.fixLabel', { player: playerOf(players, verdict.playerId)?.name ?? '' })"
							@click="emit('fix', entry, attempt === 1)"
						>
							⇄
						</button>
					</div>
				</template>
			</li>
		</ol>
	</SidePanel>
</template>

<style scoped>
.empty {
	margin: 0;
	font-size: 0.9rem;
}

.list {
	display: flex;
	flex-direction: column;
	gap: 0.6rem;
	max-height: 22rem;
	margin: 0;
	padding: 0;
	overflow-y: auto;
	list-style: none;
}

li {
	display: flex;
	flex-direction: column;
	gap: 0.25rem;
	font-size: 0.9rem;
}

.text {
	margin: 0;
	font-weight: 600;
}

.attempt {
	display: flex;
	align-items: center;
	gap: 0.4rem;
}

.good > .app-icon:first-child {
	color: var(--success);
}

.bad > .app-icon:first-child {
	color: var(--danger);
}

.rebound {
	color: var(--accent-text);
}

.said {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.fix {
	display: grid;
	place-items: center;
	width: 1.8rem;
	height: 1.8rem;
	margin-left: auto;
	flex-shrink: 0;
	border: none;
	border-radius: 50%;
	background: var(--surface-2);
	cursor: pointer;
}

.fix:hover {
	background: var(--accent);
	color: var(--on-accent);
}
</style>
