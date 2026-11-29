<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import ConfirmModal from '@/views/components/utils/modal/ConfirmModal.vue';
import GameBar from '@/views/components/game/GameBar.vue';
import FinalRanking from '@/views/components/host/FinalRanking.vue';
import RemoteModal from '@/views/components/host/RemoteModal.vue';
import FixModal from '@/views/components/spoken/FixModal.vue';
import ProjectorStatus from '@/views/components/spoken/ProjectorStatus.vue';
import SpokenLobby from '@/views/components/spoken/SpokenLobby.vue';
import SpokenLog from '@/views/components/spoken/SpokenLog.vue';
import SpokenRemote from '@/views/components/spoken/SpokenRemote.vue';
import SpokenScoreboard from '@/views/components/spoken/SpokenScoreboard.vue';
import TurnHistory from '@/views/components/spoken/TurnHistory.vue';
import TurnPanel from '@/views/components/spoken/TurnPanel.vue';
import UpcomingList from '@/views/components/spoken/UpcomingList.vue';
import type { ClientMessage } from '@/interfaces/Game/GameInterface';
import type { SpokenHistoryEntry, SpokenHostState } from '@/interfaces/Game/SpokenInterface';
import { t } from '@/i18n';
import { auth } from '@/utils/Auth';
import { GameSocket } from '@/utils/GameSocket';
import { playerEntries } from '@/utils/Spoken';
import { toast } from '@/utils/Toast';

// The host console of an out-loud game: only the host sees it (answers, what comes next, corrections).
// The room watches the projector page (SpokenDisplayView), which the server feeds a filtered view.
const route = useRoute();
const router = useRouter();
const state = ref<SpokenHostState | null>(null);
const stopOpen = ref(false);
const finishOpen = ref(false);
const remoteOpen = ref(false);
const fixTarget = ref<{ entry: SpokenHistoryEntry; rebound: boolean } | null>(null);

const socket = new GameSocket(
	() => ({ type: 'spoken-host', quizUid: String(route.params.id), token: auth.token ?? '' }),
	(message) => {
		if (message.type === 'spoken-host-state') {
			state.value = message.state;
		} else if (message.type === 'error') {
			toast.error(message.message);
			if (!state.value) {
				socket.close();
				router.replace('/dashboard');
			}
		} else if (message.type === 'closed') {
			toast.info(t('spoken.closed'));
			socket.close();
			router.replace('/dashboard');
		}
	},
);

const send = (message: ClientMessage): void => socket.send(message);

const inGame = computed(() => state.value && state.value.phase !== 'lobby' && state.value.phase !== 'finished');
// The turn being played can't be fixed until it is revealed.
const lockedTurn = computed(() => (state.value?.phase === 'revealed' || state.value?.phase === 'finished' ? null : state.value?.current?.turn ?? null));

const askFix = (entry: SpokenHistoryEntry, rebound: boolean): void => {
	fixTarget.value = { entry, rebound };
};

const fix = (verdict: { answer?: number | null; correct?: boolean }): void => {
	send({
		type: 'fix', turn: fixTarget.value!.entry.turn, rebound: fixTarget.value!.rebound, ...verdict,
	});
	fixTarget.value = null;
};

const finish = (): void => {
	finishOpen.value = false;
	send({ type: 'finish' });
};

// The server answers with `closed`, which sends us back to the dashboard.
const stop = (): void => {
	stopOpen.value = false;
	send({ type: 'stop' });
};

// Space: start the timer / next turn. J / F: right / wrong. 1–6: the option said, 0: no answer.
const onKeydown = (event: KeyboardEvent): void => {
	const current = state.value;
	const target = event.target as HTMLElement | null;
	if (!current?.current || event.ctrlKey || event.metaKey || event.altKey || stopOpen.value || finishOpen.value || fixTarget.value) {
		return;
	}
	if (target?.closest('input, textarea, select, [contenteditable]')) {
		return;
	}
	const judging = current.phase === 'answering' || current.phase === 'timeup';
	if (event.key === ' ') {
		event.preventDefault();
		if (current.phase === 'reading') {
			send({ type: 'start-timer' });
		} else if (current.phase === 'revealed') {
			send({ type: 'next' });
		}

		return;
	}
	if (!judging) {
		return;
	}
	const key = event.key.toLowerCase();
	if (current.settings.judging === 'verdict' && (key === 'j' || key === 'f')) {
		send({ type: 'judge', correct: key === 'j' });
	}
	if (current.settings.judging === 'choice' && /^[0-6]$/.test(key)) {
		const answer = Number(key) - 1;
		if (answer < current.current.question.answersCount) {
			send({ type: 'judge', answer: answer < 0 ? null : answer });
		}
	}
};

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => {
	window.removeEventListener('keydown', onKeydown);
	socket.close();
});
</script>

<template>
	<div class="console">
		<GameBar :title="state?.title ?? ''" back-to="/dashboard" :back-label="t('spoken.back')" back-icon="back">
			<span v-if="inGame && state?.current" class="chip accent">{{ t('spoken.turnOf', { n: state.current.turn + 1, total: state.turnsCount }) }}</span>
			<ProjectorStatus v-if="state && state.phase !== 'lobby'" class="projectors" :count="state.displays" />
			<button
				v-if="state?.isConsole && state.phase !== 'finished'"
				type="button"
				class="round"
				:class="{ active: state.remotesCount > 0 }"
				:data-tip="t('remote.title')"
				:aria-label="t('remote.title')"
				@click="remoteOpen = true"
			>
				<AppIcon name="phone" />
			</button>
			<button v-if="state && state.phase !== 'finished'" type="button" class="round stop" :data-tip="t('host.stop')" :aria-label="t('host.stop')" @click="stopOpen = true"><AppIcon name="stop" /></button>
		</GameBar>

		<p v-if="!state" class="center muted">{{ t('common.connecting') }}</p>

		<SpokenRemote v-else-if="!state.isConsole" :state="state" @command="send" @finish="finishOpen = true" />

		<SpokenLobby v-else-if="state.phase === 'lobby'" :state="state" @command="send" />

		<div v-else class="game">
			<div class="main-col">
				<TurnPanel v-if="inGame && state.current && state.secret" :state="state" :current="state.current" :secret="state.secret" @command="send" @finish="finishOpen = true" />
				<FinalRanking v-else-if="state.phase === 'finished'" :players="playerEntries(state.players)" />
				<p v-if="inGame" class="shortcuts muted">{{ t(state.settings.judging === 'verdict' ? 'spoken.shortcuts.verdict' : 'spoken.shortcuts.choice') }}</p>
			</div>
			<aside class="side-col">
				<SpokenScoreboard :players="state.players" :active-id="inGame ? state.current?.clock?.playerId ?? state.current?.playerId : null" />
				<UpcomingList v-if="inGame" :upcoming="state.upcoming" :players="state.players" />
				<TurnHistory :history="state.history" :players="state.players" :judging="state.settings.judging" :locked-turn="lockedTurn" @fix="askFix" />
				<SpokenLog :log="state.log" />
			</aside>
		</div>

		<RemoteModal :open="remoteOpen" :remotes-count="state?.remotesCount ?? 0" :hint="t('spoken.remote.hint')" @close="remoteOpen = false" />
		<FixModal v-if="state" :target="fixTarget" :players="state.players" :judging="state.settings.judging" @close="fixTarget = null" @fix="fix" />

		<ConfirmModal :open="finishOpen" :title="t('spoken.finishTitle')" :confirm-label="t('spoken.finishConfirm')" icon="flag" @close="finishOpen = false" @confirm="finish">
			<p>{{ t('spoken.finishText') }}</p>
		</ConfirmModal>

		<ConfirmModal :open="stopOpen" :title="t('host.stopTitle')" :confirm-label="t('host.stopConfirm')" icon="stop" @close="stopOpen = false" @confirm="stop">
			<p>{{ t('host.stopText') }}</p>
		</ConfirmModal>
	</div>
</template>

<style scoped>
/* A working screen for the host's own laptop, not for projection: it scrolls if it needs to. */
.console {
	display: flex;
	flex-direction: column;
	min-height: 100dvh;
}

.center {
	margin: auto;
}

.game {
	display: grid;
	flex: 1;
	grid-template-columns: minmax(0, 1fr) minmax(16rem, 22rem);
	gap: clamp(0.75rem, 2vw, 1.5rem);
	align-items: start;
	padding: clamp(0.75rem, 2.5vw, 2rem);
}

.main-col {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
	min-width: 0;
}

.side-col {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
}

.shortcuts {
	margin: 0;
	font-size: 0.85rem;
	text-align: center;
}

.projectors {
	margin: 0 0.5rem;
}

.round.active {
	background: var(--accent);
	color: var(--on-accent);
}

.round.stop:hover {
	background: var(--btn-danger);
	color: var(--on-color);
}

@media (max-width: 960px) {
	.game {
		grid-template-columns: 1fr;
	}
}
</style>
