<script setup lang="ts">
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseModal from '@/views/components/utils/modal/BaseModal.vue';
import type { RunMode } from '@/interfaces/Quiz/QuizInterface';
import { t } from '@/i18n';

defineProps<{ open: boolean }>();

const emit = defineEmits<{ close: []; pick: [mode: RunMode] }>();

const MODES: { mode: RunMode; icon: string; color: string }[] = [{ mode: 'players', icon: 'signal', color: 'var(--color-2)' }, { mode: 'spoken', icon: 'players', color: 'var(--color-6)' }];
</script>

<template>
	<BaseModal :open="open" :title="t('dash.openTitle')" @close="emit('close')">
		<div class="modes">
			<button v-for="option in MODES" :key="option.mode" type="button" class="mode" :style="{ '--mode-color': option.color }" @click="emit('pick', option.mode)">
				<span class="icon"><AppIcon :name="option.icon" /></span>
				<strong>{{ option.mode === 'players' ? t('dash.modePhones') : t('dash.modeSpoken') }}</strong>
				<span class="muted">{{ option.mode === 'players' ? t('dash.modePhonesHint') : t('dash.modeSpokenHint') }}</span>
			</button>
		</div>
	</BaseModal>
</template>

<style scoped>
.modes {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 1rem;
}

.mode {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 0.4rem;
	padding: 1.1rem;
	border: 2px solid var(--border);
	border-radius: var(--radius);
	background: var(--surface-2);
	text-align: left;
	cursor: pointer;
	transition: border-color 0.15s, transform 0.15s;
}

.mode:hover {
	border-color: var(--mode-color);
	transform: translateY(-0.1rem);
}

.mode strong {
	font-size: 1.15rem;
}

.mode .muted {
	font-size: 0.9rem;
}

.icon {
	display: grid;
	place-items: center;
	width: 2.6rem;
	height: 2.6rem;
	border-radius: 50%;
	background: color-mix(in srgb, var(--mode-color) 22%, transparent);
	color: var(--mode-color);
	font-size: 1.4rem;
}

@media (max-width: 560px) {
	.modes {
		grid-template-columns: 1fr;
	}
}
</style>
