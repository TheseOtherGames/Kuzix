<script setup lang="ts">
import { computed } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import CountdownNumber from '@/views/components/game/CountdownNumber.vue';
import DifficultyBadge from '@/views/components/game/DifficultyBadge.vue';
import TimerRing from '@/views/components/game/TimerRing.vue';
import AnswerCard from '@/views/components/spoken/AnswerCard.vue';
import SpokenAnswers from '@/views/components/spoken/SpokenAnswers.vue';
import PlayerBadge from '@/views/components/spoken/PlayerBadge.vue';
import VerdictLine from '@/views/components/spoken/VerdictLine.vue';
import type { ClientMessage } from '@/interfaces/Game/GameInterface';
import type { SpokenHostState, SpokenTurnView } from '@/interfaces/Game/SpokenInterface';
import { t } from '@/i18n';
import { playerOf, tileStates } from '@/utils/Spoken';

const EXTRA_SECONDS = 10;

const props = defineProps<{
	state: SpokenHostState;
	current: SpokenTurnView;
	secret: NonNullable<SpokenHostState['secret']>;
}>();

const emit = defineEmits<{ command: [message: ClientMessage]; finish: [] }>();

const phase = computed(() => props.state.phase);
const judging = computed(() => phase.value === 'answering' || phase.value === 'timeup');
const isRebound = computed(() => Boolean(props.current.clock?.rebound) || phase.value === 'drawing');
const answeringPlayer = computed(() => playerOf(props.state.players, props.current.clock?.playerId ?? props.current.playerId));
const isLast = computed(() => props.current.turn + 1 >= props.state.turnsCount);
const correctText = computed(() => props.secret.correct.map((index) => props.secret.answers[index]).join(' / '));
const states = computed(() => tileStates(props.secret.answers.length, props.current, props.secret.correct));

const judge = (verdict: { answer?: number | null; correct?: boolean }): void => emit('command', { type: 'judge', ...verdict });
</script>

<template>
	<section class="turn">
		<header class="turn-head">
			<div class="who">
				<span class="label muted">{{ isRebound ? t('spoken.reboundFor') : t('spoken.questionFor') }}</span>
				<span v-if="phase === 'drawing'" class="drawing"><AppIcon name="dice" /> {{ t('spoken.drawing') }}</span>
				<PlayerBadge v-else :player="answeringPlayer" size="lg" />
			</div>
			<div class="meta">
				<span class="chip">{{ t('spoken.round', { n: current.round, total: state.plannedRounds }) }}</span>
				<DifficultyBadge :difficulty="current.question.difficulty" />
			</div>
		</header>

		<h1 class="question selectable">{{ secret.text }}</h1>

		<div class="body">
			<div class="answers">
				<p v-if="judging && state.settings.judging === 'choice'" class="prompt">{{ t('spoken.whatSaid') }}</p>
				<AnswerCard v-if="state.settings.judging === 'verdict'" :label="t('spoken.correctAnswer')" :text="correctText" />
				<SpokenAnswers
					v-else
					:texts="secret.answers"
					:states="states"
					:selectable="judging && state.settings.judging === 'choice'"
					@select="judge({ answer: $event })"
				/>
			</div>

			<aside class="controls">
				<template v-if="phase === 'reading'">
					<p class="muted">{{ t('spoken.getReady') }}</p>
					<BaseButton size="lg" variant="success" block @click="emit('command', { type: 'start-timer' })"><AppIcon name="play" /> {{ t('spoken.startTimer') }}</BaseButton>
				</template>

				<template v-else-if="judging && current.clock">
					<TimerRing :remaining-ms="current.clock.remainingMs" :duration="current.clock.durationMs / 1000" :running="current.clock.running" />
					<p v-if="phase === 'timeup'" class="time-up"><AppIcon name="warning" /> {{ t('spoken.timeUp') }}</p>
					<BaseButton variant="ghost" block :aria-label="t('spoken.addTimeLabel', { n: EXTRA_SECONDS })" @click="emit('command', { type: 'add-time', seconds: EXTRA_SECONDS })">
						{{ t('spoken.addTime', { n: EXTRA_SECONDS }) }}
					</BaseButton>
					<template v-if="state.settings.judging === 'verdict'">
						<BaseButton size="lg" variant="success" block @click="judge({ correct: true })"><AppIcon name="check" /> {{ t('spoken.right') }} <kbd>J</kbd></BaseButton>
						<BaseButton size="lg" variant="danger" block @click="judge({ correct: false })"><AppIcon name="cross" /> {{ t('spoken.wrong') }} <kbd>F</kbd></BaseButton>
					</template>
					<BaseButton v-else variant="secondary" block @click="judge({ answer: null })"><AppIcon name="cross" /> {{ t('spoken.noAnswer') }} <kbd>0</kbd></BaseButton>
				</template>

				<template v-else-if="phase === 'drawing' && current.draw">
					<CountdownNumber class="draw-count" :remaining-ms="current.draw.remainingMs" :running="true" />
				</template>

				<template v-else-if="phase === 'revealed'">
					<VerdictLine v-if="current.main" :verdict="current.main" :players="state.players" />
					<VerdictLine v-if="current.rebound" :verdict="current.rebound" :players="state.players" rebound />
					<BaseButton size="lg" block @click="emit('command', { type: 'next' })">{{ isLast ? t('spoken.final') : t('spoken.next') }} <kbd>␣</kbd></BaseButton>
					<BaseButton v-if="state.canFinish && !isLast" variant="ghost" block @click="emit('finish')"><AppIcon name="flag" /> {{ t('spoken.finish') }}</BaseButton>
				</template>

				<p v-if="judging && current.excluded !== null" class="muted small"><AppIcon name="cross" /> {{ t('spoken.ruledOut') }} : {{ secret.answers[current.excluded] }}</p>
			</aside>
		</div>
	</section>
</template>

<style scoped>
.turn {
	display: flex;
	flex-direction: column;
	gap: 1rem;
	min-width: 0;
	padding: clamp(1rem, 2vw, 1.5rem);
	border: 1px solid var(--border);
	border-radius: calc(var(--radius) * 1.5);
	background: color-mix(in srgb, var(--surface) 90%, transparent);
	box-shadow: var(--shadow);
}

.turn-head {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 1rem;
}

.who {
	display: flex;
	flex-direction: column;
	gap: 0.25rem;
	min-width: 0;
}

.who :deep(.player.lg) {
	font-size: clamp(1.2rem, 2.2vw, 1.8rem);
}

.label {
	font-size: 0.85rem;
	font-weight: 600;
	letter-spacing: 0.06em;
	text-transform: uppercase;
}

.drawing {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	font-size: 1.3rem;
	font-weight: 700;
}

.meta {
	display: flex;
	align-items: center;
	gap: 0.75rem;
}

.chip {
	padding: 0.25rem 0.75rem;
	border-radius: 999px;
	background: var(--surface-2);
	font-weight: 600;
}

.question {
	margin: 0;
	font-size: clamp(1.2rem, 2.4vw, 1.9rem);
	overflow-wrap: anywhere;
}

.body {
	display: grid;
	grid-template-columns: minmax(0, 1fr) minmax(12rem, 16rem);
	gap: 1.25rem;
	align-items: start;
}

.answers {
	display: flex;
	flex-direction: column;
	gap: 0.5rem;
}

.prompt {
	margin: 0;
	font-weight: 600;
}

.controls {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 0.6rem;
}

.time-up {
	display: flex;
	align-items: center;
	gap: 0.4rem;
	margin: 0;
	color: var(--danger);
	font-weight: 700;
}

/* The shared countdown is sized for a projected screen: smaller on the console. */
.draw-count {
	width: 8rem;
}

.draw-count :deep(.number) {
	font-size: 3.5rem;
}

.small {
	margin: 0;
	font-size: 0.85rem;
}

kbd {
	margin-left: 0.4rem;
	padding: 0 0.4rem;
	border-radius: 0.3rem;
	background: rgba(0, 0, 0, 0.2);
	font-family: var(--font-mono);
	font-size: 0.75em;
}

@media (max-width: 860px) {
	.body {
		grid-template-columns: 1fr;
	}
}
</style>
