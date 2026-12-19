<script setup lang="ts">
import BaseCard from '@/views/components/utils/card/BaseCard.vue';
import InfoTip from '@/views/components/utils/tooltip/InfoTip.vue';
import Notice from '@/views/components/utils/text/Notice.vue';
import GameSettingsFields from '@/views/components/quiz/GameSettingsFields.vue';
import type { QuizDraft } from '@/interfaces/Quiz/QuizInterface';
import { t, tp } from '@/i18n';
import { formatLimit } from '@/utils/Roles';

defineProps<{
	isNew: boolean;
	maxQuestions: number;
	hasAnswers: boolean;
}>();

const quiz = defineModel<QuizDraft>({ required: true });

const FORM_OPTIONS = [{ key: 'askName', label: 'form.askName', info: 'form.askNameInfo' }, { key: 'askEmail', label: 'form.askEmail', info: 'form.askEmailInfo' }, { key: 'showScore', label: 'form.showScore', info: 'form.showScoreInfo' }] as const;
</script>

<template>
	<BaseCard accent="var(--accent)" class="meta">
		<h1 v-if="quiz.kind === 'form'">{{ isNew ? t('form.new') : t('form.edit') }}</h1>
		<h1 v-else>{{ isNew ? t('editor.new') : t('editor.edit') }}</h1>
		<label>
			{{ t('editor.title') }}<InfoTip :text="t('editor.titleInfo')" />
			<input v-model="quiz.title" maxlength="100" required :placeholder="t('editor.titlePh')" />
		</label>
		<div v-if="quiz.kind === 'form'" class="switches">
			<label v-for="option in FORM_OPTIONS" :key="option.key" class="switch">
				<input v-model="quiz[option.key]" type="checkbox" role="switch" />
				<span>{{ t(option.label) }}</span><InfoTip :text="t(option.info)" />
			</label>
		</div>
		<GameSettingsFields v-else v-model:reveal-mode="quiz.revealMode" v-model:countdown="quiz.countdown" v-model:ranking-every="quiz.rankingEvery" />
		<p class="muted count">{{ tp('editor.count', quiz.questions.length) }} / {{ formatLimit(maxQuestions) }}</p>
		<Notice v-if="hasAnswers" class="notice">{{ t(quiz.kind === 'form' ? 'form.playedNotice' : 'editor.playedNotice') }}</Notice>
	</BaseCard>
</template>

<style scoped>
.meta {
	display: flex;
	flex-direction: column;
	gap: 1rem;
}

.meta h1 {
	margin: 0 0 0.25rem;
	padding-bottom: 0.75rem;
	border-bottom: 1px dashed var(--border);
	font-size: clamp(1.5rem, 3vw, 2rem);
}

.switches {
	display: flex;
	flex-direction: column;
	gap: 0.6rem;
}

.switch {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	font-weight: 600;
	cursor: pointer;
}

.switch input {
	width: 1.2rem;
	height: 1.2rem;
	accent-color: var(--accent);
}

.count {
	margin: 0;
}

.notice {
	margin: 0;
}
</style>
