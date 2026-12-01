<script setup lang="ts">
import { ref, useId } from 'vue';
import { t } from '@/i18n';

// The default slot replaces the "i" with a custom trigger (e.g. RoleBadge), `label` is then its aria-label.
defineProps<{ text: string; label?: string }>();
// Click or Enter on the trigger, for a tip that is also a link (RoleBadge opens the roles page).
const emit = defineEmits<{ activate: [] }>();

const MARGIN_PX = 8;
const id = useId();
const icon = ref<HTMLElement | null>(null);
const bubble = ref<HTMLElement | null>(null);

// The bubble is a popover: it lives in the top layer, so no scrolling container (modal, panel) can clip it
// or grow a scrollbar because of it. We place it next to the icon and keep it inside the viewport.
const show = (): void => {
	const popover = bubble.value;
	if (!popover || !icon.value || popover.matches(':popover-open')) {
		return;
	}
	popover.showPopover();
	const anchor = icon.value.getBoundingClientRect();
	const box = popover.getBoundingClientRect();
	const left = Math.min(Math.max(MARGIN_PX, anchor.left - MARGIN_PX), innerWidth - box.width - MARGIN_PX);
	const below = anchor.bottom + MARGIN_PX;
	const top = below + box.height > innerHeight - MARGIN_PX ? anchor.top - box.height - MARGIN_PX : below;
	popover.style.left = `${Math.max(MARGIN_PX, left)}px`;
	popover.style.top = `${Math.max(MARGIN_PX, top)}px`;
};

const hide = (): void => {
	if (bubble.value?.matches(':popover-open')) {
		bubble.value.hidePopover();
	}
};
</script>

<template>
	<!-- A span, not a button: inside a <label> a button would steal the label from its input.
	     click.prevent stops the label from focusing its input when the icon is tapped. -->
	<span class="info-tip" @mouseenter="show" @mouseleave="hide">
		<span
			ref="icon"
			:class="$slots.default ? 'trigger' : 'icon'"
			role="button"
			tabindex="0"
			:aria-label="label ?? t('common.moreInfo')"
			:aria-describedby="id"
			@click.prevent="show(); emit('activate')"
			@focus="show"
			@blur="hide"
			@keydown.esc="hide"
			@keydown.enter="emit('activate')"
		><slot>i</slot></span>
		<span :id="id" ref="bubble" popover="manual" role="tooltip" class="bubble">{{ text }}</span>
	</span>
</template>

<style scoped>
.info-tip {
	display: inline-flex;
	flex-shrink: 0; /* in a flex row with long text it would squash into an oval and push the "i" off-centre */
	vertical-align: middle;
	margin-left: 0.35rem;
	/* The icon and its bubble inherit text styles from wherever the tip sits (e.g. uppercase labels): reset them. */
	letter-spacing: normal;
	text-transform: none;
}

.icon {
	display: grid;
	place-items: center;
	width: 1.2rem;
	height: 1.2rem;
	border-radius: 50%;
	background: var(--surface-2);
	box-shadow: inset 0 0 0 2px var(--border);
	color: var(--text-muted);
	font-size: 0.8rem;
	font-style: italic;
	font-weight: 700;
	line-height: 1;
	cursor: help;
	transition: background 0.15s, color 0.15s, transform 0.15s;
}

.trigger {
	display: inline-flex;
	cursor: help;
}

.info-tip:hover .icon,
.icon:focus-visible {
	background: var(--color-2);
	color: var(--on-color);
	transform: scale(1.15);
}

/* Reset the UA popover box (centred, bordered) and style it as a tooltip. */
.bubble {
	position: fixed;
	inset: auto;
	width: max-content;
	max-width: min(18rem, calc(100vw - 1rem));
	margin: 0;
	padding: 0.6rem 0.8rem;
	border: none;
	border-radius: var(--radius-sm);
	background: var(--text);
	color: var(--bg);
	box-shadow: var(--shadow);
	font-size: 0.85rem;
	font-style: normal;
	font-weight: 400;
	line-height: 1.4;
	letter-spacing: normal;
	text-transform: none;
	white-space: pre-line;
	pointer-events: none;
}

.bubble:popover-open {
	animation: tip-in 0.15s ease-out;
}

@keyframes tip-in {
	from {
		opacity: 0;
		transform: translateY(-0.25rem);
	}
}
</style>
