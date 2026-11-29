<script setup lang="ts">
import { computed } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import BaseModal from '@/views/components/utils/modal/BaseModal.vue';
import SpokenAnswers from '@/views/components/spoken/SpokenAnswers.vue';
import type { AttemptVerdict, SpokenHistoryEntry, SpokenJudging, SpokenPlayerPublic } from '@/interfaces/Game/SpokenInterface';
import type { AnswerTileState } from '@/views/components/game/AnswerTile.vue';
import { t } from '@/i18n';
import { playerOf } from '@/utils/Spoken';

// Re-judges a past attempt the same way it was judged: pick the option again, or flip right / wrong.
const props = defineProps<{
	target: { entry: SpokenHistoryEntry; rebound: boolean } | null;
	players: SpokenPlayerPublic[];
	judging: SpokenJudging;
}>();

const emit = defineEmits<{ close: []; fix: [verdict: { answer?: number | null; correct?: boolean }] }>();

const verdict = computed((): AttemptVerdict | null => (props.target ? (props.target.rebound ? props.target.entry.rebound : props.target.entry.main) : null));
const playerName = computed(() => playerOf(props.players, verdict.value?.playerId)?.name ?? '');
const states = computed((): AnswerTileState[] => (props.target?.entry.answers ?? []).map((_, index) => {
	if (props.target!.entry.correct.includes(index)) {
		return 'correct';
	}

	return verdict.value?.answer === index ? 'selected' : 'idle';
}));
</script>

<template>
	<BaseModal :open="Boolean(target)" :title="t('spoken.fixTitle', { player: playerName })" wide @close="emit('close')">
		<template v-if="target && verdict">
			<p class="question">{{ target.entry.text }}</p>
			<p class="muted">{{ t('spoken.fixText') }}</p>
			<template v-if="judging === 'choice'">
				<SpokenAnswers :texts="target.entry.answers" :states="states" selectable @select="emit('fix', { answer: $event })" />
			</template>
		</template>
		<template #actions>
			<template v-if="judging === 'choice'">
				<BaseButton variant="secondary" @click="emit('fix', { answer: null })"><AppIcon name="cross" /> {{ t('spoken.noAnswer') }}</BaseButton>
			</template>
			<template v-else>
				<BaseButton variant="success" :disabled="verdict?.correct" @click="emit('fix', { correct: true })"><AppIcon name="check" /> {{ t('spoken.right') }}</BaseButton>
				<BaseButton variant="danger" :disabled="verdict?.correct === false" @click="emit('fix', { correct: false })"><AppIcon name="cross" /> {{ t('spoken.wrong') }}</BaseButton>
			</template>
			<BaseButton variant="ghost" @click="emit('close')">{{ t('common.cancel') }}</BaseButton>
		</template>
	</BaseModal>
</template>

<style scoped>
.question {
	font-size: 1.15rem;
	font-weight: 600;
}
</style>
