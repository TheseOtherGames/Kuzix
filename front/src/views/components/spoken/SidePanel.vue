<script setup lang="ts">
import AppIcon from '@/views/components/utils/image/AppIcon.vue';

// A titled box of the console's side column.
defineProps<{ icon: string; title: string }>();
</script>

<template>
	<section class="panel">
		<h2><AppIcon :name="icon" /> {{ title }}</h2>
		<slot />
	</section>
</template>

<style scoped>
.panel {
	display: flex;
	flex-direction: column;
	gap: 0.6rem;
	padding: 1rem;
	border: 1px solid var(--border);
	border-radius: var(--radius);
	background: color-mix(in srgb, var(--surface) 90%, transparent);
}

h2 {
	display: flex;
	align-items: center;
	gap: 0.4rem;
	margin: 0;
	font-size: 1.05rem;
}
</style>
