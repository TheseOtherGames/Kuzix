<script setup lang="ts">
// One question of a form: its text and picture, then the same pad players use on their phones.
// Each validate replaces the answer; "clear" forgets it and resets the pad.
import { computed, ref } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import BaseCard from '@/views/components/utils/card/BaseCard.vue';
import type { Guess } from '@/interfaces/Game/GameInterface';
import type { FormQuestion } from '@/interfaces/Quiz/QuizInterface';
import { ANSWER_COLORS } from '@/utils/Answers';
import { imageUrl } from '@/utils/Images';
import { kindOf } from '@/utils/QuestionKinds';
import { t } from '@/i18n';

const props = defineProps<{
	question: FormQuestion;
	index: number;
	answered: boolean;
}>();

const emit = defineEmits<{
	answer: [value: Guess];
	clear: [];
}>();

const kind = computed(() => kindOf(props.question.type));
const padKey = ref(0);

const clear = (): void => {
	padKey.value++;
	emit('clear');
};
</script>

<template>
	<BaseCard :accent="ANSWER_COLORS[index % ANSWER_COLORS.length]" class="question" :class="{ answered }">
		<header class="head">
			<h2>{{ t('q.title', { n: index + 1 }) }} <span v-if="question.required" class="required">{{ t('form.required') }}</span></h2>
			<span v-if="answered" class="done"><AppIcon name="check" /> {{ t('form.answered') }}</span>
		</header>
		<p class="text">{{ question.text }}</p>
		<!-- A pin pad draws the picture itself. -->
		<img v-if="question.image && !kind.needsImage" class="picture" :src="imageUrl(question.image)" alt="" />
		<p class="muted hint">{{ t(kind.padHint) }}</p>
		<component :is="kind.pad" :key="padKey" :question="question" @answer="emit('answer', $event)" />
		<BaseButton v-if="answered" class="clear" variant="ghost" size="sm" @click="clear"><AppIcon name="undo" /> {{ t('form.clear') }}</BaseButton>
	</BaseCard>
</template>

<style scoped>
.question {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
}

.head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
}

.head h2 {
	margin: 0;
	font-size: 1.1rem;
}

.required {
	margin-left: 0.4rem;
	color: var(--danger);
	font-size: 0.85rem;
	font-weight: 600;
}

.done {
	display: inline-flex;
	align-items: center;
	gap: 0.3rem;
	padding: 0.15rem 0.7rem;
	border-radius: 999px;
	background: var(--btn-success);
	color: var(--on-color);
	font-size: 0.85rem;
	font-weight: 600;
	white-space: nowrap;
}

.text {
	margin: 0;
	font-size: 1.2rem;
	font-weight: 600;
	overflow-wrap: anywhere;
}

/* A flex child stretches to the full width by default: keep the picture's own ratio instead. */
.picture {
	align-self: center;
	max-width: 100%;
	max-height: 50vh;
	object-fit: contain;
	border-radius: var(--radius-sm);
}

.hint {
	margin: 0;
}

.clear {
	align-self: flex-start;
}
</style>
