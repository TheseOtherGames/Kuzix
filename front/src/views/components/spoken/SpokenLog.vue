<script setup lang="ts">
import SidePanel from '@/views/components/spoken/SidePanel.vue';
import type { SpokenLogEntry } from '@/interfaces/Game/SpokenInterface';
import { t } from '@/i18n';
import { clockTime, logText } from '@/utils/Spoken';

// Corrections, extra time, draws…: what changed and when, newest first.
defineProps<{ log: SpokenLogEntry[] }>();
</script>

<template>
	<SidePanel icon="flag" :title="t('spoken.log')">
		<p v-if="!log.length" class="muted empty">{{ t('spoken.logEmpty') }}</p>
		<ol v-else class="list">
			<li v-for="(entry, index) in log" :key="`${entry.at}-${index}`">
				<time class="muted num">{{ clockTime(entry.at) }}</time>
				<span>{{ logText(entry) }}</span>
			</li>
		</ol>
	</SidePanel>
</template>

<style scoped>
.empty {
	margin: 0;
	font-size: 0.9rem;
}

.list {
	display: flex;
	flex-direction: column;
	gap: 0.3rem;
	max-height: 14rem;
	margin: 0;
	padding: 0;
	overflow-y: auto;
	font-size: 0.85rem;
	list-style: none;
}

li {
	display: flex;
	gap: 0.5rem;
}

time {
	flex-shrink: 0;
}
</style>
