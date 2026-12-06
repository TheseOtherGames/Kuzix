<script setup lang="ts">
// Question picture (optional unless `required`): drop or pick a file, compressed in the browser then uploaded (utils/Images.ts).
import { ref } from 'vue';
import { MAX_GIF_BYTES, MAX_IMAGE_BYTES, imageUrl, uploadImage } from '@/utils/Images';
import { toast } from '@/utils/Toast';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import FileDropZone from '@/views/components/utils/form/FileDropZone.vue';
import InfoTip from '@/views/components/utils/tooltip/InfoTip.vue';
import { t } from '@/i18n';

const image = defineModel<string | null | undefined>({ required: true });
// Pin questions: no "optional", no Remove (Replace only), and the hint says players see it.
defineProps<{ required?: boolean }>();

const uploading = ref(false);
const dragging = ref(false);
const input = ref<HTMLInputElement | null>(null);

const upload = async (file: File | undefined): Promise<void> => {
	if (!file || uploading.value) {
		return;
	}
	uploading.value = true;
	try {
		image.value = await uploadImage(file);
	} catch (error) {
		toast.error((error as Error).message);
	} finally {
		uploading.value = false;
	}
};

const pick = (event: Event): void => {
	const target = event.target as HTMLInputElement;
	const file = target.files?.[0];
	target.value = '';
	upload(file);
};

const drop = (event: DragEvent): void => {
	dragging.value = false;
	upload(event.dataTransfer?.files[0]);
};
</script>

<template>
	<div class="image-field">
		<span class="label">
			{{ required ? t('img.labelRequired') : t('img.label') }}<span v-if="required" class="required" aria-hidden="true">*</span>
			<InfoTip :text="required ? t('img.infoRequired') : t('img.info')" />
		</span>
		<p v-if="uploading" class="uploading muted" role="status"><AppIcon name="upload" /> {{ t('img.uploading') }}</p>
		<figure
			v-else-if="image"
			class="preview"
			:class="{ dragging }"
			@dragover.prevent="dragging = true"
			@dragleave="dragging = false"
			@drop.prevent="drop"
		>
			<img :src="imageUrl(image)" :alt="t('img.alt')" />
			<figcaption class="actions">
				<BaseButton variant="tool" size="sm" @click="input?.click()"><AppIcon name="refresh" /> {{ t('img.replace') }}</BaseButton>
				<BaseButton v-if="!required" variant="tool-danger" size="sm" @click="image = null"><AppIcon name="trash" /> {{ t('img.remove') }}</BaseButton>
			</figcaption>
			<input ref="input" type="file" accept="image/*" hidden @change="pick" />
		</figure>
		<FileDropZone v-else :class="{ missing: required }" accept="image/*" :label="t('img.add')" :hint="t('img.hint', { kb: MAX_IMAGE_BYTES / 1024, mb: MAX_GIF_BYTES / 1024 / 1024 })" @file="upload" />
	</div>
</template>

<style scoped>
.image-field {
	display: grid;
	gap: 0.4rem;
	margin-top: 1rem;
}

.label {
	font-weight: 600;
}

.required {
	margin-left: 0.15em;
	color: var(--danger);
}

.missing {
	outline: 2px dashed var(--danger);
	outline-offset: 2px;
	border-radius: var(--radius-sm);
}

.uploading {
	margin: 0;
	padding: 1rem;
	border: 2px dashed var(--border);
	border-radius: var(--radius-sm);
	text-align: center;
	animation: breathe 1.2s ease-in-out infinite alternate;
}

@keyframes breathe {
	to {
		opacity: 0.5;
	}
}

.preview {
	position: relative;
	display: grid;
	justify-items: center;
	gap: 0.5rem;
	margin: 0;
	padding: 0.6rem;
	border: 2px solid var(--border);
	border-radius: var(--radius-sm);
	background: var(--surface-2);
	transition: border-color 0.15s, background 0.15s;
}

.preview.dragging {
	border: 2px dashed var(--accent-line);
	background: color-mix(in srgb, var(--color-5) 10%, var(--surface-2));
}

/* Children ignore the pointer while dragging so dragleave doesn't fire when crossing them. */
.preview.dragging > * {
	pointer-events: none;
}

.preview img {
	max-width: 100%;
	max-height: 14rem;
	border-radius: var(--radius-sm);
	object-fit: contain;
}

.actions {
	display: flex;
	flex-wrap: wrap;
	justify-content: center;
	gap: 0.4rem;
}
</style>
