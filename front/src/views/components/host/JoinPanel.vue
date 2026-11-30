<script setup lang="ts">
import { computed, ref } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import QrCode from '@/views/components/utils/image/QrCode.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import { t } from '@/i18n';
import { copyText } from '@/utils/Clipboard';
import { toast } from '@/utils/Toast';

// How to join (link, code, QR, share): the lobby's join panel and the in-game join modal.
const props = defineProps<{ title: string; code: string }>();
const emit = defineEmits<{ recode: [] }>();

const joinLink = computed(() => `${location.origin}/play/${props.code}`);
// The home page has the code form, so the bare host is all players need to type.
const joinLinkShort = location.host;

const codeCopied = ref(false);
const copyCode = async (): Promise<void> => {
	if (await copyText(props.code, t('host.codeCopied'))) {
		codeCopied.value = true;
		setTimeout(() => (codeCopied.value = false), 1500);
	}
};

// Native share sheet on phones/tablets, clipboard elsewhere.
const shareLink = async (): Promise<void> => {
	try {
		if (navigator.share) {
			await navigator.share({ title: props.title, url: joinLink.value });

			return;
		}
		await copyText(joinLink.value, t('dash.linkCopied'));
	} catch (error) {
		if ((error as Error).name !== 'AbortError') {
			toast.error((error as Error).message);
		}
	}
};
</script>

<template>
	<div class="join-panel">
		<ol class="steps">
			<li class="step">
				<span class="num" aria-hidden="true">1</span>
				<div class="step-body">
					<p class="step-label">{{ t('host.step.link') }}</p>
					<p class="link selectable">{{ joinLinkShort }}</p>
				</div>
			</li>
			<li class="step">
				<span class="num" aria-hidden="true">2</span>
				<div class="step-body">
					<p class="step-label">{{ t('host.step.code') }}</p>
					<p class="code">
						<span class="selectable">{{ code }}</span>
						<button type="button" :class="['copy-code', { done: codeCopied }]" :aria-label="t('host.copyCode')" :data-tip="codeCopied ? t('host.codeCopied') : t('host.copyCode')" @click="copyCode"><AppIcon :name="codeCopied ? 'check' : 'clipboard'" /></button>
					</p>
				</div>
			</li>
			<li class="step">
				<span class="num" aria-hidden="true">3</span>
				<div class="step-body">
					<p class="step-label">{{ t('host.step.scan') }}</p>
					<QrCode class="qr" :value="joinLink" :label="t('host.qrCode')" />
				</div>
			</li>
		</ol>
		<div class="join-actions">
			<BaseButton size="sm" variant="secondary" @click="shareLink"><AppIcon name="link" /> {{ t('host.share') }}</BaseButton>
			<BaseButton size="sm" variant="ghost" @click="emit('recode')"><AppIcon name="refresh" /> {{ t('dash.newCode') }}</BaseButton>
		</div>
	</div>
</template>

<style scoped>
.join-panel {
	display: flex;
	flex: 1;
	flex-direction: column;
	gap: clamp(0.75rem, 2vh, 1.5rem);
}

.steps {
	display: flex;
	flex-direction: column;
	gap: clamp(0.75rem, 2.2vh, 1.75rem);
	margin: 0;
	padding: 0;
	list-style: none;
}

.step {
	display: flex;
	align-items: flex-start;
	gap: 0.8rem;
}

.num {
	display: grid;
	flex-shrink: 0;
	place-items: center;
	width: 1.8em;
	height: 1.8em;
	border-radius: 50%;
	background: var(--accent);
	box-shadow: 0 0.15rem 0 color-mix(in srgb, var(--accent) 55%, black);
	color: var(--on-accent);
	font-size: clamp(0.95rem, 1.5vw, 1.3rem);
	font-weight: 700;
}

.step-body {
	display: flex;
	flex-direction: column;
	gap: 0.4rem;
	min-width: 0;
}

.step-label {
	margin: 0;
	color: var(--text-muted);
	font-size: clamp(0.95rem, 1.5vw, 1.3rem);
	font-weight: 600;
	line-height: 1.8;
}

.link {
	margin: 0;
	font-size: clamp(1.3rem, 2.4vw, 2.2rem);
	font-weight: 700;
	line-height: 1.1;
	overflow-wrap: anywhere;
}

.code {
	display: inline-flex;
	align-items: center;
	align-self: flex-start;
	gap: 0.15em;
	margin: 0;
	padding: 0.12em 0.35em;
	border-radius: var(--radius);
	background: var(--color-3);
	box-shadow: 0 0.35rem 0 color-mix(in srgb, var(--color-3) 55%, black);
	color: #1e2230;
	font-family: var(--font-mono);
	font-size: clamp(2.4rem, min(4.6vw, 9vh), 5.5rem);
	font-weight: 700;
	line-height: 1;
	letter-spacing: 0.08em;
}

.copy-code {
	--tile: color-mix(in srgb, var(--color-3) 80%, white);
	display: grid;
	place-items: center;
	margin-left: 0.2em;
	padding: 0.35em;
	border: 0.06em solid color-mix(in srgb, var(--color-3) 55%, black);
	border-radius: var(--radius-sm);
	background: var(--tile);
	box-shadow: 0 0.12em 0 color-mix(in srgb, var(--color-3) 55%, black);
	color: inherit;
	font-size: 0.32em;
	letter-spacing: 0;
	cursor: pointer;
	transition: transform 0.12s, box-shadow 0.12s, background 0.2s;
}

.copy-code::before {
	/* The tooltip would inherit the code's mono font. */
	font-family: var(--font);
}

.copy-code:hover {
	--tile: white;
	transform: translateY(-0.04em);
	box-shadow: 0 0.16em 0 color-mix(in srgb, var(--color-3) 55%, black);
}

/* Tilt the icon, not the button, so the tooltip stays straight. */
.copy-code :deep(svg) {
	transition: rotate 0.12s;
}

.copy-code:hover :deep(svg) {
	rotate: -8deg;
}

.copy-code:active {
	transform: translateY(0.1em);
	box-shadow: 0 0.02em 0 color-mix(in srgb, var(--color-3) 55%, black);
}

.copy-code.done {
	--tile: color-mix(in srgb, var(--color-4) 70%, white);
	border-color: color-mix(in srgb, var(--color-4) 55%, black);
	box-shadow: 0 0.12em 0 color-mix(in srgb, var(--color-4) 55%, black);
}

.qr {
	width: clamp(8rem, min(16vw, 30vh), 20rem);
}

.join-actions {
	display: flex;
	flex-wrap: wrap;
	gap: 0.5rem;
	margin-top: auto;
}

@media (max-width: 860px) {
	.join-panel {
		align-items: center;
		text-align: center;
	}

	.step {
		flex-direction: column;
		align-items: center;
		gap: 0.4rem;
	}

	.step-body {
		align-items: center;
	}

	.code {
		align-self: center;
	}

	.join-actions {
		justify-content: center;
	}
}
</style>
