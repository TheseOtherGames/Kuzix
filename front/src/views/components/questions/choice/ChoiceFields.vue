<script setup lang="ts">
import type { QuestionDraft } from '@/interfaces/Quiz/QuizInterface';
import { ANSWER_COLORS, ANSWER_ICONS, MAX_ANSWERS, MIN_ANSWERS } from '@/utils/Answers';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import InfoTip from '@/views/components/utils/tooltip/InfoTip.vue';
import { t } from '@/i18n';

const question = defineModel<QuestionDraft>({ required: true });

const addAnswer = (): void => {
	question.value.answers.push({ text: '', isCorrect: false });
};

const removeAnswer = (index: number): void => {
	question.value.answers.splice(index, 1);
};

const moveAnswer = (index: number, offset: number): void => {
	const [answer] = question.value.answers.splice(index, 1);
	question.value.answers.splice(index + offset, 0, answer);
};
</script>

<template>
	<fieldset class="answers">
		<legend>{{ t('q.answers') }} <span v-if="question.graded !== false" class="muted">{{ t('q.answersHint') }}</span><InfoTip :text="t('q.answersInfo')" /></legend>
		<div
			v-for="(answer, answerIndex) in question.answers"
			:key="answerIndex"
			class="answer"
			:class="{ right: answer.isCorrect || question.graded === false }"
			:style="{ '--answer-color': ANSWER_COLORS[answerIndex] }"
		>
			<div class="order">
				<button
					type="button"
					:disabled="answerIndex === 0"
					:title="t('q.moveUp')"
					:aria-label="t('q.moveUp')"
					@click="moveAnswer(answerIndex, -1)"
				>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
				</button>
				<button
					type="button"
					:disabled="answerIndex === question.answers.length - 1"
					:title="t('q.moveDown')"
					:aria-label="t('q.moveDown')"
					@click="moveAnswer(answerIndex, 1)"
				>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
				</button>
			</div>
			<span class="symbol"><AppIcon :name="ANSWER_ICONS[answerIndex]" /></span>
			<input v-model="answer.text" maxlength="120" required :placeholder="t('q.answerPh', { n: answerIndex + 1 })" />
			<button
				v-if="question.graded !== false"
				type="button"
				class="correct"
				:aria-pressed="answer.isCorrect"
				:title="answer.isCorrect ? t('q.markWrong') : t('q.markCorrect')"
				@click="answer.isCorrect = !answer.isCorrect"
			>
				<AppIcon :name="answer.isCorrect ? 'check' : 'cross'" /> {{ answer.isCorrect ? t('q.correct') : t('q.wrong') }}
			</button>
			<button
				type="button"
				class="remove"
				:disabled="question.answers.length <= MIN_ANSWERS"
				:aria-label="t('q.removeAnswer')"
				@click="removeAnswer(answerIndex)"
			>
				✕
			</button>
		</div>
		<BaseButton v-if="question.answers.length < MAX_ANSWERS" variant="ghost" size="sm" @click="addAnswer"><AppIcon name="plus" /> {{ t('q.addAnswer') }}</BaseButton>
	</fieldset>
</template>

<style scoped>
.answers {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 0.6rem;
	margin: 1rem 0 0;
	padding: 0;
	border: none;
}

legend {
	margin-bottom: 0.5rem;
	font-weight: 500;
}

.answer {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	width: 100%;
	padding: 0.35rem;
	border-radius: var(--radius-sm);
	background: var(--answer-color);
}

.answer > input {
	flex: 1;
	border-color: transparent;
	background: var(--surface);
}

.symbol {
	width: 2rem;
	color: var(--on-color);
	font-size: 1.3rem;
	text-align: center;
}

.answer:not(.right) {
	background: color-mix(in srgb, var(--answer-color) 45%, var(--surface-2));
}

.correct {
	flex-shrink: 0;
	min-width: 6.5rem;
	padding: 0.45rem 0.8rem;
	border: 2px solid transparent;
	border-radius: 999px;
	background: var(--surface);
	color: var(--text-muted);
	font-weight: 600;
	cursor: pointer;
	box-shadow: 0 0.2rem 0 color-mix(in srgb, var(--surface) 55%, black);
	transition: transform 0.15s, background 0.15s;
}

.correct:hover {
	transform: translateY(-0.1rem);
}

.correct:active {
	transform: translateY(0.15rem);
	box-shadow: none;
}

.correct[aria-pressed='true'] {
	background: var(--success);
	color: var(--on-color);
	border-color: var(--on-color);
	box-shadow: 0 0.2rem 0 color-mix(in srgb, var(--success) 55%, black);
	animation: pop 0.25s;
}

.order {
	display: flex;
	flex-direction: column;
	flex-shrink: 0;
}

.order button {
	display: grid;
	place-items: center;
	width: 1.6rem;
	height: 1rem;
	padding: 0;
	border: none;
	border-radius: var(--radius-sm);
	background: none;
	color: var(--on-color);
	cursor: pointer;
	transition: background 0.15s;
}

.order svg {
	width: 1rem;
	height: 1rem;
	fill: none;
	stroke: currentColor;
	stroke-width: 3;
	stroke-linecap: round;
	stroke-linejoin: round;
}

.order button:hover:not(:disabled) {
	background: color-mix(in srgb, black 25%, transparent);
}

.order button:disabled {
	opacity: 0.3;
	cursor: not-allowed;
}

.remove {
	display: grid;
	place-items: center;
	width: 2rem;
	height: 2rem;
	border: none;
	border-radius: 50%;
	background: none;
	color: var(--on-color);
	font-size: 1.1rem;
	cursor: pointer;
	transition: background 0.15s, transform 0.15s;
}

.remove:hover:not(:disabled) {
	background: color-mix(in srgb, black 25%, transparent);
	transform: rotate(90deg);
}

.remove:disabled {
	opacity: 0.4;
	cursor: not-allowed;
}

@keyframes pop {
	50% {
		transform: scale(1.12);
	}
}

@media (max-width: 480px) {
	.correct {
		min-width: 0;
		font-size: 0.85rem;
	}
}
</style>
