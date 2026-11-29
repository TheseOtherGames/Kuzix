<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { useRoute } from 'vue-router';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import TopBar from '@/views/components/layout/TopBar.vue';
import Leaderboard from '@/views/components/game/Leaderboard.vue';
import MessageScreen from '@/views/components/game/MessageScreen.vue';
import TimerRing from '@/views/components/game/TimerRing.vue';
import DifficultyBadge from '@/views/components/game/DifficultyBadge.vue';
import Podium from '@/views/components/host/Podium.vue';
import ReboundDraw from '@/views/components/spoken/ReboundDraw.vue';
import AnswerCard from '@/views/components/spoken/AnswerCard.vue';
import SpokenAnswers from '@/views/components/spoken/SpokenAnswers.vue';
import PlayerBadge from '@/views/components/spoken/PlayerBadge.vue';
import type { SpokenDisplayState } from '@/interfaces/Game/SpokenInterface';
import { t, tp, translateServerError } from '@/i18n';
import { GameSocket } from '@/utils/GameSocket';
import { playerEntries, playerOf, tileStates } from '@/utils/Spoken';

// The projector: what the whole room sees. It only ever sends its greeting; the server builds
// its view without the answer (until revealed), the question (until the clock starts) or the drawn player.
const route = useRoute();
const state = ref<SpokenDisplayState | null>(null);
const ended = ref<'closed' | 'invalid' | null>(null);
const invalidText = ref('');

const socket = new GameSocket(
	() => ({ type: 'spoken-display', token: String(route.params.token) }),
	(message) => {
		if (message.type === 'spoken-display-state') {
			state.value = message.state;
		} else if (message.type === 'error' && !state.value) {
			// A dead link: stop reconnecting and say so on the big screen.
			ended.value = 'invalid';
			invalidText.value = translateServerError(message.message);
			socket.close();
		} else if (message.type === 'closed') {
			ended.value = 'closed';
			socket.close();
		}
	},
);

onBeforeUnmount(() => socket.close());

const current = computed(() => state.value?.current ?? null);
const phase = computed(() => state.value?.phase);
const players = computed(() => state.value?.players ?? []);
const ranking = computed(() => playerEntries(players.value));
const answering = computed(() => playerOf(players.value, current.value?.clock?.playerId ?? current.value?.playerId));
const candidates = computed(() => players.value.filter((player) => player.id !== current.value?.playerId));
const states = computed(() => (current.value?.question.answers ? tileStates(current.value.question.answers.length, current.value, current.value.correct) : []));

// What the room is told once the turn is over.
const outcome = computed(() => {
	const turn = current.value;
	if (!turn?.main || phase.value !== 'revealed') {
		return null;
	}
	if (turn.main.correct) {
		return { good: true, text: t('spoken.display.correct'), verdict: turn.main };
	}
	if (turn.rebound) {
		return { good: turn.rebound.correct, text: turn.rebound.correct ? t('spoken.display.reboundWin') : t('spoken.display.reboundMiss'), verdict: turn.rebound };
	}

	return { good: false, text: turn.main.answer === null && state.value?.settings.judging === 'choice' ? t('spoken.display.noAnswer') : t('spoken.display.wrong'), verdict: turn.main };
});
</script>

<template>
	<div class="display">
		<TopBar>
			<strong class="title">{{ state?.title ?? '' }}</strong>
			<span v-if="current && phase !== 'finished'" class="chip">{{ t('spoken.round', { n: current.round, total: state!.plannedRounds }) }}</span>
		</TopBar>

		<MessageScreen v-if="ended === 'invalid'" icon="lock" :title="invalidText" projected />
		<MessageScreen v-else-if="ended === 'closed'" icon="party" :title="t('spoken.display.closed')" projected />
		<p v-else-if="!state" class="center muted">{{ t('common.connecting') }}</p>

		<section v-else-if="phase === 'lobby'" class="screen lobby">
			<h1 class="big">{{ t('spoken.display.waiting') }}</h1>
			<p class="muted">{{ tp('spoken.display.players', players.length) }}</p>
			<ul class="player-grid">
				<li v-for="player in players" :key="player.id"><PlayerBadge :player="player" size="lg" /></li>
			</ul>
		</section>

		<section v-else-if="phase === 'reading' && current" class="screen reading">
			<p class="label">{{ t('spoken.questionFor') }}</p>
			<PlayerBadge :player="answering" size="lg" class="hero" />
			<p class="big muted">{{ t('spoken.getReady') }}</p>
		</section>

		<section v-else-if="phase === 'drawing' && current?.draw" class="screen">
			<p class="wrong-line"><AppIcon name="cross" /> {{ t('spoken.display.wrong') }}</p>
			<ReboundDraw :candidates="candidates" :remaining-ms="current.draw.remainingMs" />
		</section>

		<section v-else-if="(phase === 'answering' || phase === 'timeup' || phase === 'revealed') && current?.question.text" class="board">
			<header class="who">
				<span class="label">{{ current.clock?.rebound ? t('spoken.reboundFor') : t('spoken.questionFor') }}</span>
				<PlayerBadge :player="answering" />
				<DifficultyBadge class="difficulty" :difficulty="current.question.difficulty" />
			</header>
			<h1 class="question">{{ current.question.text }}</h1>
			<div class="stage">
				<div class="timer-slot">
					<TimerRing v-if="current.clock" :remaining-ms="current.clock.remainingMs" :duration="current.clock.durationMs / 1000" :running="current.clock.running" />
					<p v-if="phase === 'timeup'" class="time-up">{{ t('spoken.timeUp') }}</p>
				</div>
				<div v-if="outcome" class="outcome" :class="outcome.good ? 'good' : 'bad'">
					<AppIcon :name="outcome.good ? 'check' : 'cross'" />
					<PlayerBadge :player="playerOf(players, outcome.verdict.playerId)" />
					<span>{{ outcome.text }}</span>
					<strong v-if="outcome.good">+{{ outcome.verdict.points }}</strong>
				</div>
				<Leaderboard v-if="phase === 'revealed'" class="mini" :entries="ranking" :limit="5" />
			</div>
			<SpokenAnswers v-if="current.question.answers" :texts="current.question.answers" :states="states" />
			<AnswerCard v-else-if="current.answer" :label="t('spoken.display.answerWas')" :text="current.answer" projected />
		</section>

		<section v-else-if="phase === 'finished'" class="screen end">
			<h1 class="big"><AppIcon name="trophy" /> {{ t('spoken.display.ranking') }}</h1>
			<Podium :players="ranking" />
			<Leaderboard v-if="ranking.length > 3" class="rest" :entries="ranking.slice(3)" />
		</section>
	</div>
</template>

<style scoped>
/* Built to be projected: one screen, no page scroll, type sized from the viewport. */
.display {
	display: flex;
	flex-direction: column;
	height: 100dvh;
	overflow: hidden;
}

.title {
	flex: 1;
	overflow: hidden;
	font-size: clamp(1rem, 2vw, 1.4rem);
	text-overflow: ellipsis;
	white-space: nowrap;
}

.chip {
	padding: 0.3rem 0.9rem;
	border-radius: 999px;
	background: var(--accent);
	color: var(--on-accent);
	font-weight: 700;
}

.center {
	margin: auto;
}

.screen {
	display: flex;
	flex: 1;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: clamp(0.75rem, 3vh, 2rem);
	min-height: 0;
	padding: clamp(1rem, 3vw, 2.5rem);
	text-align: center;
}

.big {
	margin: 0;
	font-size: clamp(1.6rem, 4.5vw, 3.6rem);
}

.label {
	margin: 0;
	color: var(--accent-text);
	font-size: clamp(1rem, 2.4vw, 1.8rem);
	font-weight: 700;
	letter-spacing: 0.08em;
	text-transform: uppercase;
}

.hero {
	font-size: clamp(2rem, 6vw, 5rem);
	animation: pop-in 0.5s cubic-bezier(0.3, 1.6, 0.5, 1);
}

.player-grid {
	display: flex;
	flex-wrap: wrap;
	justify-content: center;
	gap: clamp(0.75rem, 2vw, 1.5rem);
	margin: 0;
	padding: 0;
	list-style: none;
}

.player-grid li {
	padding: 0.4em 0.9em;
	border-radius: 999px;
	background: var(--surface-2);
	font-size: 0.7em;
	animation: pop-in 0.3s ease-out;
}

.wrong-line {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	margin: 0;
	color: var(--danger);
	font-size: clamp(1.4rem, 3.5vw, 2.6rem);
	font-weight: 700;
}

.board {
	display: grid;
	flex: 1;
	grid-template-rows: auto auto minmax(0, 1fr) auto;
	gap: clamp(0.5rem, 2vh, 1.25rem);
	min-height: 0;
	padding: clamp(0.5rem, 2vh, 1.5rem) clamp(0.75rem, 2.5vw, 2rem) clamp(0.75rem, 2.5vh, 2rem);
}

.who {
	display: flex;
	align-items: center;
	gap: 0.75rem;
	font-size: clamp(1rem, 2vw, 1.6rem);
}

.who .label {
	font-size: 0.8em;
}

.difficulty {
	margin-left: auto;
}

.question {
	margin: 0;
	padding: clamp(0.75rem, 2vh, 1.5rem) clamp(1rem, 3vw, 2.5rem);
	border-radius: calc(var(--radius) * 1.5);
	background: var(--surface);
	box-shadow: var(--shadow);
	font-size: clamp(1.4rem, 3.4vw, 2.8rem);
	text-align: center;
	overflow-wrap: anywhere;
}

.stage {
	display: grid;
	grid-template-columns: auto minmax(0, 1fr) auto;
	align-items: center;
	gap: clamp(0.75rem, 2vw, 2rem);
	min-height: 0;
}

.timer-slot {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 0.4rem;
}

.time-up {
	margin: 0;
	color: var(--danger);
	font-size: clamp(1rem, 2vw, 1.5rem);
	font-weight: 700;
}

.outcome {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: center;
	gap: 0.75rem;
	grid-column: 2;
	font-size: clamp(1.6rem, 4vw, 3.2rem);
	font-weight: 700;
	animation: pop-in 0.5s cubic-bezier(0.3, 1.6, 0.5, 1);
}

.outcome.good {
	color: var(--success);
}

.outcome.bad {
	color: var(--danger);
}

.mini {
	grid-column: 3;
	min-width: 16rem;
}

.end {
	justify-content: flex-start;
	overflow-y: auto;
}

.rest {
	width: min(100%, 40rem);
}

@keyframes pop-in {
	from {
		opacity: 0;
		transform: scale(0.6);
	}
}
</style>
