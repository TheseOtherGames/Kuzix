<script setup lang="ts">
import { computed } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import DifficultyStars from '@/views/components/game/DifficultyStars.vue';
import InfoTip from '@/views/components/utils/tooltip/InfoTip.vue';
import type { QuestionStat } from '@/interfaces/Results/ResultsInterface';
import type { MessageKey } from '@/locales/en';
import { POINTS_PER_DIFFICULTY } from '@/utils/Answers';
import { kindOf } from '@/utils/QuestionKinds';
import { t } from '@/i18n';

const props = defineProps<{ stat: QuestionStat }>();

const kind = computed(() => kindOf(props.stat.question.type));
</script>

<template>
	<li :id="`question-${stat.index}`" class="question">
		<header class="q-head">
			<span class="q-number">{{ stat.index + 1 }}</span>
			<strong class="q-text selectable">{{ stat.question.text }}</strong>
			<span class="q-type"><AppIcon :name="kind.icon" /> {{ t(kind.label) }}</span>
		</header>
		<p class="q-meta muted">
			<DifficultyStars :difficulty="stat.question.difficulty" />
			{{ t(`q.level.${stat.question.difficulty}` as MessageKey) }} · {{ t('common.pts', { n: stat.question.difficulty * POINTS_PER_DIFFICULTY }) }} · {{ t('report.seconds', { n: stat.question.timeLimit }) }}
		</p>
		<div class="q-body">
			<component :is="kind.stats" :question="stat.question" :given="stat.given" />
			<dl class="q-stats">
				<div><dt>{{ t('report.accuracy') }} <InfoTip :text="t('results.info.qAccuracy')" /></dt><dd>{{ stat.accuracy }}</dd></div>
				<div><dt>{{ t('report.avgTime') }} <InfoTip :text="t('results.info.avgTime')" /></dt><dd>{{ stat.avgTime }}</dd></div>
				<div><dt>{{ t('results.stat.avgPoints') }} <InfoTip :text="t('results.info.avgPoints')" /></dt><dd>{{ stat.avgPoints }}</dd></div>
				<div><dt>{{ t('common.noAnswer') }} <InfoTip :text="t('results.info.skipped')" /></dt><dd>{{ stat.skipped }}</dd></div>
			</dl>
		</div>
	</li>
</template>

<style scoped>
.question {
	padding: 1rem;
	border-radius: var(--radius-sm);
	background: var(--surface-2);
}

.q-head {
	display: flex;
	align-items: flex-start;
	gap: 0.6rem;
}

.q-number {
	display: grid;
	flex-shrink: 0;
	place-items: center;
	width: 1.9rem;
	height: 1.9rem;
	border-radius: 50%;
	background: var(--accent);
	color: var(--on-accent);
	font-weight: 700;
}

.q-text {
	font-size: 1.1rem;
	overflow-wrap: anywhere;
}

.q-meta {
	margin: 0.3rem 0 0.75rem 2.5rem;
	font-size: 0.85rem;
}

.q-body {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
	gap: 1rem;
	align-items: start;
}

.q-type {
	display: inline-flex;
	flex-shrink: 0;
	align-items: center;
	gap: 0.3rem;
	margin-left: auto;
	padding: 0.15rem 0.6rem;
	border-radius: 999px;
	background: var(--surface);
	color: var(--text-muted);
	font-size: 0.8rem;
	white-space: nowrap;
}

.q-stats {
	align-content: start;
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 0.5rem;
	margin: 0;
}

.q-stats div {
	padding: 0.4rem 0.6rem;
	border-radius: var(--radius-sm);
	background: var(--surface);
}

.q-stats dt {
	color: var(--text-muted);
	font-size: 0.75rem;
}

.q-stats dd {
	margin: 0;
	font-size: 1.15rem;
	font-weight: 700;
}
</style>
