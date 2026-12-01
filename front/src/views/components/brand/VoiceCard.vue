<script setup lang="ts">
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseCard from '@/views/components/utils/card/BaseCard.vue';
import { t } from '@/i18n';

const RULES = [
	'brand.voice1',
	'brand.voice2',
	'brand.voice3',
	'brand.voice4',
] as const;
</script>

<template>
	<BaseCard accent="var(--color-2)">
		<h2>{{ t('brand.voice') }}</h2>
		<p class="muted">{{ t('brand.voiceText') }}</p>
		<ul class="rules">
			<li v-for="rule in RULES" :key="rule"><AppIcon name="check" /> {{ t(rule) }}</li>
		</ul>
	</BaseCard>
</template>

<style scoped>
h2 {
	margin-bottom: 0.3rem;
}

.muted {
	color: var(--text-muted);
}

.rules {
	display: grid;
	gap: 0.6rem;
	margin: 0.75rem 0 0;
	padding: 0;
	list-style: none;
}

.rules li {
	display: flex;
	gap: 0.5rem;
	align-items: baseline;
}
</style>
