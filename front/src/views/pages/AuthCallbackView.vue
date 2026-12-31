<script setup lang="ts">
import { t } from '@/i18n';
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { consumeOAuth, login } from '@/utils/Auth';
import { toast } from '@/utils/Toast';

const router = useRouter();

onMounted(async () => {
	const params = new URLSearchParams(location.hash.slice(1));
	const token = params.get('token');
	const redirect = consumeOAuth();
	if (token && redirect) {
		await login(token);
		toast.success(t('auth.loggedIn'));
		router.replace(redirect);
	} else {
		toast.error(params.get('error') ?? t('auth.loginFailed'));
		router.replace({ path: '/login', query: redirect && redirect !== '/' ? { redirect } : {} });
	}
});
</script>

<template>
	<p class="muted">{{ t('auth.loggingIn') }}</p>
</template>
