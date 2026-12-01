<script setup lang="ts">
import { computed } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import type { PlanLimits, UserRole } from '@/interfaces/User/UserInterface';
import type { MessageKey } from '@/locales/en';
import { ADMIN_SECTIONS, formatLimit, ROLE_LIMIT_ICONS, ROLE_LIMITS } from '@/utils/Roles';
import { t } from '@/i18n';

// role null = the baseline card: every account without a role, on the free plan.
const props = defineProps<{ role: UserRole | null; plan: PlanLimits; mine?: boolean; active?: boolean }>();

const limits = computed(() => ROLE_LIMITS.map((key) => ({
	key,
	icon: ROLE_LIMIT_ICONS[key],
	label: t(`roles.limit.${key}` as MessageKey),
	value: props.role?.limits[key] ?? props.plan[key],
	base: props.plan[key],
	changed: props.role?.limits[key] !== undefined && props.role.limits[key] !== props.plan[key],
})));

const sections = computed(() => ADMIN_SECTIONS.filter((page) => props.role?.admin.includes(page.area)));
const unchanged = computed(() => props.role && !limits.value.some((limit) => limit.changed) && !sections.value.length);
</script>

<template>
	<article class="role-card" :class="{ base: !role, active }" :style="role ? { '--role': role.color } : undefined">
		<header class="cover">
			<span class="sticker"><AppIcon :name="role?.icon ?? 'players'" /></span>
			<span v-if="mine" class="mine"><AppIcon name="star" /> {{ t('roles.page.mine') }}</span>
		</header>

		<div class="body">
			<h2>{{ role?.name ?? t('roles.page.baseTitle') }}</h2>
			<p v-if="!role" class="muted">{{ t('roles.page.baseText') }}</p>

			<ul class="limits">
				<li v-for="limit in limits" :key="limit.key" :class="{ changed: limit.changed }">
					<span class="bubble"><AppIcon :name="limit.icon" /></span>
					<span class="label">{{ limit.label }}</span>
					<span class="value">
						<s v-if="limit.changed" class="old">{{ formatLimit(limit.base) }}</s>
						<strong>{{ formatLimit(limit.value) }}</strong>
					</span>
				</li>
			</ul>

			<div v-if="sections.length" class="admin">
				<p class="admin-title"><AppIcon name="crown" /> {{ t('roles.page.admin') }}</p>
				<ul>
					<li v-for="page in sections" :key="page.area" :style="{ '--tint': page.tint }">
						<AppIcon :name="page.icon" /> {{ t(page.label) }}
					</li>
				</ul>
			</div>

			<p v-if="unchanged" class="muted note">{{ t('roles.noPerk') }}</p>
		</div>
	</article>
</template>

<style scoped>
.role-card {
	--role: var(--accent);
	display: flex;
	flex-direction: column;
	border: 2px solid color-mix(in srgb, var(--role) 70%, var(--border));
	border-radius: var(--radius);
	background: var(--surface);
	box-shadow: 0 0.35rem 0 color-mix(in srgb, var(--role) 55%, black);
	scroll-margin-top: calc(var(--header-height) + 1rem);
	transition: transform 0.15s, box-shadow 0.15s;
	animation: pop-in 0.35s ease-out backwards;
}

.role-card.base {
	--role: var(--text-muted);
	border-style: dashed;
}

.role-card:hover {
	transform: translateY(-3px);
	box-shadow: 0 0.55rem 0 color-mix(in srgb, var(--role) 55%, black);
}

.role-card.active {
	outline: 3px solid var(--focus-ring);
	outline-offset: 4px;
}

.cover {
	position: relative;
	display: flex;
	align-items: flex-start;
	justify-content: flex-end;
	height: 4.5rem;
	padding: 0.6rem;
	border-radius: calc(var(--radius) - 2px) calc(var(--radius) - 2px) 0 0;
	background:
		radial-gradient(circle at 85% 0%, color-mix(in srgb, var(--role) 45%, transparent), transparent 60%),
		color-mix(in srgb, var(--role) 22%, var(--surface));
}

.sticker {
	position: absolute;
	bottom: -1.75rem;
	left: 1.25rem;
	display: grid;
	place-items: center;
	width: 3.5rem;
	height: 3.5rem;
	border: 3px solid var(--surface);
	border-radius: 50%;
	background: color-mix(in srgb, var(--role) 30%, var(--surface));
	box-shadow: 0 0.25rem 0 color-mix(in srgb, var(--role) 55%, black);
	font-size: 1.6rem;
	transform: rotate(-8deg);
	transition: transform 0.2s;
}

.role-card:hover .sticker {
	transform: rotate(6deg) scale(1.08);
}

.mine {
	display: inline-flex;
	align-items: center;
	gap: 0.3rem;
	padding: 0.2rem 0.65rem;
	border-radius: 999px;
	background: var(--accent);
	color: var(--on-accent);
	font-size: 0.8rem;
	font-weight: 700;
}

.body {
	display: flex;
	flex: 1;
	flex-direction: column;
	gap: 0.6rem;
	padding: 2.2rem 1.25rem 1.25rem;
}

h2 {
	margin: 0;
	font-size: 1.35rem;
}

.muted {
	margin: 0;
	color: var(--text-muted);
}

.limits,
.admin ul {
	margin: 0;
	padding: 0;
	list-style: none;
}

.limits {
	display: grid;
	gap: 0.4rem;
}

.limits li {
	display: flex;
	align-items: center;
	gap: 0.6rem;
	padding: 0.4rem 0.6rem;
	border-radius: var(--radius-sm);
	background: var(--surface-2);
}

.limits li.changed {
	background: color-mix(in srgb, var(--role) 18%, var(--surface-2));
	box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--role) 60%, transparent);
}

.bubble {
	display: grid;
	flex-shrink: 0;
	place-items: center;
	width: 1.9rem;
	height: 1.9rem;
	border-radius: 50%;
	background: var(--surface);
}

.label {
	flex: 1;
	min-width: 0;
}

.value {
	display: inline-flex;
	align-items: baseline;
	gap: 0.4rem;
	white-space: nowrap;
}

.value strong {
	font-size: 1.1rem;
}

.old {
	color: var(--text-muted);
	font-size: 0.85rem;
}

.admin {
	display: grid;
	gap: 0.4rem;
	margin-top: 0.3rem;
	padding-top: 0.7rem;
	border-top: 2px dashed var(--border);
}

.admin-title {
	display: flex;
	align-items: center;
	gap: 0.35rem;
	margin: 0;
	font-weight: 700;
}

.admin ul {
	display: flex;
	flex-wrap: wrap;
	gap: 0.35rem;
}

.admin li {
	display: inline-flex;
	align-items: center;
	gap: 0.3rem;
	padding: 0.15rem 0.6rem;
	border: 2px solid var(--tint);
	border-radius: 999px;
	background: color-mix(in srgb, var(--tint) 15%, var(--surface));
	font-size: 0.85rem;
	font-weight: 600;
}

.note {
	margin-top: auto;
	font-style: italic;
}

@keyframes pop-in {
	from {
		opacity: 0;
		transform: translateY(0.75rem) scale(0.97);
	}
}
</style>
