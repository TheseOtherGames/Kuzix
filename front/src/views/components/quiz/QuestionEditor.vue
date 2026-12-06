<script setup lang="ts">
import { computed, ref } from 'vue';
import type { QuestionDraft, QuestionType } from '@/interfaces/Quiz/QuizInterface';
import { ANSWER_COLORS, POINTS_PER_DIFFICULTY } from '@/utils/Answers';
import { kindOf, QUESTION_KINDS } from '@/utils/QuestionKinds';
import QuestionImageField from '@/views/components/quiz/QuestionImageField.vue';
import QuestionTypeModal from '@/views/components/quiz/QuestionTypeModal.vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import BaseCard from '@/views/components/utils/card/BaseCard.vue';
import InfoTip from '@/views/components/utils/tooltip/InfoTip.vue';
import type { MessageKey } from '@/locales/en';
import { t } from '@/i18n';

defineProps<{
	index: number;
	total: number;
	colorIndex: number;
	// Form question: no timer or points, and an optional right answer.
	form?: boolean;
}>();

const emit = defineEmits<{
	remove: [];
	move: [offset: number];
}>();

const question = defineModel<QuestionDraft>({ required: true });
const kind = computed(() => kindOf(question.value.type));
const picking = ref(false);

// Fields of the types left behind, so switching back and forth loses nothing until the page is left.
const stash: Partial<Record<QuestionType, Pick<QuestionDraft, 'answers' | 'slider' | 'pin' | 'reorder'>>> = {};

// Mutates the draft in place: the editor keys questions by object identity (stable colour and animation).
const setType = (type: QuestionType): void => {
	const draft = question.value;
	if (draft.type === type) {
		return;
	}
	stash[draft.type] = {
		answers: draft.answers, slider: draft.slider, pin: draft.pin, reorder: draft.reorder,
	};
	delete draft.slider;
	delete draft.pin;
	delete draft.reorder;
	const fields = stash[type] ?? QUESTION_KINDS[type].create();
	Object.assign(draft, { type, answers: fields.answers }, fields.slider && { slider: fields.slider }, fields.pin && { pin: fields.pin }, fields.reorder && { reorder: fields.reorder });
};

const pick = (type: QuestionType): void => {
	setType(type);
	picking.value = false;
};
</script>

<template>
	<BaseCard :accent="ANSWER_COLORS[colorIndex % ANSWER_COLORS.length]">
		<header class="header">
			<div class="title">
				<h3>{{ t('q.title', { n: index + 1 }) }}</h3>
				<button type="button" class="type-btn" :aria-label="t('q.typeChange', { type: t(kind.label) })" :data-tip="t('q.typeChangeTip')" @click="picking = true">
					<AppIcon :name="kind.icon" /> {{ t(kind.label) }}
					<svg class="chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
				</button>
			</div>
			<div class="tools">
				<div class="mover" role="group">
					<button
						type="button"
						class="move"
						:disabled="index === 0"
						:title="t('q.moveUp')"
						:aria-label="t('q.moveUp')"
						@click="emit('move', -1)"
					>
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
					</button>
					<button
						type="button"
						class="move"
						:disabled="index === total - 1"
						:title="t('q.moveDown')"
						:aria-label="t('q.moveDown')"
						@click="emit('move', 1)"
					>
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
					</button>
				</div>
				<BaseButton variant="danger" size="sm" :disabled="total === 1" @click="emit('remove')"><AppIcon name="trash" /> {{ t('q.delete') }}</BaseButton>
			</div>
		</header>

		<label>
			{{ t('q.question') }}<InfoTip :text="t('q.questionInfo')" />
			<textarea v-model="question.text" rows="2" maxlength="300" required :placeholder="t('q.placeholder')"></textarea>
		</label>

		<QuestionImageField v-model="question.image" :required="kind.needsImage" />

		<div v-if="form" class="switches">
			<label class="graded">
				<input type="checkbox" role="switch" :checked="question.graded !== false" @change="question.graded = ($event.target as HTMLInputElement).checked" />
				<span>{{ t('form.graded') }}</span><InfoTip :text="t('form.gradedInfo')" />
			</label>
			<label class="graded">
				<input v-model="question.required" type="checkbox" role="switch" />
				<span>{{ t('form.required') }}</span><InfoTip :text="t('form.requiredInfo')" />
			</label>
		</div>
		<div v-else class="settings">
			<label>
				{{ t('q.time') }}<InfoTip :text="t('q.timeInfo')" />
				<input v-model.number="question.timeLimit" type="number" min="5" max="120" required />
			</label>
			<label>
				{{ t('q.difficulty') }}<InfoTip :text="t('q.difficultyInfo')" />
				<select v-model.number="question.difficulty">
					<option v-for="level in 5" :key="level" :value="level">
						{{ t('q.difficultyOption', { level, label: t(`q.level.${level}` as MessageKey), pts: level * POINTS_PER_DIFFICULTY }) }}
					</option>
				</select>
			</label>
		</div>

		<component :is="kind.editor" v-model="question" />
		<QuestionTypeModal :open="picking" :current="question.type" @close="picking = false" @select="pick" />
	</BaseCard>
</template>

<style scoped>
.header {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
	margin-bottom: 0.75rem;
}

.header h3 {
	margin: 0;
}

.mover {
	display: inline-flex;
	overflow: hidden;
	border-radius: 999px;
	background: var(--surface-2);
	box-shadow: inset 0 0 0 2px var(--border), 0 0.2rem 0 color-mix(in srgb, var(--surface-2) 55%, black);
}

.move {
	display: grid;
	place-items: center;
	width: 2.4rem;
	height: 2rem;
	padding: 0;
	border: none;
	background: none;
	color: var(--text);
	cursor: pointer;
	transition: background 0.15s, color 0.15s;
}

.move + .move {
	border-left: 2px solid var(--border);
}

.move svg {
	width: 1.2rem;
	height: 1.2rem;
	fill: none;
	stroke: currentColor;
	stroke-width: 3;
	stroke-linecap: round;
	stroke-linejoin: round;
	transition: transform 0.15s;
}

.move:hover:not(:disabled) {
	background: var(--accent);
	color: var(--on-accent);
}

.move:first-child:hover:not(:disabled) svg {
	transform: translateY(-0.15rem);
}

.move:last-child:hover:not(:disabled) svg {
	transform: translateY(0.15rem);
}

.move:disabled {
	opacity: 0.3;
	cursor: not-allowed;
}

.tools {
	display: flex;
	align-items: center;
	gap: 0.4rem;
}

.settings {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
	gap: 1rem;
	margin-top: 1rem;
}

.type-btn {
	display: inline-flex;
	align-items: center;
	gap: 0.4rem;
	padding: 0.3rem 0.5rem 0.3rem 0.8rem;
	border: 2px solid var(--border);
	border-radius: 999px;
	background: var(--surface-2);
	color: var(--text);
	font: inherit;
	font-weight: 600;
	cursor: pointer;
	box-shadow: 0 0.2rem 0 color-mix(in srgb, var(--surface-2) 55%, black);
	transition: transform 0.15s, border-color 0.15s;
}

.type-btn:hover {
	border-color: var(--accent-line);
	transform: translateY(-0.1rem);
}

.type-btn .chevron {
	width: 1rem;
	height: 1rem;
	fill: none;
	stroke: currentColor;
	stroke-width: 3;
	stroke-linecap: round;
	stroke-linejoin: round;
	transition: transform 0.15s;
}

.type-btn:hover .chevron {
	transform: translateY(0.1rem);
}

.switches {
	display: flex;
	flex-wrap: wrap;
	gap: 0.75rem 2rem;
	margin-top: 1rem;
}

.graded {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	font-weight: 600;
	cursor: pointer;
}

.graded input {
	width: 1.2rem;
	height: 1.2rem;
	accent-color: var(--accent);
}

.title {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.6rem;
}
</style>
