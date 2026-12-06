<script setup lang="ts">
// Editor: the items in the right order (players get them shuffled). A sentence can be split into one item per word.
import { computed, ref } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import InfoTip from '@/views/components/utils/tooltip/InfoTip.vue';
import type { QuestionDraft } from '@/interfaces/Quiz/QuizInterface';
import { MAX_REORDER_TEXT, MIN_REORDER_ITEMS, maxReorderItems, splitSentence } from '@/utils/Reorder';
import { formatLimit } from '@/utils/Roles';
import { auth } from '@/utils/Auth';
import { t } from '@/i18n';

const question = defineModel<QuestionDraft>({ required: true });

// A reorder question always has its settings; this only guards a draft edited by hand.
if (!question.value.reorder) {
	question.value.reorder = { items: ['', ''] };
}
const items = computed(() => question.value.reorder!.items);
const sentence = ref('');
const atLimit = computed(() => items.value.length >= maxReorderItems());

const move = (itemIndex: number, offset: number): void => {
	const [item] = items.value.splice(itemIndex, 1);
	items.value.splice(itemIndex + offset, 0, item);
};

const split = (): void => {
	const words = splitSentence(sentence.value);
	if (words.length >= MIN_REORDER_ITEMS) {
		items.value.splice(0, items.value.length, ...words);
		sentence.value = '';
	}
};
</script>

<template>
	<fieldset class="reorder">
		<legend>{{ t('reorder.items') }}<InfoTip :text="t('reorder.itemsInfo')" /></legend>
		<form class="split" @submit.prevent="split">
			<input v-model="sentence" type="text" :placeholder="t('reorder.sentencePlaceholder')" :aria-label="t('reorder.sentence')" />
			<BaseButton type="submit" size="sm" variant="secondary" :disabled="splitSentence(sentence).length < MIN_REORDER_ITEMS">
				<AppIcon name="wand" /> {{ t('reorder.split') }}
			</BaseButton>
		</form>
		<ol class="items">
			<li v-for="(_, itemIndex) in items" :key="itemIndex">
				<span class="number">{{ itemIndex + 1 }}</span>
				<input
					v-model="items[itemIndex]"
					type="text"
					required
					:maxlength="MAX_REORDER_TEXT"
					:placeholder="t('reorder.itemPlaceholder', { n: itemIndex + 1 })"
					:aria-label="t('reorder.item', { n: itemIndex + 1 })"
				/>
				<div class="order">
					<button type="button" :disabled="itemIndex === 0" :aria-label="t('q.moveUp')" @click="move(itemIndex, -1)">
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
					</button>
					<button type="button" :disabled="itemIndex === items.length - 1" :aria-label="t('q.moveDown')" @click="move(itemIndex, 1)">
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
					</button>
				</div>
				<BaseButton variant="tool-danger" size="sm" :disabled="items.length <= MIN_REORDER_ITEMS" :aria-label="t('reorder.removeItem', { n: itemIndex + 1 })" @click="items.splice(itemIndex, 1)">
					<AppIcon name="trash" />
				</BaseButton>
			</li>
		</ol>
		<div class="footer">
			<BaseButton size="sm" variant="ghost" :disabled="atLimit" :data-tip="atLimit ? t('reorder.limit', { n: formatLimit(auth.user?.limits.maxReorderItems ?? 0) }) : undefined" @click="items.push('')">
				<AppIcon name="plus" /> {{ t('reorder.add') }}
			</BaseButton>
			<span class="muted">{{ items.length }} / {{ formatLimit(auth.user?.limits.maxReorderItems ?? 0) }}</span>
		</div>
	</fieldset>
</template>

<style scoped>
.reorder {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 0.75rem;
	margin: 1rem 0 0;
	padding: 0;
	border: none;
}

legend {
	margin-bottom: 0.25rem;
	font-weight: 500;
}

.footer {
	display: flex;
	align-items: center;
	gap: 0.75rem;
}

.split {
	display: flex;
	flex-wrap: wrap;
	gap: 0.5rem;
	width: 100%;
}

.split input {
	flex: 1 1 14rem;
}

.items {
	display: flex;
	flex-direction: column;
	gap: 0.5rem;
	width: 100%;
	margin: 0;
	padding: 0;
	list-style: none;
}

.items li {
	display: flex;
	align-items: center;
	gap: 0.5rem;
}

.items input {
	flex: 1;
	min-width: 0;
}

.number {
	display: grid;
	flex-shrink: 0;
	place-items: center;
	width: 1.8rem;
	height: 1.8rem;
	border-radius: 50%;
	background: var(--accent);
	color: var(--on-accent);
	font-weight: 700;
}

.order {
	display: flex;
	flex-direction: column;
	flex-shrink: 0;
}

.order button {
	display: grid;
	place-items: center;
	width: 1.6rem;
	height: 1rem;
	padding: 0;
	border: none;
	border-radius: var(--radius-sm);
	background: none;
	color: var(--text);
	cursor: pointer;
	transition: background 0.15s;
}

.order svg {
	width: 1rem;
	height: 1rem;
	fill: none;
	stroke: currentColor;
	stroke-width: 3;
	stroke-linecap: round;
	stroke-linejoin: round;
}

.order button:hover:not(:disabled) {
	background: var(--surface-2);
}

.order button:disabled {
	opacity: 0.3;
	cursor: not-allowed;
}
</style>
