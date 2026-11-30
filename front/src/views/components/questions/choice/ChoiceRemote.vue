<script setup lang="ts">
// Host remote: the answers with their texts; in aloud mode they are the buttons the host taps.
import { computed } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import type { HostState } from '@/interfaces/Game/GameInterface';
import { ANSWER_COLORS, ANSWER_ICONS } from '@/utils/Answers';

const props = defineProps<{
	state: HostState;
	question: NonNullable<HostState['question']>;
	judging: boolean;
}>();

const emit = defineEmits<{ judge: [index: number | null] }>();

const correct = computed(() => props.state.reveal?.correct ?? []);
</script>

<template>
	<ul class="answers">
		<li
			v-for="(answer, answerIndex) in question.answers"
			:key="answerIndex"
			:class="{ correct: correct.includes(answerIndex), dimmed: state.phase === 'reveal' && !correct.includes(answerIndex) }"
			:style="{ '--answer-color': ANSWER_COLORS[answerIndex] }"
		>
			<button v-if="judging" type="button" class="pick" @click="emit('judge', answerIndex)">
				<AppIcon :name="ANSWER_ICONS[answerIndex]" />
				<span>{{ answer }}</span>
			</button>
			<template v-else>
				<AppIcon :name="ANSWER_ICONS[answerIndex]" />
				<span>{{ answer }}</span>
				<strong v-if="state.reveal">{{ state.reveal.counts[answerIndex] }}</strong>
			</template>
		</li>
	</ul>
</template>

<style scoped>
.answers {
	display: flex;
	flex-direction: column;
	gap: 0.4rem;
	width: 100%;
	margin: 0;
	padding: 0;
	list-style: none;
}

.answers li {
	display: flex;
	align-items: center;
	gap: 0.6rem;
	padding: 0.6rem 0.8rem;
	border-left: 0.4rem solid var(--answer-color);
	border-radius: var(--radius);
	background: var(--surface-2);
	text-align: left;
	transition: opacity 0.2s;
}

.answers li span {
	flex: 1;
}

.pick {
	display: flex;
	flex: 1;
	align-items: center;
	gap: 0.6rem;
	margin: -0.6rem -0.8rem;
	padding: 0.6rem 0.8rem;
	border: none;
	background: none;
	color: inherit;
	font: inherit;
	text-align: left;
	cursor: pointer;
}

/* Aloud mode: the host taps fast while listening, big targets with room between them limit mis-taps. */
.answers:has(.pick) {
	gap: 0.75rem;
}

.answers li:has(.pick) {
	padding: 0;
	font-size: 1.2rem;
	font-weight: 700;
}

.answers li .pick {
	min-height: 4.5rem;
	margin: 0;
	padding: 1rem 1.2rem;
}

.answers li:has(.pick:active) {
	background: color-mix(in srgb, var(--answer-color) 30%, var(--surface-2));
}

.answers li.correct {
	outline: 2px solid var(--success);
}

.answers li.dimmed {
	opacity: 0.5;
}
</style>
