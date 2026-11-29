<script setup lang="ts">
// The host's phone (or any second device) on an out-loud game: the full console is open elsewhere,
// this one runs the turns: start the clock, judge, more time, next. Same commands, smaller screen.
import { computed } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import CountdownNumber from '@/views/components/game/CountdownNumber.vue';
import TimerRing from '@/views/components/game/TimerRing.vue';
import ProjectorStatus from '@/views/components/spoken/ProjectorStatus.vue';
import AnswerCard from '@/views/components/spoken/AnswerCard.vue';
import SpokenAnswers from '@/views/components/spoken/SpokenAnswers.vue';
import PlayerBadge from '@/views/components/spoken/PlayerBadge.vue';
import VerdictLine from '@/views/components/spoken/VerdictLine.vue';
import type { ClientMessage } from '@/interfaces/Game/GameInterface';
import type { SpokenHostState } from '@/interfaces/Game/SpokenInterface';
import { t, tp } from '@/i18n';
import { playerEntries, playerOf, tileStates } from '@/utils/Spoken';

const EXTRA_SECONDS = 10;

const props = defineProps<{ state: SpokenHostState }>();

const emit = defineEmits<{ command: [message: ClientMessage]; finish: [] }>();

const current = computed(() => props.state.current);
const phase = computed(() => props.state.phase);
const judging = computed(() => phase.value === 'answering' || phase.value === 'timeup');
const answering = computed(() => playerOf(props.state.players, current.value?.clock?.playerId ?? current.value?.playerId));
const isRebound = computed(() => Boolean(current.value?.clock?.rebound) || phase.value === 'drawing');
const isLast = computed(() => Boolean(current.value) && current.value!.turn + 1 >= props.state.turnsCount);
const correctText = computed(() => (props.state.secret ? props.state.secret.correct.map((index) => props.state.secret!.answers[index]).join(' / ') : ''));
const states = computed(() => (current.value && props.state.secret ? tileStates(props.state.secret.answers.length, current.value, props.state.secret.correct) : []));
const canStart = computed(() => props.state.players.length >= 2 && props.state.plannedRounds > 0);

const judge = (verdict: { answer?: number | null; correct?: boolean }): void => emit('command', { type: 'judge', ...verdict });
</script>

<template>
	<section class="remote">
		<div class="status" :class="{ away: !state.consoleConnected }">
			<AppIcon name="phone" />
			<span>{{ state.consoleConnected ? t('spoken.remote.consoleOn') : t('spoken.remote.consoleOff') }}</span>
			<BaseButton size="sm" :variant="state.consoleConnected ? 'ghost' : 'primary'" @click="emit('command', { type: 'display' })">{{ t('spoken.remote.useHere') }}</BaseButton>
		</div>
		<ProjectorStatus v-if="phase === 'lobby'" class="projectors" :count="state.displays" />

		<div class="panel">
			<template v-if="phase === 'lobby'">
				<h2><AppIcon name="players" /> {{ tp('spoken.display.players', state.players.length) }}</h2>
				<ul class="player-list">
					<li v-for="player in state.players" :key="player.id"><PlayerBadge :player="player" /></li>
				</ul>
				<p v-if="!canStart" class="muted">{{ state.players.length < 2 ? t('spoken.empty') : t('spoken.notEnough') }}</p>
				<BaseButton size="lg" variant="success" block :disabled="!canStart" @click="emit('command', { type: 'start' })"><AppIcon name="play" /> {{ t('spoken.start') }}</BaseButton>
			</template>

			<template v-else-if="phase === 'finished'">
				<h2><AppIcon name="trophy" /> {{ t('host.ranking') }}</h2>
				<ol class="ranking">
					<li v-for="entry in playerEntries(state.players).slice(0, 5)" :key="entry.id">
						<span>{{ entry.rank }}. {{ entry.nickname }}</span>
						<strong>{{ t('common.pts', { n: entry.score }) }}</strong>
					</li>
				</ol>
			</template>

			<template v-else-if="current && state.secret">
				<p class="muted">{{ t('spoken.turnOf', { n: current.turn + 1, total: state.turnsCount }) }} · {{ t('spoken.round', { n: current.round, total: state.plannedRounds }) }}</p>
				<p class="who">
					<span class="label">{{ isRebound ? t('spoken.reboundFor') : t('spoken.questionFor') }}</span>
					<span v-if="phase === 'drawing'"><AppIcon name="dice" /> {{ t('spoken.drawing') }}</span>
					<PlayerBadge v-else :player="answering" />
				</p>
				<h2 class="selectable">{{ state.secret.text }}</h2>
				<AnswerCard v-if="state.settings.judging === 'verdict'" :label="t('spoken.correctAnswer')" :text="correctText" />

				<BaseButton v-if="phase === 'reading'" size="lg" variant="success" block @click="emit('command', { type: 'start-timer' })"><AppIcon name="play" /> {{ t('spoken.startTimer') }}</BaseButton>

				<template v-if="judging && current.clock">
					<div class="clock">
						<TimerRing :remaining-ms="current.clock.remainingMs" :duration="current.clock.durationMs / 1000" :running="current.clock.running" size="sm" />
						<span v-if="phase === 'timeup'" class="time-up">{{ t('spoken.timeUp') }}</span>
						<BaseButton variant="ghost" :aria-label="t('spoken.addTimeLabel', { n: EXTRA_SECONDS })" @click="emit('command', { type: 'add-time', seconds: EXTRA_SECONDS })">{{ t('spoken.addTime', { n: EXTRA_SECONDS }) }}</BaseButton>
					</div>
					<template v-if="state.settings.judging === 'verdict'">
						<div class="verdicts">
							<BaseButton size="lg" variant="success" @click="judge({ correct: true })"><AppIcon name="check" /> {{ t('spoken.right') }}</BaseButton>
							<BaseButton size="lg" variant="danger" @click="judge({ correct: false })"><AppIcon name="cross" /> {{ t('spoken.wrong') }}</BaseButton>
						</div>
					</template>
					<template v-else>
						<p class="prompt">{{ t('spoken.whatSaid') }}</p>
						<SpokenAnswers :texts="state.secret.answers" :states="states" selectable @select="judge({ answer: $event })" />
						<BaseButton variant="secondary" block @click="judge({ answer: null })"><AppIcon name="cross" /> {{ t('spoken.noAnswer') }}</BaseButton>
					</template>
				</template>

				<p v-else-if="phase === 'drawing' && current.draw" class="big"><CountdownNumber :remaining-ms="current.draw.remainingMs" :running="true" /></p>

				<template v-else-if="phase === 'revealed'">
					<VerdictLine v-if="current.main" :verdict="current.main" :players="state.players" />
					<VerdictLine v-if="current.rebound" :verdict="current.rebound" :players="state.players" rebound />
					<BaseButton size="lg" block @click="emit('command', { type: 'next' })">{{ isLast ? t('spoken.final') : t('spoken.next') }}</BaseButton>
					<BaseButton v-if="state.canFinish && !isLast" variant="ghost" block @click="emit('finish')"><AppIcon name="flag" /> {{ t('spoken.finish') }}</BaseButton>
				</template>
			</template>
		</div>
	</section>
</template>

<style scoped>
.remote {
	display: flex;
	flex: 1;
	flex-direction: column;
	gap: 0.75rem;
	width: 100%;
	max-width: 32rem;
	min-height: 0;
	margin: 0 auto;
	padding: 1rem;
	overflow-y: auto;
}

.status {
	display: flex;
	align-items: center;
	gap: 0.6rem;
	padding: 0.6rem 0.8rem;
	border-radius: var(--radius);
	background: var(--surface-2);
	font-weight: 600;
}

.status span {
	flex: 1;
}

.status.away {
	background: color-mix(in srgb, var(--color-3) 25%, var(--surface-2));
}

.projectors {
	align-self: center;
}

.panel {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
	padding: 1rem;
	border: 1px solid var(--border);
	border-radius: calc(var(--radius) * 1.5);
	background: color-mix(in srgb, var(--surface) 90%, transparent);
}

.panel h2 {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	margin: 0;
	font-size: 1.2rem;
	overflow-wrap: anywhere;
}

.panel p {
	margin: 0;
}

.player-list {
	display: flex;
	flex-wrap: wrap;
	gap: 0.5rem;
	margin: 0;
	padding: 0;
	list-style: none;
}

.who {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.5rem;
}

.label {
	color: var(--text-muted);
	font-size: 0.8rem;
	font-weight: 600;
	letter-spacing: 0.06em;
	text-transform: uppercase;
}

.clock {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.75rem;
}

.time-up {
	color: var(--danger);
	font-weight: 700;
}

.verdicts {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 0.6rem;
}

.prompt {
	font-weight: 600;
}

.big {
	display: grid;
	place-items: center;
}

.big :deep(.countdown) {
	width: 8rem;
}

.big :deep(.number) {
	font-size: 3.5rem;
}

.ranking {
	display: flex;
	flex-direction: column;
	gap: 0.4rem;
	margin: 0;
	padding: 0;
	list-style: none;
}

.ranking li {
	display: flex;
	justify-content: space-between;
	padding: 0.4rem 0.6rem;
	border-radius: var(--radius-sm);
	background: var(--surface-2);
}
</style>
