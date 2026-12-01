<script setup lang="ts">
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import BaseCard from '@/views/components/utils/card/BaseCard.vue';
import { t } from '@/i18n';

const TIPS = ['brand.socialTip1', 'brand.socialTip2', 'brand.socialTip3'] as const;
</script>

<template>
	<BaseCard accent="var(--color-6)">
		<h2>{{ t('brand.social') }}</h2>
		<p class="muted">{{ t('brand.socialText') }}</p>
		<div class="social">
			<img src="/og-image.png" width="1200" height="630" :alt="t('brand.socialAlt')" loading="lazy" />
			<div>
				<ul class="tips">
					<li v-for="tip in TIPS" :key="tip"><AppIcon name="check" /> {{ t(tip) }}</li>
				</ul>
				<BaseButton variant="tool" href="/og-image.png" download="kuzix-social.png">
					<AppIcon name="download" /> {{ t('brand.dlSocial') }}
				</BaseButton>
			</div>
		</div>
	</BaseCard>
</template>

<style scoped>
h2 {
	margin-bottom: 0.3rem;
}

.muted {
	color: var(--text-muted);
}

.social {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
	gap: 1.25rem;
	align-items: center;
	margin-top: 1rem;
}

img {
	width: 100%;
	height: auto;
	border-radius: var(--radius-sm);
	border: 1px solid var(--border);
}

.tips {
	display: grid;
	gap: 0.6rem;
	margin: 0 0 1rem;
	padding: 0;
	list-style: none;
}

.tips li {
	display: flex;
	gap: 0.5rem;
	align-items: baseline;
}
</style>
