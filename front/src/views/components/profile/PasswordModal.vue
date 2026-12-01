<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import BaseModal from '@/views/components/utils/modal/BaseModal.vue';
import { PASSWORD_PATTERN } from '@/utils/Auth';
import { t } from '@/i18n';

const props = defineProps<{ open: boolean; loading: boolean }>();
const emit = defineEmits<{ close: []; save: [currentPassword: string, newPassword: string] }>();

const form = reactive({ current: '', next: '', confirm: '' });

watch(() => props.open, () => {
	Object.assign(form, { current: '', next: '', confirm: '' });
});

const confirmInput = ref<HTMLInputElement | null>(null);

watch(() => [form.next, form.confirm], () => {
	confirmInput.value?.setCustomValidity(form.confirm === form.next ? '' : t('profile.passwordMismatch'));
});
</script>

<template>
	<BaseModal :open="open" :title="t('profile.changePassword')" @close="emit('close')">
		<form id="password-form" class="form" @submit.prevent="emit('save', form.current, form.next)">
			<label>
				{{ t('profile.currentPassword') }}
				<input v-model="form.current" type="password" required autocomplete="current-password" />
			</label>
			<label>
				{{ t('profile.newPassword') }}
				<input
					v-model="form.next"
					type="password"
					minlength="8"
					maxlength="200"
					:pattern="PASSWORD_PATTERN"
					:title="t('auth.passwordRules')"
					required
					autocomplete="new-password"
				/>
				<small class="muted">{{ t('auth.passwordRules') }}</small>
			</label>
			<label>
				{{ t('profile.confirmPassword') }}
				<input ref="confirmInput" v-model="form.confirm" type="password" required autocomplete="new-password" />
			</label>
		</form>
		<template #actions>
			<BaseButton variant="ghost" @click="emit('close')">{{ t('common.cancel') }}</BaseButton>
			<BaseButton type="submit" form="password-form" :loading="loading"><AppIcon name="lock" /> {{ t('common.save') }}</BaseButton>
		</template>
	</BaseModal>
</template>

<style scoped>
.form {
	display: flex;
	flex-direction: column;
	gap: 1rem;
}
</style>
