<script setup lang="ts">
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseModal from '@/views/components/utils/modal/BaseModal.vue';
import type { GameMode } from '@/interfaces/Quiz/QuizInterface';
import type { MessageKey } from '@/locales/en';
import { t } from '@/i18n';

defineProps<{ open: boolean }>();
const emit = defineEmits<{ close: []; pick: [mode: GameMode] }>();

const MODES: { mode: GameMode; icon: string }[] = [{ mode: 'phones', icon: 'phone' }, { mode: 'aloud', icon: 'players' }];
</script>

<template>
	<BaseModal :open="open" :title="t('mode.title')" @close="emit('close')">
		<div class="modes">
			<button v-for="option in MODES" :key="option.mode" type="button" class="mode" @click="emit('pick', option.mode)">
				<span class="icon"><AppIcon :name="option.icon" /></span>
				<strong>{{ t(`mode.${option.mode}` as MessageKey) }}</strong>
				<span class="muted">{{ t(`mode.${option.mode}Text` as MessageKey) }}</span>
			</button>
		</div>
	</BaseModal>
</template>

<style scoped>
.modes {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
	gap: 0.75rem;
}

.mode {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 0.5rem;
	padding: 1.25rem 1rem;
	border: 2px solid var(--border);
	border-radius: var(--radius);
	background: var(--surface-2);
	color: inherit;
	font: inherit;
	text-align: center;
	cursor: pointer;
	transition: border-color 0.15s, transform 0.15s;
}

.mode:hover,
.mode:focus-visible {
	border-color: var(--accent);
	transform: translateY(-0.1rem);
}

.icon {
	display: grid;
	place-items: center;
	width: 3rem;
	height: 3rem;
	border-radius: 50%;
	background: color-mix(in srgb, var(--accent) 16%, var(--surface));
	color: var(--accent-text);
	font-size: 1.6rem;
}
</style>
