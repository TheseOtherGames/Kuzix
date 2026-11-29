<script setup lang="ts">
import AppIcon from '@/views/components/utils/image/AppIcon.vue';

// The right answer on its own, for Right/Wrong judging (an open question: no options to pick from).
defineProps<{ label: string; text: string; projected?: boolean }>();
</script>

<template>
	<div class="answer-card" :class="{ projected }">
		<AppIcon class="icon" name="check" />
		<span class="label">{{ label }}</span>
		<strong class="text selectable">{{ text }}</strong>
	</div>
</template>

<style scoped>
.answer-card {
	display: grid;
	grid-template-columns: auto 1fr;
	align-items: center;
	gap: 0.15rem 0.75rem;
	padding: 0.9rem 1.2rem;
	border-radius: var(--radius);
	background: color-mix(in srgb, var(--success) 18%, var(--surface-2));
	box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--success) 55%, transparent);
}

.icon {
	grid-row: span 2;
	color: var(--success);
	font-size: 1.8rem;
}

.label {
	color: var(--text-muted);
	font-size: 0.8rem;
	font-weight: 600;
	letter-spacing: 0.06em;
	text-transform: uppercase;
}

.text {
	font-size: 1.3rem;
	overflow-wrap: anywhere;
}

.projected {
	padding: clamp(1rem, 2.5vh, 1.75rem) clamp(1.25rem, 3vw, 2.5rem);
	animation: pop-in 0.5s cubic-bezier(0.3, 1.6, 0.5, 1);
}

.projected .icon {
	font-size: clamp(2rem, 4vw, 3.5rem);
}

.projected .label {
	font-size: clamp(0.9rem, 1.6vw, 1.3rem);
}

.projected .text {
	font-size: clamp(1.6rem, 4vw, 3rem);
}

@keyframes pop-in {
	from {
		opacity: 0;
		transform: scale(0.6);
	}
}
</style>
