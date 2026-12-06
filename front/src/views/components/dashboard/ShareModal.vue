<script setup lang="ts">
import { computed } from 'vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import BaseModal from '@/views/components/utils/modal/BaseModal.vue';
import QrCode from '@/views/components/utils/image/QrCode.vue';
import type { QuizSummary } from '@/interfaces/Quiz/QuizInterface';
import { t } from '@/i18n';
import { copyText } from '@/utils/Clipboard';

// A quiz shares its join code (only while open), a form the link to fill it.
const props = defineProps<{ quiz: QuizSummary | null }>();
const emit = defineEmits<{ close: [] }>();

const isForm = computed(() => props.quiz?.kind === 'form');
const link = computed(() => {
	if (isForm.value) {
		return `${location.origin}/forms/${props.quiz!.uid}`;
	}

	return props.quiz?.code ? `${location.origin}/play/${props.quiz.code}` : '';
});

const copyLink = (): Promise<boolean> => copyText(link.value, t('dash.linkCopied'));
</script>

<template>
	<BaseModal :open="Boolean(link)" :title="t(isForm ? 'form.shareTitle' : 'dash.shareTitle')" @close="emit('close')">
		<template v-if="isForm">
			<p class="muted">{{ t('form.shareText') }}</p>
			<QrCode class="qr" :value="link" :label="t('form.shareTitle')" />
		</template>
		<template v-else>
			<p class="muted">{{ t('dash.shareCode') }}</p>
			<p class="big-code selectable">{{ quiz?.code }}</p>
		</template>
		<input :value="link" readonly :aria-label="t('dash.shareLink')" @focus="($event.target as HTMLInputElement).select()" />
		<template #actions>
			<BaseButton variant="ghost" @click="emit('close')">{{ t('common.close') }}</BaseButton>
			<BaseButton @click="copyLink">{{ t('dash.copyLink') }}</BaseButton>
		</template>
	</BaseModal>
</template>

<style scoped>
.qr {
	width: min(14rem, 70%);
	margin: 0.5rem auto 1rem;
}

.big-code {
	width: fit-content;
	margin: 0.5rem auto 1rem;
	padding: 0.3rem 1.2rem;
	border-radius: var(--radius);
	background: var(--color-3);
	box-shadow: 0 0.3rem 0 color-mix(in srgb, var(--color-3) 55%, black);
	color: #1e2230;
	font-family: var(--font-mono);
	font-size: clamp(2rem, 9vw, 3rem);
	font-weight: 700;
	letter-spacing: 0.12em;
	text-align: center;
}
</style>
