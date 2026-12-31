<script setup lang="ts">
import { t } from '@/i18n';
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import BaseCard from '@/views/components/utils/card/BaseCard.vue';
import NicknameInput from '@/views/components/utils/form/NicknameInput.vue';
import OAuthProviders from '@/views/components/auth/OAuthProviders.vue';
import ConfirmationSent from '@/views/components/auth/ConfirmationSent.vue';
import { loginWithPassword, PASSWORD_PATTERN, register } from '@/utils/Auth';
import { toast } from '@/utils/Toast';

const route = useRoute();
const router = useRouter();
const isRegister = computed(() => route.meta.mode === 'register');
const form = reactive({ email: '', password: '', username: '' });
const loading = ref(false);
// Email a confirmation link went to; the card then shows ConfirmationSent instead of the form.
const confirmationSentTo = ref('');
watch(isRegister, () => {
	confirmationSentTo.value = '';
});
const redirect = computed(() => (typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/') ? route.query.redirect : '/'));

const submit = async (): Promise<void> => {
	loading.value = true;
	try {
		if (isRegister.value) {
			if (!(await register(form.email, form.password, form.username))) {
				confirmationSentTo.value = form.email;

				return;
			}
			toast.success(t('auth.welcome'));
		} else {
			await loginWithPassword(form.email, form.password);
			toast.success(t('auth.welcomeBack'));
		}
		router.push(redirect.value);
	} catch (error) {
		toast.error((error as Error).message);
	} finally {
		loading.value = false;
	}
};
</script>

<template>
	<BaseCard class="auth" :accent="confirmationSentTo ? 'var(--color-2)' : 'var(--accent)'">
		<ConfirmationSent v-if="confirmationSentTo" :email="confirmationSentTo" @back="confirmationSentTo = ''" />
		<template v-else>
			<h1>{{ isRegister ? t('common.createAccount') : t('common.logIn') }}</h1>
			<form class="form" @submit.prevent="submit">
				<NicknameInput v-if="isRegister" v-model="form.username" :label="t('auth.username')" minlength="3" autocomplete="nickname" />
				<label>
					{{ t('auth.email') }}
					<input v-model="form.email" type="email" required autocomplete="email" />
				</label>
				<label>
					{{ t('auth.password') }}
					<input
						v-model="form.password"
						type="password"
						:minlength="isRegister ? 8 : undefined"
						:pattern="isRegister ? PASSWORD_PATTERN : undefined"
						:title="isRegister ? t('auth.passwordRules') : undefined"
						required
						:autocomplete="isRegister ? 'new-password' : 'current-password'"
					/>
					<small v-if="isRegister" class="muted">{{ t('auth.passwordRules') }}</small>
				</label>
				<BaseButton type="submit" block size="lg" :loading="loading">
					{{ isRegister ? t('auth.signUp') : t('common.logIn') }}
				</BaseButton>
			</form>

			<OAuthProviders :redirect="redirect" />

			<p class="switch muted">
				<template v-if="isRegister">
					{{ t('auth.haveAccount') }} <RouterLink :to="{ path: '/login', query: route.query }">{{ t('common.logIn') }}</RouterLink>
				</template>
				<template v-else>
					{{ t('auth.newHere') }} <RouterLink :to="{ path: '/register', query: route.query }">{{ t('common.createAccount') }}</RouterLink>
				</template>
			</p>
		</template>
	</BaseCard>
</template>

<style scoped>
.auth {
	max-width: 26rem;
	margin: clamp(0rem, 4vw, 3rem) auto 0;
}

.form {
	display: flex;
	flex-direction: column;
	gap: 1rem;
}

.switch {
	margin: 1.5rem 0 0;
	text-align: center;
}
</style>
