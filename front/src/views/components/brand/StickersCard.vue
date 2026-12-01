<script setup lang="ts">
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import AvatarIcon from '@/views/components/utils/image/AvatarIcon.vue';
import BaseCard from '@/views/components/utils/card/BaseCard.vue';
import { AVATAR_BASES } from '@/utils/Avatars';
import { t } from '@/i18n';

const ICONS = [
	'trophy',
	'crown',
	'sparkles',
	'heart',
	'paper-plane',
	'dice',
	'wand',
	'medal-gold',
];
const AVATARS = [
	'fox',
	'robot',
	'panda',
	'donut',
	'alien',
	'unicorn',
];
</script>

<template>
	<BaseCard accent="var(--color-1)">
		<h2>{{ t('brand.stickers') }}</h2>
		<p class="muted">{{ t('brand.stickersText') }}</p>
		<div class="row">
			<AppIcon v-for="icon in ICONS" :key="icon" :name="icon" class="sticker" />
		</div>
		<h3>{{ t('brand.avatars') }}</h3>
		<p class="muted">{{ t('brand.avatarsText', { count: AVATAR_BASES.length }) }}</p>
		<div class="row">
			<span v-for="avatar in AVATARS" :key="avatar" class="sticker avatar"><AvatarIcon :value="avatar" /></span>
		</div>
	</BaseCard>
</template>

<style scoped>
h2 {
	margin-bottom: 0.3rem;
}

h3 {
	margin: 1.25rem 0 0.3rem;
	font-size: 1rem;
	color: var(--text-muted);
	text-transform: uppercase;
	letter-spacing: 0.05em;
}

.muted {
	color: var(--text-muted);
}

.row {
	display: flex;
	flex-wrap: wrap;
	gap: 0.75rem;
	margin-top: 0.75rem;
}

.sticker {
	width: 3rem;
	height: 3rem;
	filter: drop-shadow(0 3px 0 rgba(0, 0, 0, 0.2));
}

.avatar {
	font-size: 2.6rem;
	width: auto;
	height: auto;
}
</style>
