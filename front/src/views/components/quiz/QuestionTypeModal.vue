<script setup lang="ts">
// Question type picker: one card per type of QUESTION_KINDS, so a new type shows up here with no change.
import BaseModal from '@/views/components/utils/modal/BaseModal.vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import type { QuestionType } from '@/interfaces/Quiz/QuizInterface';
import { ANSWER_COLORS } from '@/utils/Answers';
import { QUESTION_KINDS, QUESTION_TYPES } from '@/utils/QuestionKinds';
import { t } from '@/i18n';

defineProps<{ open: boolean; current: QuestionType }>();
const emit = defineEmits<{ close: []; select: [type: QuestionType] }>();
</script>

<template>
	<BaseModal :open="open" :title="t('q.typeTitle')" wide @close="emit('close')">
		<div class="types">
			<button
				v-for="(type, typeIndex) in QUESTION_TYPES"
				:key="type"
				type="button"
				class="type"
				:aria-pressed="type === current"
				:style="{ '--tint': ANSWER_COLORS[(typeIndex + 1) % ANSWER_COLORS.length], '--delay': `${typeIndex * 60}ms` }"
				@click="emit('select', type)"
			>
				<span class="bubble"><AppIcon :name="QUESTION_KINDS[type].icon" /></span>
				<strong>{{ t(QUESTION_KINDS[type].label) }}</strong>
				<span class="hint">{{ t(QUESTION_KINDS[type].hint) }}</span>
				<span v-if="type === current" class="current"><AppIcon name="check" /> {{ t('q.typeCurrent') }}</span>
			</button>
		</div>
		<p class="note muted">{{ t('q.typeNote') }}</p>
	</BaseModal>
</template>

<style scoped>
.types {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(min(100%, 13rem), 1fr));
	gap: 1rem;
}

.type {
	position: relative;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 0.5rem;
	padding: 1.4rem 1rem 1.2rem;
	border: 2px solid color-mix(in srgb, var(--tint) 40%, var(--border));
	border-radius: var(--radius);
	background:
		radial-gradient(circle at 50% 0%, color-mix(in srgb, var(--tint) 18%, transparent), transparent 65%),
		var(--surface-2);
	color: var(--text);
	font: inherit;
	text-align: center;
	cursor: pointer;
	box-shadow: 0 0.3rem 0 color-mix(in srgb, var(--tint) 55%, black);
	transition: transform 0.15s, box-shadow 0.15s, border-color 0.15s;
	animation: pop 0.3s var(--delay) ease backwards;
}

.type:hover {
	border-color: var(--tint);
	transform: translateY(-0.2rem);
	box-shadow: 0 0.5rem 0 color-mix(in srgb, var(--tint) 55%, black);
}

.type:active {
	transform: translateY(0.15rem);
	box-shadow: 0 0.1rem 0 color-mix(in srgb, var(--tint) 55%, black);
}

.type[aria-pressed='true'] {
	border-color: var(--accent-line);
	box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-line) 35%, transparent), 0 0.3rem 0 color-mix(in srgb, var(--tint) 55%, black);
}

.bubble {
	display: grid;
	place-items: center;
	width: 4rem;
	height: 4rem;
	border: 2px solid var(--tint);
	border-radius: 50%;
	background: var(--surface);
	font-size: 2rem;
	box-shadow: 0 0.2rem 0 color-mix(in srgb, var(--tint) 55%, black);
	transition: transform 0.2s;
}

.type:hover .bubble {
	transform: rotate(-8deg) scale(1.08);
}

strong {
	font-size: 1.15rem;
}

.hint {
	color: var(--text-muted);
	font-size: 0.9rem;
}

.current {
	position: absolute;
	top: 0.6rem;
	right: 0.6rem;
	display: inline-flex;
	align-items: center;
	gap: 0.25rem;
	padding: 0.1rem 0.55rem;
	border-radius: 999px;
	background: var(--accent);
	color: var(--on-accent);
	font-size: 0.75rem;
	font-weight: 700;
}

.note {
	margin: 1rem 0 0;
	font-size: 0.9rem;
}

@keyframes pop {
	from {
		opacity: 0;
		transform: translateY(0.4rem) scale(0.97);
	}
}
</style>
