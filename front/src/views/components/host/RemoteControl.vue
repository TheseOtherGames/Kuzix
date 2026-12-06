<script setup lang="ts">
// The host's second device (phone, other computer): the board is shown elsewhere, this one drives the game.
import { computed } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import CountdownNumber from '@/views/components/game/CountdownNumber.vue';
import TimerRing from '@/views/components/game/TimerRing.vue';
import type { Guess, HostState, PlayerPublic } from '@/interfaces/Game/GameInterface';
import { kindOf } from '@/utils/QuestionKinds';
import { t, tp } from '@/i18n';

const props = defineProps<{
	state: HostState;
	nextLabel: string;
	/** Aloud mode: the player answering; the remote is where the host taps what they said. */
	turn: PlayerPublic | null;
}>();

const emit = defineEmits<{
	next: []; pause: []; cancel: []; showHere: []; judge: [value: Guess | null]; join: []; settings: []; players: []; stop: [];
}>();

const answeredCount = computed(() => props.state.players.filter((player) => player.answered).length);
const kind = computed(() => (props.state.question ? kindOf(props.state.question.type) : null));
const judging = computed(() => Boolean(props.turn) && props.state.phase === 'question' && !props.state.paused);
</script>

<template>
	<section class="remote">
		<div class="scroll">
			<div class="status" :class="{ away: !state.displayConnected }">
				<AppIcon name="monitor" />
				<span>{{ state.displayConnected ? t('remote.displayOn') : t('remote.displayOff') }}</span>
				<BaseButton size="sm" :variant="state.displayConnected ? 'ghost' : 'primary'" @click="emit('showHere')">{{ t('remote.showHere') }}</BaseButton>
			</div>

			<div class="panel">
				<template v-if="state.paused">
					<h2><AppIcon name="pause" /> {{ t('host.pausedTitle') }}</h2>
					<BaseButton size="lg" variant="success" block @click="emit('pause')"><AppIcon name="play" /> {{ t('host.resumeBtn') }}</BaseButton>
				</template>

				<template v-else-if="state.phase === 'lobby'">
					<p v-if="state.code" class="code">{{ state.code }}</p>
					<p class="muted">{{ tp('remote.playersCount', state.players.length) }}</p>
					<BaseButton size="lg" variant="success" block :disabled="!state.players.length" :data-tip="state.players.length ? undefined : t('host.startHint')" @click="emit('next')"><AppIcon name="play" /> {{ t('host.start') }}</BaseButton>
				</template>

				<template v-else-if="state.phase === 'countdown' && state.countdown">
					<p class="muted">{{ t('host.questionOf', { n: state.countdown.index + 1, total: state.questionsCount }) }}</p>
					<p v-if="turn">{{ t('aloud.turnOf') }} <strong>{{ turn.nickname }}</strong></p>
					<p class="big"><CountdownNumber :remaining-ms="state.countdown.remainingMs" :running="!state.paused" /></p>
				</template>

				<template v-else-if="state.question && (state.phase === 'question' || state.phase === 'reveal')">
					<p class="muted">{{ t('host.questionOf', { n: state.question.index + 1, total: state.questionsCount }) }}</p>
					<p v-if="turn">{{ t('aloud.turnOf') }} <strong>{{ turn.nickname }}</strong></p>
					<h2>{{ state.question.text }}</h2>
					<component :is="kind?.remote" :state="state" :question="state.question" :judging="judging" @judge="emit('judge', $event)" />
					<template v-if="state.phase === 'question'">
						<BaseButton v-if="judging" variant="ghost" block @click="emit('judge', null)">{{ t('common.noAnswer') }}</BaseButton>
						<TimerRing :remaining-ms="state.question.remainingMs" :duration="state.question.timeLimit" :running="true" size="sm" />
						<p v-if="!turn" class="muted">{{ answeredCount }} {{ t('host.answered', { n: state.players.length }) }}</p>
					</template>
					<template v-else>
						<BaseButton size="lg" block @click="emit('next')">{{ nextLabel }}</BaseButton>
						<BaseButton v-if="!state.question.cancelled" variant="ghost" block @click="emit('cancel')"><AppIcon name="ban" /> {{ t('host.cancelQ') }}</BaseButton>
						<p v-else class="muted"><AppIcon name="ban" /> {{ t('host.cancelledBadge') }}</p>
					</template>
				</template>

				<template v-else-if="state.phase === 'end'">
					<h2><AppIcon name="trophy" /> {{ t('host.ranking') }}</h2>
					<ol class="ranking">
						<li v-for="player in state.players.slice(0, 5)" :key="player.id">
							<span>{{ player.rank }}. {{ player.nickname }}</span>
							<strong>{{ t('common.pts', { n: player.score }) }}</strong>
						</li>
					</ol>
				</template>
			</div>
		</div>

		<!-- The board's GameBar controls, in the thumb zone with labels (the phone's top bar has no room for them). -->
		<nav v-if="state.phase !== 'end'" class="dock" :aria-label="t('remote.title')">
			<button v-if="state.code && state.phase !== 'lobby'" type="button" class="code-btn" :aria-label="`${t('host.joinCode')}: ${state.code}`" @click="emit('join')">
				<span class="code-value">{{ state.code }}</span>{{ t('remote.dock.code') }}
			</button>
			<button v-if="state.phase !== 'lobby' || state.paused" type="button" :class="{ active: state.paused }" :aria-pressed="state.paused" @click="emit('pause')">
				<AppIcon :name="state.paused ? 'play' : 'pause'" />{{ state.paused ? t('remote.dock.resume') : t('remote.dock.pause') }}
			</button>
			<button v-if="state.phase !== 'lobby' && state.mode === 'phones'" type="button" @click="emit('players')">
				<AppIcon name="players" />{{ t('host.players') }}
			</button>
			<button type="button" @click="emit('settings')">
				<AppIcon name="gear" />{{ t('remote.dock.settings') }}
			</button>
			<button type="button" class="stop" @click="emit('stop')">
				<AppIcon name="stop" />{{ t('remote.dock.stop') }}
			</button>
		</nav>
	</section>
</template>

<style scoped>
.remote {
	display: flex;
	flex: 1;
	flex-direction: column;
	width: 100%;
	max-width: 32rem;
	min-height: 0;
	margin: 0 auto;
}

.scroll {
	display: flex;
	flex: 1;
	flex-direction: column;
	gap: 1rem;
	min-height: 0;
	padding: 1rem;
	overflow-y: auto;
}

.dock {
	display: flex;
	gap: 0.4rem;
	margin: 0 0.75rem;
	padding: 0.5rem 0.5rem calc(0.5rem + env(safe-area-inset-bottom, 0px));
	border: 1px solid var(--border);
	border-radius: var(--radius) var(--radius) 0 0;
	background: var(--surface);
	box-shadow: 0 -0.5rem 1.5rem rgb(0 0 0 / 15%);
}

.dock button {
	display: flex;
	flex: 1;
	flex-direction: column;
	align-items: center;
	gap: 0.25rem;
	min-width: 0;
	padding: 0.5rem 0.2rem;
	border: none;
	border-radius: var(--radius);
	background: var(--surface-2);
	color: var(--text);
	font: inherit;
	font-size: 0.75rem;
	font-weight: 700;
	cursor: pointer;
	transition: background 0.15s, color 0.15s;
}

.dock .app-icon {
	font-size: 1.5rem;
}

.dock button:hover,
.dock button.active {
	background: var(--accent);
	color: var(--on-accent);
}

.dock .code-btn {
	flex: 1.4;
}

.code-value {
	font-family: var(--font-mono);
	font-size: 1.05rem;
	line-height: 1.5rem;
	letter-spacing: 0.06em;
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

.panel {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 0.75rem;
	text-align: center;
}

.panel h2,
.panel p {
	margin: 0;
}

.code {
	font-size: 2.5rem;
	font-weight: 800;
	letter-spacing: 0.15em;
}

.big {
	font-size: 4rem;
	font-weight: 800;
}

.ranking {
	display: flex;
	flex-direction: column;
	gap: 0.4rem;
	width: 100%;
	margin: 0;
	padding: 0;
	list-style: none;
}

.ranking li {
	display: flex;
	align-items: center;
	gap: 0.6rem;
	padding: 0.6rem 0.8rem;
	border-radius: var(--radius);
	background: var(--surface-2);
	text-align: left;
}

.ranking li span {
	flex: 1;
}
</style>
