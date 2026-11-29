<script setup lang="ts">
// Aloud lobby: nobody joins with a phone, the host types each player (or team) in.
import { ref } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import NicknameInput from '@/views/components/utils/form/NicknameInput.vue';
import { t } from '@/i18n';

const emit = defineEmits<{ add: [nickname: string] }>();

const nickname = ref('');

const submit = (): void => {
	emit('add', nickname.value.trim());
	nickname.value = '';
};
</script>

<template>
	<form class="add" @submit.prevent="submit">
		<h2 class="title">{{ t('aloud.addTitle') }}</h2>
		<p class="muted">{{ t('aloud.addHint') }}</p>
		<NicknameInput v-model="nickname" :label="t('aloud.playerName')" autofocus :placeholder="t('pf.nicknamePh')" />
		<BaseButton type="submit" variant="success" block :disabled="nickname.trim().length < 3"><AppIcon name="players" /> {{ t('aloud.add') }}</BaseButton>
		<p class="muted rules">{{ t('aloud.rules') }}</p>
	</form>
</template>

<style scoped>
.add {
	display: flex;
	flex-direction: column;
	gap: 1rem;
}

.title {
	margin: 0;
	color: var(--accent-text);
	font-size: clamp(0.9rem, 1.4vw, 1.2rem);
	letter-spacing: 0.08em;
	text-transform: uppercase;
}

.add p {
	margin: 0;
}

.rules {
	font-size: 0.9rem;
}
</style>
