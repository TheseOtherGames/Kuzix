<script setup lang="ts">
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import BaseModal from '@/views/components/utils/modal/BaseModal.vue';
import GameSettingsFields from '@/views/components/quiz/GameSettingsFields.vue';
import type { RevealMode } from '@/interfaces/Quiz/QuizInterface';
import { t } from '@/i18n';

const props = defineProps<{
	open: boolean;
	revealMode: RevealMode;
	countdown: number;
	/** Aloud mode only: null hides the option. */
	hideAnswers: boolean | null;
	rankingEvery: number;
}>();

type Settings = { revealMode: RevealMode; countdown: number; hideAnswers: boolean; rankingEvery: number };

const emit = defineEmits<{ close: []; change: [settings: Settings] }>();

// Every change is sent straight away; the server echoes it back through the host state.
const send = (change: Partial<Settings>): void => {
	emit('change', {
		revealMode: change.revealMode ?? props.revealMode,
		countdown: change.countdown ?? props.countdown,
		hideAnswers: change.hideAnswers ?? props.hideAnswers ?? false,
		rankingEvery: change.rankingEvery ?? props.rankingEvery,
	});
};
</script>

<template>
	<BaseModal :open="open" :title="t('host.settings')" @close="emit('close')">
		<div class="fields">
			<GameSettingsFields
				:reveal-mode="revealMode"
				:countdown="countdown"
				:ranking-every="rankingEvery"
				@update:reveal-mode="send({ revealMode: $event })"
				@update:countdown="send({ countdown: $event })"
				@update:ranking-every="send({ rankingEvery: $event })"
			/>
			<label v-if="hideAnswers !== null" class="option">
				<input type="checkbox" role="switch" :checked="hideAnswers" @change="send({ hideAnswers: ($event.target as HTMLInputElement).checked })" />
				<span>{{ t('aloud.hideAnswers') }}<span class="muted sub">{{ t('aloud.hideAnswersHint') }}</span></span>
			</label>
		</div>
		<p class="muted hint">{{ t('host.settingsHint') }}</p>
		<template #actions>
			<BaseButton @click="emit('close')">{{ t('common.close') }}</BaseButton>
		</template>
	</BaseModal>
</template>

<style scoped>
.fields {
	display: flex;
	flex-direction: column;
	gap: 1.25rem;
}

.fields :deep(.with-unit) {
	max-width: 10rem;
}

.option {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	cursor: pointer;
}

.sub {
	display: block;
	font-size: 0.85rem;
}

.hint {
	margin: 1rem 0 0;
	font-size: 0.9rem;
}
</style>
