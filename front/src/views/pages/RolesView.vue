<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import BaseCard from '@/views/components/utils/card/BaseCard.vue';
import RoleInfoCard from '@/views/components/roles/RoleInfoCard.vue';
import type { RoleCatalog } from '@/interfaces/User/UserInterface';
import { api } from '@/utils/API';
import { auth } from '@/utils/Auth';
import { toast } from '@/utils/Toast';
import { t } from '@/i18n';

const route = useRoute();
const catalog = ref<RoleCatalog | null>(null);

// ?role=<name> comes from a clicked RoleBadge: bring that card into view.
const focusRole = async (): Promise<void> => {
	await nextTick();
	document.querySelector('.role-card.active')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
};

onMounted(async () => {
	try {
		catalog.value = await api<RoleCatalog>('/users/roles');
		focusRole();
	} catch (error) {
		toast.error((error as Error).message);
	}
});

watch(() => route.query.role, focusRole);
</script>

<template>
	<div class="roles-page">
		<header class="top">
			<h1>{{ t('roles.page.title') }}</h1>
			<p class="muted">{{ t('roles.cardText') }}</p>
			<p class="muted">{{ t('roles.page.roleText') }}</p>
		</header>

		<p v-if="!catalog" class="muted">{{ t('common.loading') }}</p>

		<template v-else>
			<div class="grid">
				<RoleInfoCard :role="null" :plan="catalog.plan" :mine="!!auth.user && !auth.user.role" />
				<RoleInfoCard
					v-for="(role, index) in catalog.roles"
					:key="role.name"
					:role="role"
					:plan="catalog.plan"
					:mine="auth.user?.role?.name === role.name"
					:active="route.query.role === role.name"
					:style="{ animationDelay: `${(index + 1) * 60}ms` }"
				/>
			</div>
			<BaseCard v-if="!catalog.roles.length" class="empty">
				<p>{{ t('roles.page.empty') }}</p>
			</BaseCard>
		</template>
	</div>
</template>

<style scoped>
.roles-page {
	display: grid;
	gap: 1.75rem;
}

.top {
	display: grid;
	gap: 0.4rem;
}

.top h1 {
	margin: 0;
}

.muted {
	max-width: 48rem;
	margin: 0;
	color: var(--text-muted);
}

.grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
	gap: 1.5rem;
}

.empty {
	text-align: center;
}
</style>
