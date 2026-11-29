<script setup lang="ts">
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseCard from '@/views/components/utils/card/BaseCard.vue';
import IconHeading from '@/views/components/utils/text/IconHeading.vue';
import { DECOR_PARTS, decorOn } from '@/utils/Decor';
import { t } from '@/i18n';
</script>

<template>
	<BaseCard accent="var(--color-4)">
		<IconHeading id="setting-decor" icon="sparkles" :title="t('settings.decor')" :text="t('settings.decorInfo')" tint="var(--color-4)" level="h2" />
		<div class="options" role="group" aria-labelledby="setting-decor">
			<label v-for="{ part, icon } in DECOR_PARTS" :key="part" class="option" :class="{ on: decorOn[part] }">
				<input v-model="decorOn[part]" type="checkbox" role="switch" />
				<span class="icon"><AppIcon :name="icon" /></span>
				<span class="text">
					<span class="label">{{ t(`decor.${part}`) }}</span>
					<span class="hint">{{ t(`decor.${part}Hint`) }}</span>
				</span>
				<span class="switch" aria-hidden="true"></span>
			</label>
		</div>
	</BaseCard>
</template>

<style scoped>
.options {
	display: flex;
	flex-direction: column;
	gap: 0.6rem;
}

.option {
	position: relative;
	display: flex;
	align-items: center;
	gap: 0.8rem;
	padding: 0.7rem 0.9rem;
	border: 2px solid var(--border);
	border-radius: var(--radius-sm);
	background: var(--surface-2);
	cursor: pointer;
	transition: transform 0.15s, border-color 0.15s, background 0.15s;
}

.option:hover {
	transform: translateY(-0.15rem);
	border-color: color-mix(in srgb, var(--accent-line) 60%, var(--border));
}

.option:focus-within {
	outline: 3px solid var(--focus-ring);
	outline-offset: 2px;
}

.option.on {
	border-color: var(--accent-line);
	background: color-mix(in srgb, var(--color-5) 12%, var(--surface));
}

.option input {
	position: absolute;
	opacity: 0;
}

.icon {
	font-size: 1.6rem;
	line-height: 1;
	transition: opacity 0.15s;
}

.option:not(.on) .icon {
	opacity: 0.45;
}

.text {
	display: flex;
	flex-direction: column;
	min-width: 0;
}

.label {
	font-weight: 600;
}

.hint {
	color: var(--text-muted);
	font-size: 0.85rem;
}

/* On/off switch: a track with a knob that slides right when on. */
.switch {
	position: relative;
	flex-shrink: 0;
	width: 2.6rem;
	height: 1.5rem;
	margin-left: auto;
	border-radius: 999px;
	background: color-mix(in srgb, var(--text-muted) 45%, transparent);
	transition: background 0.2s;
}

.switch::after {
	content: '';
	position: absolute;
	top: 0.2rem;
	left: 0.2rem;
	width: 1.1rem;
	height: 1.1rem;
	border-radius: 50%;
	background: white;
	box-shadow: 0 0.1rem 0.2rem rgba(0, 0, 0, 0.3);
	transition: translate 0.2s cubic-bezier(0.3, 1.6, 0.5, 1);
}

.on .switch {
	background: var(--accent);
}

.on .switch::after {
	translate: 1.1rem 0;
}
</style>
