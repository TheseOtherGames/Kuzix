<script setup lang="ts">
import { computed } from 'vue';
import TimerRing from '@/views/components/game/TimerRing.vue';
import DifficultyBadge from '@/views/components/game/DifficultyBadge.vue';
import Leaderboard from '@/views/components/game/Leaderboard.vue';
import AnswerProgress from '@/views/components/host/AnswerProgress.vue';
import PlayerChip from '@/views/components/game/PlayerChip.vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import type { HostState, PlayerPublic } from '@/interfaces/Game/GameInterface';
import { kindOf } from '@/utils/QuestionKinds';
import { t } from '@/i18n';

const props = defineProps<{
	state: HostState;
	question: NonNullable<HostState['question']>;
	nextLabel: string;
	isLastQuestion: boolean;
	/** Aloud mode: the player answering this question. */
	turn: PlayerPublic | null;
}>();

const emit = defineEmits<{ next: []; cancel: []; judge: [value: number | null]; remote: [] }>();

// The type decides the bottom of the board, the reveal visual and the aloud verdict.
const kind = computed(() => kindOf(props.question.type));

const showReveal = computed(() => props.state.phase === 'reveal' && props.state.revealMode === 'question');
const answeredCount = computed(() => props.state.players.filter((player) => player.answered).length);
// Aloud: the host taps the answer the player said, so the tiles are live while the question runs.
const judging = computed(() => Boolean(props.turn) && props.state.phase === 'question' && !props.state.paused);
// Aloud "hide answers": the display hides the answer texts (types that have some); the question box sits lower.
const hideTexts = computed(() => Boolean(props.turn) && props.state.hideAnswers && kind.value.hidesAnswers);
const right = computed(() => (props.state.reveal ? kind.value.verdict(props.state.reveal) : null));
const verdict = computed(() => {
	if (right.value === null) {
		return t('common.noAnswer');
	}

	return right.value ? t('aloud.right') : t('aloud.wrong');
});
</script>

<template>
	<section class="board" :class="{ 'no-answers': hideTexts }">
		<h1 class="question">
			{{ question.text }}
			<span v-if="question.cancelled" class="cancelled-badge"><AppIcon name="ban" /> {{ t('host.cancelledBadge') }}</span>
		</h1>

		<div class="stage">
			<div class="timer-slot">
				<TimerRing :remaining-ms="question.remainingMs" :duration="question.timeLimit" :running="state.phase === 'question'" />
				<DifficultyBadge :difficulty="question.difficulty" />
			</div>

			<div class="center-stage">
				<div v-if="turn" class="turn">
					<PlayerChip :avatar="turn.avatar" :nickname="turn.nickname" />
					<p v-if="state.phase === 'question'" class="muted">{{ t('aloud.answerOutLoud') }}</p>
					<p v-else-if="showReveal" class="verdict" :class="{ good: right }">{{ verdict }}</p>
					<p v-else class="muted"><AppIcon name="lock" /> {{ t('host.locked') }}</p>
				</div>
				<component :is="kind.reveal" v-else-if="showReveal && state.reveal" :state="state" :question="question" />
				<p v-else-if="state.phase === 'reveal'" class="locked"><AppIcon name="lock" /> {{ t('host.locked') }}</p>
				<AnswerProgress v-else :answered="answeredCount" :total="state.players.length" />
			</div>

			<div class="side">
				<BaseButton v-if="judging" variant="ghost" block @click="emit('judge', null)">{{ t('common.noAnswer') }}</BaseButton>
				<template v-if="state.phase === 'reveal'">
					<Leaderboard v-if="showReveal && !isLastQuestion" :entries="state.players" :limit="5" />
					<BaseButton size="lg" block @click="emit('next')">{{ nextLabel }}</BaseButton>
					<BaseButton v-if="!question.cancelled" variant="ghost" block @click="emit('cancel')"><AppIcon name="ban" /> {{ t('host.cancelQ') }}</BaseButton>
				</template>
			</div>
		</div>

		<component
			:is="kind.board"
			:state="state"
			:question="question"
			:judging="judging"
			:aloud="Boolean(turn)"
			@judge="emit('judge', $event)"
			@remote="emit('remote')"
		/>
	</section>
</template>

<style scoped>
.board {
	display: grid;
	flex: 1;
	grid-template-rows: auto minmax(0, 1fr) auto;
	gap: clamp(0.75rem, 2vh, 1.5rem);
	min-height: 0;
	padding: clamp(0.5rem, 2vh, 1.5rem) clamp(0.75rem, 2.5vw, 2rem) clamp(0.75rem, 2.5vh, 2rem);
}

.question {
	margin: 0;
	padding: clamp(0.75rem, 2vh, 1.5rem) clamp(1rem, 3vw, 2.5rem);
	border-radius: calc(var(--radius) * 1.5);
	background: var(--surface);
	box-shadow: var(--shadow);
	font-size: clamp(1.6rem, 4vw, 3.6rem);
	line-height: 1.15;
	text-align: center;
	overflow-wrap: anywhere;
}

.no-answers .question {
	margin-top: clamp(1rem, 8vh, 5rem);
}

.cancelled-badge {
	display: block;
	width: fit-content;
	margin: 0.5rem auto 0;
	padding: 0.2em 0.8em;
	border-radius: 999px;
	background: var(--btn-danger);
	color: var(--on-color);
	font-size: clamp(0.9rem, 1.6vw, 1.3rem);
}

.stage {
	display: grid;
	/* Symmetric side columns keep the chart/progress centred on the screen. */
	grid-template-columns: minmax(10rem, 22rem) minmax(0, 1fr) minmax(10rem, 22rem);
	align-items: center;
	gap: clamp(0.75rem, 2vw, 2rem);
	min-height: 0;
}

.timer-slot {
	display: grid;
	place-items: center;
	gap: 0.75rem;
}

.timer-slot :deep(.timer) {
	width: clamp(6rem, 14vw, 12rem);
	height: clamp(6rem, 14vw, 12rem);
	font-size: clamp(2rem, 4.5vw, 4rem);
}

.center-stage {
	display: grid;
	place-items: center;
	height: 100%;
	min-height: 0;
	padding-block: 0.5rem;
}

.turn {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 1rem;
	font-size: clamp(1.3rem, 2.6vw, 2.2rem);
	text-align: center;
}

.turn p {
	margin: 0;
	font-weight: 600;
}

.verdict {
	color: var(--danger);
	font-size: 1.4em;
}

.verdict.good {
	color: var(--success);
}

.locked {
	margin: 0;
	font-size: clamp(1.3rem, 2.6vw, 2.2rem);
	font-weight: 600;
	text-align: center;
}

.side {
	display: flex;
	flex-direction: column;
	justify-content: center;
	gap: 0.75rem;
	min-height: 0;
	overflow: hidden;
}

@media (max-width: 860px) {
	.stage {
		grid-template-columns: auto minmax(0, 1fr);
	}

	.side {
		grid-column: 1 / -1;
	}
}
</style>
