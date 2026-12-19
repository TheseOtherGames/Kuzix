<script setup lang="ts">
// Reveal mode + countdown + full-screen ranking, shared by the quiz editor and the host's live settings popup.
import InfoTip from '@/views/components/utils/tooltip/InfoTip.vue';
import UnitInput from '@/views/components/utils/form/UnitInput.vue';
import type { RevealMode } from '@/interfaces/Quiz/QuizInterface';
import { t } from '@/i18n';

const revealMode = defineModel<RevealMode>('revealMode', { required: true });
const countdown = defineModel<number>('countdown', { required: true });
const rankingEvery = defineModel<number>('rankingEvery', { required: true });

// Same bounds as the server (quiz.service.ts).
const MAX_COUNTDOWN = 10;
const MAX_RANKING_EVERY = 50;

// Out-of-range or empty input snaps back to the current value instead of being kept.
const models = { countdown, rankingEvery };
const onIntChange = (event: Event, max: number, name: keyof typeof models): void => {
	const model = models[name];
	const input = event.target as HTMLInputElement;
	const value = Number(input.value);
	if (input.value !== '' && Number.isInteger(value) && value >= 0 && value <= max) {
		model.value = value;
	} else {
		input.value = String(model.value);
	}
};
</script>

<template>
	<fieldset class="reveal">
		<legend>{{ t('editor.reveal') }}<InfoTip :text="t('editor.revealInfo')" /></legend>
		<label class="option">
			<input v-model="revealMode" type="radio" value="question" />
			{{ t('editor.revealQuestion') }}
		</label>
		<label class="option">
			<input v-model="revealMode" type="radio" value="end" />
			{{ t('editor.revealEnd') }}
		</label>
	</fieldset>
	<label>
		{{ t('editor.countdown') }}<InfoTip :text="t('editor.countdownInfo')" />
		<UnitInput unit="s" min="0" :max="MAX_COUNTDOWN" :model-value="countdown" required @change="onIntChange($event, MAX_COUNTDOWN, 'countdown')" />
	</label>
	<!-- Scores hidden until the end: no ranking to show between questions. -->
	<label v-if="revealMode === 'question'">
		{{ t('host.rankingEvery') }}<InfoTip :text="t('host.rankingEveryInfo')" />
		<UnitInput class="ranking-every" :unit="t('host.rankingEveryUnit')" min="0" :max="MAX_RANKING_EVERY" :model-value="rankingEvery" required @change="onIntChange($event, MAX_RANKING_EVERY, 'rankingEvery')" />
	</label>
</template>

<style scoped>
.ranking-every :deep(input) {
	padding-right: 6rem;
}

.reveal {
	display: flex;
	flex-direction: column;
	gap: 0.5rem;
	margin: 0;
	padding: 0;
	border: none;
}

.reveal legend {
	margin-bottom: 0.5rem;
	font-weight: 500;
}

.option {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	font-weight: 400;
	cursor: pointer;
}
</style>
