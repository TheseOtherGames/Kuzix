<script setup lang="ts">
import AvatarIcon from '@/views/components/utils/image/AvatarIcon.vue';
import NameTag from '@/views/components/utils/badge/NameTag.vue';
import type { SpokenPlayerPublic } from '@/interfaces/Game/SpokenInterface';

defineProps<{ player: SpokenPlayerPublic | undefined; size?: 'sm' | 'lg' }>();
</script>

<template>
	<span v-if="player" class="player" :class="size ?? 'sm'">
		<span class="avatar" aria-hidden="true"><AvatarIcon :value="player.avatar" /></span>
		<NameTag :name="player.name" :look="player.avatar" />
	</span>
</template>

<style scoped>
.player {
	display: inline-flex;
	align-items: center;
	gap: 0.5em;
	min-width: 0;
}

.avatar {
	display: inline-flex;
	width: 2em;
	height: 2em;
	flex-shrink: 0;
}

.avatar :deep(svg) {
	width: 100%;
	height: 100%;
}

.lg {
	font-size: clamp(1.4rem, 3.5vw, 3rem);
}
</style>
