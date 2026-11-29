<script setup lang="ts">
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import { tp } from '@/i18n';

defineProps<{ count: number }>();
</script>

<template>
	<span class="status" :class="{ on: count > 0 }"><AppIcon name="monitor" /> {{ tp('spoken.projectors', count) }}</span>
</template>

<style scoped>
.status {
	display: inline-flex;
	align-items: center;
	gap: 0.4rem;
	color: var(--text-muted);
	font-size: 0.9rem;
	font-weight: 600;
}

.status::before {
	content: '';
	width: 0.6rem;
	height: 0.6rem;
	border-radius: 50%;
	background: var(--text-muted);
}

.status.on {
	color: var(--success);
}

.status.on::before {
	background: var(--success);
}
</style>
