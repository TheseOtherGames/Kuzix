<script setup lang="ts">
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import BaseModal from '@/views/components/utils/modal/BaseModal.vue';
import QrCode from '@/views/components/utils/image/QrCode.vue';
import { t, tp } from '@/i18n';

// hint: what a remote does on this page (the out-loud console has its own wording).
defineProps<{ open: boolean; remotesCount: number; hint?: string }>();
const emit = defineEmits<{ close: [] }>();

// Same page: the server makes any extra device of the owner a remote.
const hostLink = location.href;
</script>

<template>
	<BaseModal :open="open" :title="t('remote.title')" @close="emit('close')">
		<p>{{ hint ?? t('remote.hint') }}</p>
		<QrCode class="qr" :value="hostLink" :label="t('remote.title')" />
		<p class="muted">{{ remotesCount ? tp('remote.connected', remotesCount) : t('remote.none') }}</p>
		<template #actions>
			<BaseButton @click="emit('close')">{{ t('common.close') }}</BaseButton>
		</template>
	</BaseModal>
</template>

<style scoped>
.qr {
	width: min(14rem, 70vw);
	margin: 1rem auto;
}
</style>
