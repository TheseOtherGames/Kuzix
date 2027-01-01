<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, toRaw } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter, type RouteLocationNormalized } from 'vue-router';
import ConfirmModal from '@/views/components/utils/modal/ConfirmModal.vue';
import LeaveModal from '@/views/components/utils/modal/LeaveModal.vue';
import QuestionEditor from '@/views/components/quiz/QuestionEditor.vue';
import QuizSettingsCard from '@/views/components/quiz/QuizSettingsCard.vue';
import EditorActions from '@/views/components/quiz/EditorActions.vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import type { Quiz, QuizDraft, QuestionDraft } from '@/interfaces/Quiz/QuizInterface';
import { api } from '@/utils/API';
import { t } from '@/i18n';
import { toast } from '@/utils/Toast';
import { auth } from '@/utils/Auth';
import { kindOf, QUESTION_KINDS } from '@/utils/QuestionKinds';
import type { MessageKey } from '@/locales/en';
import { limitCap } from '@/utils/Roles';
import { uploadPendingImages } from '@/utils/Images';
import { useAdvice } from '@/utils/Helper';
import { quizRemarks } from '@/utils/QuizAdvice';

const route = useRoute();
const router = useRouter();
// Follows the URL: Vue keeps this page when a new quiz moves to its edit URL after the first save.
const quizId = computed(() => route.params.id as string | undefined);
// New quizzes take their kind from the dashboard tab (?kind=form); an existing one keeps its own.
const isForm = (): boolean => quiz.value.kind === 'form';
const saving = ref(false);
const hasAnswers = ref(false);
const warning = ref(false);
const removing = ref<number | null>(null);
const confirmingUndo = ref(false);
const questionsList = ref<HTMLElement | null>(null);

// Form questions start without a right answer (a survey); the switch on each card turns it on.
const newQuestion = (form: boolean): QuestionDraft => ({
	type: 'choice',
	text: '',
	timeLimit: 20,
	difficulty: 2,
	...(form && { graded: false }),
	...QUESTION_KINDS.choice.create(),
});

const startKind = route.query.kind === 'form' ? 'form' : 'quiz';
const quiz = ref<QuizDraft>({
	kind: startKind,
	askName: true,
	askEmail: true,
	showScore: true,
	title: '',
	revealMode: 'question',
	countdown: 3,
	rankingEvery: 2,
	questions: [newQuestion(startKind === 'form')],
});

// Unsaved-changes workflow: compare against a JSON snapshot of the last loaded/saved state.
const savedState = ref(JSON.stringify(quiz.value));
const dirty = computed(() => JSON.stringify(quiz.value) !== savedState.value);
const pendingLeave = ref<RouteLocationNormalized | null>(null);
// Where to go after a successful save: the "Save and leave" target, else stay in the editor.
let afterSave: string | null = null;

const undo = (): void => {
	quiz.value = JSON.parse(savedState.value);
};

onBeforeRouteLeave((to) => {
	if (!dirty.value) {
		return true;
	}
	pendingLeave.value = to;

	return false;
});

const leave = (withSave: boolean): void => {
	const to = pendingLeave.value!.fullPath;
	pendingLeave.value = null;
	if (withSave) {
		afterSave = to;
		save();

		return;
	}
	undo();
	router.push(to);
};

const onBeforeUnload = (event: BeforeUnloadEvent): void => {
	if (dirty.value) {
		event.preventDefault();
	}
};
window.addEventListener('beforeunload', onBeforeUnload);
onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload));

// Client-only identity per question: stable v-for key and colour, so a moved question keeps its colour.
const questionIds = new WeakMap<QuestionDraft, number>();
let nextQuestionId = 0;
const idOf = (question: QuestionDraft): number => {
	const raw = toRaw(question);
	if (!questionIds.has(raw)) {
		questionIds.set(raw, nextQuestionId++);
	}

	return questionIds.get(raw)!;
};

onMounted(async () => {
	if (!quizId.value) {
		return;
	}
	try {
		const loaded = await api<Quiz>(`/quizzes/${quizId.value}`);
		nextQuestionId = 0;
		quiz.value = {
			kind: loaded.kind,
			askName: loaded.askName,
			askEmail: loaded.askEmail,
			showScore: loaded.showScore,
			title: loaded.title,
			revealMode: loaded.revealMode,
			countdown: loaded.countdown,
			rankingEvery: loaded.rankingEvery,
			questions: loaded.questions,
		};
		hasAnswers.value = loaded.hasAnswers;
		savedState.value = JSON.stringify(quiz.value);
	} catch (error) {
		toast.error((error as Error).message);
		router.replace('/dashboard');
	}
});

const showQuestion = (question: QuestionDraft, block: ScrollLogicalPosition): void => {
	questionsList.value?.querySelector(`[data-question="${idOf(question)}"]`)?.scrollIntoView({ behavior: 'smooth', block });
};

// Kubi proofreads the quiz as it is now, saved or not.
useAdvice(() => quizRemarks(quiz.value).map(({ key, question }) => {
	const ready = key === 'advice.editor.ready';
	if (question === undefined) {
		return { text: t(key), mood: ready ? 'excited' : 'thinking', move: ready ? 'dance' : 'jump' };
	}

	return {
		text: t(key, { n: question + 1 }),
		mood: 'thinking',
		action: { label: t('advice.show'), run: () => showQuestion(quiz.value.questions[question], 'start') },
	};
}));

const moveQuestion = async (index: number, offset: number): Promise<void> => {
	const [question] = quiz.value.questions.splice(index, 1);
	quiz.value.questions.splice(index + offset, 0, question);
	await nextTick();
	showQuestion(question, 'nearest');
};

const isFilled = (question: QuestionDraft): boolean => {
	return Boolean(question.text.trim()) || question.answers.some((answer) => answer.text.trim());
};

const requestRemove = (index: number): void => {
	if (isFilled(quiz.value.questions[index])) {
		removing.value = index;
	} else {
		quiz.value.questions.splice(index, 1);
	}
};

const confirmRemove = (): void => {
	quiz.value.questions.splice(removing.value!, 1);
	removing.value = null;
};

const canAdd = computed(() => quiz.value.questions.length < limitCap(auth.user?.limits.maxQuestions ?? 0));

const addQuestion = async (): Promise<void> => {
	quiz.value.questions.push(newQuestion(isForm()));
	await nextTick();
	questionsList.value?.firstElementChild?.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'center' });
};

const save = async (confirmed = false): Promise<void> => {
	const problems = quiz.value.questions.map((question) => kindOf(question.type).problem(question));
	const missing = problems.findIndex(Boolean);
	if (missing !== -1) {
		toast.error(t(problems[missing] as MessageKey, { n: missing + 1 }));
		afterSave = null;

		return;
	}
	if (hasAnswers.value && !confirmed) {
		warning.value = true;

		return;
	}
	warning.value = false;
	saving.value = true;
	try {
		let createdUid: string | null = null;
		// Pictures only reach the server now, with the quiz that uses them.
		await uploadPendingImages(quiz.value.questions);
		if (quizId.value) {
			await api(`/quizzes/${quizId.value}`, 'PUT', quiz.value);
		} else {
			createdUid = (await api<{ uid: string }>('/quizzes', 'POST', quiz.value)).uid;
		}
		savedState.value = JSON.stringify(quiz.value);
		toast.success(t('editor.saved'));
		if (afterSave) {
			router.push(afterSave);
		} else if (createdUid) {
			// A new quiz moves to its edit URL so the next save updates it instead of creating another.
			await router.replace(`/quizzes/${createdUid}/edit`);
		}
	} catch (error) {
		afterSave = null;
		toast.error((error as Error).message);
	} finally {
		saving.value = false;
	}
};

const cancelWarning = (): void => {
	warning.value = false;
	afterSave = null;
};
</script>

<template>
	<form class="editor" @submit.prevent="save()">
		<aside class="panel">
			<QuizSettingsCard v-model="quiz" :is-new="!quizId" :max-questions="auth.user?.limits.maxQuestions ?? 0" :has-answers="hasAnswers" />
			<EditorActions
				:dirty="dirty"
				:saving="saving"
				:can-add="canAdd"
				:form="quiz.kind === 'form'"
				@add="addQuestion"
				@undo="confirmingUndo = true"
			/>
		</aside>

		<div ref="questionsList">
			<TransitionGroup name="reorder" tag="div" class="questions">
				<QuestionEditor
					v-for="(question, index) in quiz.questions"
					:key="idOf(question)"
					v-model="quiz.questions[index]"
					:data-question="idOf(question)"
					:color-index="idOf(question)"
					:index="index"
					:total="quiz.questions.length"
					:form="quiz.kind === 'form'"
					@remove="requestRemove(index)"
					@move="moveQuestion(index, $event)"
				/>
			</TransitionGroup>
			<BaseButton class="add-end" variant="secondary" block :disabled="!canAdd" @click="addQuestion"><AppIcon name="plus" /> {{ t('editor.add') }}</BaseButton>
		</div>

		<ConfirmModal :open="removing !== null" :title="t('editor.deleteQTitle')" :confirm-label="t('editor.deleteQConfirm')" @close="removing = null" @confirm="confirmRemove">
			<p>{{ t('editor.deleteQText', { n: (removing ?? 0) + 1, text: quiz.questions[removing ?? 0]?.text || '…' }) }}</p>
		</ConfirmModal>

		<ConfirmModal :open="confirmingUndo" :title="t('editor.undoTitle')" :confirm-label="t('editor.undoConfirm')" @close="confirmingUndo = false" @confirm="undo(); confirmingUndo = false">
			<p>{{ t('editor.undoText') }}</p>
		</ConfirmModal>

		<LeaveModal :open="pendingLeave !== null" :text="t('editor.leaveText')" :saving="saving" @stay="pendingLeave = null" @discard="leave(false)" @save="leave(true)" />

		<ConfirmModal :open="warning" :title="t(isForm() ? 'form.warnTitle' : 'editor.warnTitle')" :confirm-label="t('editor.saveAnyway')" :loading="saving" @close="cancelWarning" @confirm="save(true)">
			<p>{{ t(isForm() ? 'form.warnText' : 'editor.warnText') }}</p>
			<p class="muted">{{ t(isForm() ? 'form.warnHint' : 'editor.warnHint') }}</p>
		</ConfirmModal>
	</form>
</template>

<style scoped>
.editor {
	display: grid;
	grid-template-columns: minmax(16rem, 21rem) minmax(0, 1fr);
	align-items: start;
	gap: 1.25rem;
}

.panel {
	position: sticky;
	top: calc(var(--header-height) + 1rem);
	/* Above the question cards, so tooltips from the panel are not hidden behind them. */
	z-index: 1;
	display: flex;
	flex-direction: column;
	gap: 1rem;
}

.questions {
	position: relative;
	display: flex;
	flex-direction: column;
	gap: 1.25rem;
}

.add-end {
	margin-top: 1.25rem;
}

.reorder-move {
	transition: transform 0.4s ease;
}

.reorder-enter-active,
.reorder-leave-active {
	transition: opacity 0.25s ease, transform 0.25s ease;
}

.reorder-enter-from,
.reorder-leave-to {
	opacity: 0;
	transform: scale(0.97);
}

.reorder-leave-active {
	position: absolute;
	width: 100%;
}

/* Narrow: settings on top, questions below, actions as a sticky bottom bar (EditorActions). */
@media (max-width: 900px) {
	.editor {
		grid-template-columns: minmax(0, 1fr);
	}

	.panel {
		display: contents;
	}
}
</style>
