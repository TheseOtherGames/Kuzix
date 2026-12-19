<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import TimerRing from '@/views/components/game/TimerRing.vue';
import DifficultyBadge from '@/views/components/game/DifficultyBadge.vue';
import Leaderboard from '@/views/components/game/Leaderboard.vue';
import AnswerProgress from '@/views/components/host/AnswerProgress.vue';
import PlayerChip from '@/views/components/game/PlayerChip.vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import type { Guess, HostState, PlayerPublic } from '@/interfaces/Game/GameInterface';
import { kindOf } from '@/utils/QuestionKinds';
import { imageUrl } from '@/utils/Images';
import { t } from '@/i18n';

const props = defineProps<{
	state: HostState;
	question: NonNullable<HostState['question']>;
	nextLabel: string;
	isLastQuestion: boolean;
	/** Aloud mode: the player answering this question. */
	turn: PlayerPublic | null;
}>();

const emit = defineEmits<{ next: []; cancel: []; judge: [value: Guess | null]; remote: [] }>();

// The type decides the bottom of the board, the reveal visual and the aloud verdict.
const kind = computed(() => kindOf(props.question.type));

const showReveal = computed(() => props.state.phase === 'reveal' && props.state.revealMode === 'question');
// The reveal visual needs the room; the picture comes back with the next question.
const showImage = computed(() => Boolean(props.question.image) && props.state.phase !== 'reveal');
// Width / height of the picture once loaded: lets CSS scale it up to the biggest size that fits (see .q-image).
const imageRatio = ref<number | null>(null);
watch(() => props.question.image, () => {
	imageRatio.value = null;
});

const measure = (event: Event): void => {
	const image = event.target as HTMLImageElement;
	imageRatio.value = image.naturalWidth / Math.max(1, image.naturalHeight);
};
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
	<section class="board" :class="{ 'no-answers': hideTexts, 'with-image': showImage }">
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
				<div v-if="showImage" class="image-box">
					<img
						class="q-image"
						:class="{ loaded: imageRatio }"
						:style="{ '--ratio': imageRatio ?? 1 }"
						:src="imageUrl(question.image!)"
						:alt="t('img.alt')"
						@load="measure"
					/>
				</div>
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

/* With a picture: it takes the whole centre, top to bottom; the timer shrinks and the answer count
   (or the aloud turn) moves to the right column, empty while a question runs. */
.with-image .stage {
	/* Same width on both sides so the picture stays centred on the screen. */
	grid-template-columns: minmax(11rem, 18rem) minmax(0, 1fr) minmax(11rem, 18rem);
	grid-template-rows: minmax(0, 1fr) auto;
}

.with-image .timer-slot {
	grid-row: 1 / -1;
}

.with-image .timer-slot :deep(.timer) {
	width: clamp(5rem, 10vw, 9rem);
	height: clamp(5rem, 10vw, 9rem);
	font-size: clamp(1.8rem, 3.5vw, 3rem);
}

.with-image .center-stage {
	display: contents;
}

.with-image .center-stage > :not(.image-box) {
	grid-column: 3;
	grid-row: 1;
	align-self: center;
}

.with-image .side {
	grid-column: 3;
	grid-row: 2;
}

.image-box {
	display: grid;
	grid-column: 2;
	grid-row: 1 / -1;
	place-items: center;
	height: 100%;
	min-height: 0;
	container-type: size;
}

/* Biggest size that fits the box, upscaling small pictures too (max-width/max-height never upscale). */
.q-image {
	width: min(100cqw, 100cqh * var(--ratio));
	height: auto;
	border-radius: var(--radius);
	box-shadow: var(--shadow);
	opacity: 0;
	transition: opacity 0.2s;
}

.q-image.loaded {
	opacity: 1;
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
	/* Stretched to the stage row (not centred on its content): the top 5 can never grow over the question.
	   "safe" keeps the top visible when the column is full. */
	align-self: stretch;
	justify-content: safe center;
	gap: 0.75rem;
	min-height: 0;
	overflow: hidden;
}

.side > * {
	flex-shrink: 0;
}

/* The top 5 gives way first on short screens: compact rows sized from the height. Rows that don't fit
   wrap into a second column, clipped out of view, so no row is ever cut in half. */
.side > :deep(ol.leaderboard) {
	flex-shrink: 1;
	flex-wrap: wrap;
	min-height: 0;
	overflow: hidden;
	gap: clamp(0.2rem, 0.8vh, 0.5rem);
	font-size: clamp(0.8rem, 2vh, 1.1rem);
}

.side :deep(ol.leaderboard > li) {
	width: 100%;
}

.side :deep(.row) {
	padding-block: clamp(0.15rem, 0.8vh, 0.6rem);
}

.side :deep(.avatar) {
	font-size: 1.3em;
}

@media (max-width: 860px) {
	.stage {
		grid-template-columns: auto minmax(0, 1fr);
	}

	.side {
		grid-column: 1 / -1;
	}

	.with-image .stage {
		grid-template-columns: auto minmax(0, 1fr);
		grid-template-rows: minmax(0, 1fr) auto auto;
	}

	.with-image .timer-slot {
		grid-row: 1;
	}

	.with-image .image-box {
		grid-row: 1;
	}

	.with-image .center-stage > :not(.image-box) {
		grid-column: 1 / -1;
		grid-row: 2;
	}

	.with-image .side {
		grid-column: 1 / -1;
		grid-row: 3;
	}
}
</style>
