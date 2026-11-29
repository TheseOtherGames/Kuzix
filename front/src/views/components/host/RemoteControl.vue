<script setup lang="ts">
// The host's second device (phone, other computer): the board is shown elsewhere, this one drives the game.
import { computed } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import CountdownNumber from '@/views/components/game/CountdownNumber.vue';
import TimerRing from '@/views/components/game/TimerRing.vue';
import type { HostState, PlayerPublic } from '@/interfaces/Game/GameInterface';
import { ANSWER_COLORS, ANSWER_ICONS } from '@/utils/Answers';
import { t, tp } from '@/i18n';

const props = defineProps<{
	state: HostState;
	nextLabel: string;
	/** Aloud mode: the player answering; the remote is where the host taps what they said. */
	turn: PlayerPublic | null;
}>();

const emit = defineEmits<{ next: []; pause: []; cancel: []; showHere: []; judge: [index: number | null] }>();

const answeredCount = computed(() => props.state.players.filter((player) => player.answered).length);
const correct = computed(() => props.state.reveal?.correct ?? []);
const judging = computed(() => Boolean(props.turn) && props.state.phase === 'question' && !props.state.paused);
</script>

<template>
	<section class="remote">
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
				<ul class="answers">
					<li
						v-for="(answer, answerIndex) in state.question.answers"
						:key="answerIndex"
						:class="{ correct: correct.includes(answerIndex), dimmed: state.phase === 'reveal' && !correct.includes(answerIndex) }"
						:style="{ '--answer-color': ANSWER_COLORS[answerIndex] }"
					>
						<button v-if="judging" type="button" class="pick" @click="emit('judge', answerIndex)">
							<AppIcon :name="ANSWER_ICONS[answerIndex]" />
							<span>{{ answer }}</span>
						</button>
						<template v-else>
							<AppIcon :name="ANSWER_ICONS[answerIndex]" />
							<span>{{ answer }}</span>
							<strong v-if="state.reveal">{{ state.reveal.counts[answerIndex] }}</strong>
						</template>
					</li>
				</ul>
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
	</section>
</template>

<style scoped>
.remote {
	display: flex;
	flex: 1;
	flex-direction: column;
	gap: 1rem;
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

.answers,
.ranking {
	display: flex;
	flex-direction: column;
	gap: 0.4rem;
	width: 100%;
	margin: 0;
	padding: 0;
	list-style: none;
}

.answers li,
.ranking li {
	display: flex;
	align-items: center;
	gap: 0.6rem;
	padding: 0.6rem 0.8rem;
	border-radius: var(--radius);
	background: var(--surface-2);
	text-align: left;
}

.answers li {
	border-left: 0.4rem solid var(--answer-color);
	transition: opacity 0.2s;
}

.answers li span,
.ranking li span {
	flex: 1;
}

.pick {
	display: flex;
	flex: 1;
	align-items: center;
	gap: 0.6rem;
	margin: -0.6rem -0.8rem;
	padding: 0.6rem 0.8rem;
	border: none;
	background: none;
	color: inherit;
	font: inherit;
	text-align: left;
	cursor: pointer;
}

/* Aloud mode: the host taps fast while listening, big targets with room between them limit mis-taps. */
.answers:has(.pick) {
	gap: 0.75rem;
}

.answers li:has(.pick) {
	padding: 0;
	font-size: 1.2rem;
	font-weight: 700;
}

.answers li .pick {
	min-height: 4.5rem;
	margin: 0;
	padding: 1rem 1.2rem;
}

.answers li:has(.pick:active) {
	background: color-mix(in srgb, var(--answer-color) 30%, var(--surface-2));
}

.answers li.correct {
	outline: 2px solid var(--success);
}

.answers li.dimmed {
	opacity: 0.5;
}
</style>
