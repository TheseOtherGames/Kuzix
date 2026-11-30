<script setup lang="ts">
import { computed } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import InfoTip from '@/views/components/utils/tooltip/InfoTip.vue';
import UnitInput from '@/views/components/utils/form/UnitInput.vue';
import type { MessageKey } from '@/locales/en';
import { LOCALES, t } from '@/i18n';
import { buildAiPrompt, type AiPromptOptions } from '@/utils/AiPrompt';
import { QUESTION_KINDS, QUESTION_TYPES } from '@/utils/QuestionKinds';
import type { QuestionType } from '@/interfaces/Quiz/QuizInterface';

const props = defineProps<{
	formId: string;
	maxQuestions: number;
}>();

const emit = defineEmits<{ submit: [] }>();
const ai = defineModel<AiPromptOptions>({ required: true });

const prompt = computed(() => buildAiPrompt(ai.value, props.maxQuestions));
const hasChoice = computed(() => ai.value.types.includes('choice'));

// At least one type stays on: the last one can't be turned off.
const toggleType = (type: QuestionType): void => {
	const types = ai.value.types;
	if (!types.includes(type)) {
		ai.value.types = [...types, type];
	} else if (types.length > 1) {
		ai.value.types = types.filter((other) => other !== type);
	}
};
</script>

<template>
	<ol class="steps">
		<li>{{ t('dash.ai.step1') }}</li>
		<li>{{ t('dash.ai.step2') }}</li>
		<li>{{ t('dash.ai.step3') }}</li>
	</ol>
	<form :id="formId" @submit.prevent="emit('submit')">
		<fieldset class="group">
			<legend>{{ t('dash.ai.groupContent') }}</legend>
			<div class="fields">
				<label class="wide">
					<span>{{ t('dash.ai.topic') }}<InfoTip :text="t('dash.ai.topicInfo')" /></span>
					<input v-model="ai.topic" required maxlength="200" :placeholder="t('dash.ai.topicPh')" />
				</label>
				<label>
					<span>{{ t('dash.ai.language') }}<InfoTip :text="t('dash.ai.languageInfo')" /></span>
					<select v-model="ai.language">
						<option v-for="option in LOCALES" :key="option.value" :value="option.value">{{ option.label }}</option>
					</select>
				</label>
				<label>
					<span>{{ t('dash.ai.difficulty') }}<InfoTip :text="t('dash.ai.difficultyInfo')" /></span>
					<select v-model.number="ai.difficulty">
						<option :value="0">{{ t('dash.ai.mixedOption') }}</option>
						<option v-for="level in 5" :key="level" :value="level">{{ level }} · {{ t(`q.level.${level}` as MessageKey) }}</option>
					</select>
				</label>
				<label class="wide">
					<span>{{ t('dash.ai.notes') }}<InfoTip :text="t('dash.ai.notesInfo')" /></span>
					<textarea v-model="ai.notes" rows="2" maxlength="500" :placeholder="t('dash.ai.notesPh')" />
				</label>
			</div>
		</fieldset>
		<fieldset class="group">
			<legend>{{ t('dash.ai.groupFormat') }}</legend>
			<div class="fields">
				<div class="wide">
					<span>{{ t('dash.ai.types') }}<InfoTip :text="t('dash.ai.typesInfo')" /></span>
					<div class="types" role="group" :aria-label="t('dash.ai.types')">
						<button
							v-for="type in QUESTION_TYPES"
							:key="type"
							type="button"
							class="type"
							:aria-pressed="ai.types.includes(type)"
							:data-tip="t(QUESTION_KINDS[type].hint)"
							@click="toggleType(type)"
						>
							<AppIcon :name="QUESTION_KINDS[type].icon" /> {{ t(QUESTION_KINDS[type].label) }}
							<AppIcon v-if="ai.types.includes(type)" class="tick" name="check" />
						</button>
					</div>
				</div>
				<label>
					<span>{{ t('dash.ai.count') }}<InfoTip :text="t('dash.ai.countInfo')" /></span>
					<input v-model.number="ai.count" type="number" min="1" :max="maxQuestions" step="1" inputmode="numeric" />
				</label>
				<label>
					<span>{{ t('dash.ai.time') }}<InfoTip :text="t('dash.ai.timeInfo')" /></span>
					<UnitInput v-model.number="ai.time" unit="s" min="5" max="120" />
				</label>
				<label v-if="hasChoice">
					<span>{{ t('dash.ai.answers') }}<InfoTip :text="t('dash.ai.answersInfo')" /></span>
					<input v-model.number="ai.answers" type="number" min="2" max="6" step="1" inputmode="numeric" />
				</label>
				<div v-if="hasChoice" class="range">
					<span>{{ t('dash.ai.correct') }}<InfoTip :text="t('dash.ai.correctInfo')" /></span>
					<span class="range-inputs">
						<input v-model.number="ai.correctMin" type="number" min="1" :max="ai.answers" step="1" inputmode="numeric" :aria-label="t('dash.ai.correctMin')" :placeholder="t('dash.ai.correctMin')" />
						<span aria-hidden="true">–</span>
						<input v-model.number="ai.correctMax" type="number" :min="ai.correctMin" :max="ai.answers" step="1" inputmode="numeric" :aria-label="t('dash.ai.correctMax')" :placeholder="t('dash.ai.correctMax')" />
					</span>
				</div>
			</div>
		</fieldset>
	</form>
	<details class="preview">
		<summary>{{ t('dash.ai.preview') }}</summary>
		<textarea class="prompt selectable" :value="prompt" readonly rows="10" :aria-label="t('dash.ai.preview')" />
	</details>
</template>

<style scoped>
.steps {
	display: flex;
	flex-wrap: wrap;
	gap: 0.4rem;
	margin: 0 0 0.75rem;
	padding: 0;
	list-style: none;
	counter-reset: step;
}

.steps li {
	display: inline-flex;
	align-items: center;
	gap: 0.4rem;
	padding: 0.2rem 0.7rem 0.2rem 0.2rem;
	border-radius: 999px;
	background: var(--surface);
	font-size: 0.85rem;
	counter-increment: step;
}

.steps li::before {
	content: counter(step);
	display: grid;
	place-items: center;
	width: 1.4rem;
	height: 1.4rem;
	border-radius: 50%;
	background: var(--accent);
	color: var(--on-color);
	font-weight: 700;
	font-size: 0.75rem;
}

.group {
	margin: 0;
	padding: 0.75rem;
	border: 1px solid var(--border);
	border-radius: var(--radius-sm);
	background: var(--surface);
}

.group + .group {
	margin-top: 0.75rem;
}

.group legend {
	padding: 0 0.4rem;
	color: var(--text-muted);
	font-size: 0.75rem;
	font-weight: 600;
	letter-spacing: 0.08em;
	text-transform: uppercase;
}

.range,
.wide > span {
	font-weight: 500;
}

.types {
	display: flex;
	flex-wrap: wrap;
	gap: 0.4rem;
	margin-top: 0.3rem;
}

.type {
	display: inline-flex;
	align-items: center;
	gap: 0.4rem;
	padding: 0.35rem 0.8rem;
	border: 2px solid var(--border);
	border-radius: 999px;
	background: var(--surface-2);
	color: var(--text-muted);
	font: inherit;
	font-weight: 600;
	cursor: pointer;
	transition: transform 0.15s, border-color 0.15s, background 0.15s, color 0.15s;
}

.type:hover {
	border-color: var(--accent-line);
	transform: translateY(-0.1rem);
}

.type[aria-pressed='true'] {
	border-color: var(--accent-line);
	background: color-mix(in srgb, var(--accent) 22%, var(--surface-2));
	color: var(--text);
}

.tick {
	color: var(--success);
}

.range-inputs {
	display: flex;
	align-items: center;
	gap: 0.4rem;
}

.range-inputs input {
	min-width: 0;
}

.fields {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
	align-items: end;
	gap: 0.75rem;
}

.fields .wide {
	grid-column: 1 / -1;
}

.fields input,
.fields select,
.fields textarea {
	width: 100%;
}

.preview {
	margin-top: 0.75rem;
}

.preview summary {
	width: fit-content;
	padding: 0.25rem 0.75rem;
	border-radius: 999px;
	color: var(--accent-text);
	font-weight: 600;
	cursor: pointer;
}

.preview summary:hover {
	background: color-mix(in srgb, var(--color-5) 15%, transparent);
}

.prompt {
	width: 100%;
	margin-top: 0.5rem;
	font-family: var(--font-mono);
	font-size: 0.8rem;
	resize: vertical;
}
</style>
