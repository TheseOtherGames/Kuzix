<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import AvatarIcon from '@/views/components/utils/image/AvatarIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import BaseCard from '@/views/components/utils/card/BaseCard.vue';
import NicknameInput from '@/views/components/utils/form/NicknameInput.vue';
import MessageScreen from '@/views/components/game/MessageScreen.vue';
import FormQuestionCard from '@/views/components/form/FormQuestionCard.vue';
import type { Guess } from '@/interfaces/Game/GameInterface';
import type { FormResult, FormView } from '@/interfaces/Quiz/QuizInterface';
import { api, ApiError } from '@/utils/API';
import { auth } from '@/utils/Auth';
import { randomBase } from '@/utils/Avatars';
import { t } from '@/i18n';
import { toast } from '@/utils/Toast';

const route = useRoute();
const uid = route.params.uid as string;
const form = ref<FormView | null>(null);
const closed = ref(false);
// One entry per question, null = not answered (sent as skipped).
const answers = ref<(Guess | null)[]>([]);
const nickname = ref(auth.user?.username ?? '');
const email = ref('');
// Guests get a random character, like when they join a game.
const avatar = auth.user?.avatar ?? randomBase();
const sending = ref(false);
const result = ref<FormResult | null>(null);

const answeredCount = computed(() => answers.value.filter((answer) => answer !== null).length);

const load = async (): Promise<void> => {
	try {
		form.value = await api<FormView>(`/forms/${uid}`);
		answers.value = form.value.questions.map(() => null);
	} catch (error) {
		if (error instanceof ApiError && error.status === 404) {
			closed.value = true;
		} else {
			toast.error((error as Error).message);
		}
	}
};

onMounted(load);

const submit = async (): Promise<void> => {
	const missing = form.value!.questions.findIndex((question, index) => question.required && answers.value[index] === null);
	if (missing !== -1) {
		toast.error(t('form.requiredMissing', { n: missing + 1 }));
		document.getElementById(`form-question-${missing}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });

		return;
	}
	sending.value = true;
	try {
		result.value = await api<FormResult>(`/forms/${uid}`, 'POST', {
			nickname: nickname.value.trim(), email: email.value.trim(), avatar, answers: answers.value,
		});
		window.scrollTo({ top: 0 });
	} catch (error) {
		toast.error((error as Error).message);
	} finally {
		sending.value = false;
	}
};

const again = (): void => {
	result.value = null;
	load();
};
</script>

<template>
	<div class="form-page">
		<MessageScreen v-if="closed" icon="lock" :title="t('form.closedTitle')" :text="t('form.closedText')">
			<BaseButton to="/">{{ t('common.backHome') }}</BaseButton>
		</MessageScreen>

		<MessageScreen v-else-if="result" icon="check" :title="t('form.sentTitle')" :text="t('form.sentText')">
			<p v-if="result.graded" class="score">{{ t('form.score', { correct: result.correct ?? 0, graded: result.graded }) }}</p>
			<BaseButton variant="secondary" @click="again"><AppIcon name="refresh" /> {{ t('form.again') }}</BaseButton>
		</MessageScreen>

		<form v-else-if="form" class="fill" @submit.prevent="submit">
			<BaseCard accent="var(--accent)" class="intro">
				<h1 class="selectable">{{ form.title }}</h1>
				<p v-if="!form.askName && !form.askEmail" class="muted who">{{ t('form.anonymous') }}</p>
				<!-- A logged-in user sends their account name and email; only an account without an email (some social logins) is asked for one. -->
				<p v-else-if="auth.user" class="who">
					<span class="muted">{{ t('form.answeringAs') }}</span>
					<template v-if="form.askName">
						<span class="avatar"><AvatarIcon :value="avatar" /></span>
						<strong>{{ auth.user.username }}</strong>
					</template>
					<span v-if="form.askEmail && auth.user.email" class="muted selectable">{{ auth.user.email }}</span>
				</p>
				<NicknameInput v-if="form.askName && !auth.user" v-model="nickname" :label="t('form.name')" minlength="3" autocomplete="nickname" />
				<label v-if="form.askEmail && !auth.user?.email">
					{{ t('form.email') }}
					<input v-model="email" type="email" required maxlength="254" autocomplete="email" />
				</label>
			</BaseCard>

			<FormQuestionCard
				v-for="(question, index) in form.questions"
				:id="`form-question-${index}`"
				:key="index"
				:question="question"
				:index="index"
				:answered="answers[index] !== null"
				@answer="answers[index] = $event"
				@clear="answers[index] = null"
			/>

			<div class="send">
				<span class="muted">{{ t('form.progress', { n: answeredCount, total: form.questions.length }) }}</span>
				<BaseButton type="submit" size="lg" variant="success" :loading="sending"><AppIcon name="paper-plane" /> {{ t('form.submit') }}</BaseButton>
			</div>
		</form>

		<p v-else class="muted">{{ t('common.loading') }}</p>
	</div>
</template>

<style scoped>
.form-page {
	width: min(100%, 48rem);
	margin: 0 auto;
}

.fill {
	display: flex;
	flex-direction: column;
	gap: 1.25rem;
}

.intro {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
}

.intro h1 {
	margin: 0;
	overflow-wrap: anywhere;
}

.who {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.5rem;
	margin: 0;
}

.avatar {
	font-size: 1.6rem;
}

.send {
	position: sticky;
	bottom: 1rem;
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 0.75rem;
	padding: 0.75rem 1rem;
	border-radius: var(--radius);
	background: var(--surface);
	box-shadow: var(--shadow);
}

.score {
	font-size: 1.2rem;
	font-weight: 600;
}
</style>
