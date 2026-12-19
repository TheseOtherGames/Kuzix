<script setup lang="ts">
import NameTag from '@/views/components/utils/badge/NameTag.vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import AvatarIcon from '@/views/components/utils/image/AvatarIcon.vue';
import { t } from '@/i18n';
import { computed } from 'vue';

export interface LeaderboardEntry {
	id: number;
	nickname: string;
	avatar: string;
	score: number;
	rank: number | null;
}

const props = defineProps<{
	entries: LeaderboardEntry[];
	limit?: number;
	highlightId?: number;
	selectable?: boolean;
	/** Rank movement shown next to the score (full-screen ranking), by entry id. */
	moves?: Record<number, 'up' | 'down' | 'same'>;
}>();

const emit = defineEmits<{ select: [entry: LeaderboardEntry] }>();

const MOVE_SYMBOLS = { up: '▲', down: '▼', same: '=' } as const;
const MOVE_LABELS = { up: 'host.rankUp', down: 'host.rankDown', same: 'host.rankSame' } as const;

const MEDALS = ['medal-gold', 'medal-silver', 'medal-bronze'];
const RANK_COLORS = ['var(--color-3)', 'var(--color-2)', 'var(--color-6)'];

const visible = computed(() => props.entries.slice(0, props.limit ?? props.entries.length));
</script>

<template>
	<!-- TransitionGroup: rows slide to their new place when the order changes. -->
	<TransitionGroup tag="ol" name="row" class="leaderboard">
		<li v-for="entry in visible" :key="entry.id">
			<component
				:is="selectable ? 'button' : 'div'"
				:type="selectable ? 'button' : undefined"
				class="row"
				:class="{ highlight: entry.id === highlightId, clickable: selectable }"
				:style="{ '--rank-color': RANK_COLORS[(entry.rank ?? 99) - 1] ?? 'var(--surface-2)' }"
				@click="selectable && emit('select', entry)"
			>
				<span class="rank"><AppIcon v-if="MEDALS[(entry.rank ?? 99) - 1]" :name="MEDALS[(entry.rank ?? 99) - 1]" /><template v-else>{{ entry.rank ?? '–' }}</template></span>
				<span class="avatar" aria-hidden="true"><AvatarIcon :value="entry.avatar" /></span>
				<span class="name"><NameTag :name="entry.nickname" :look="entry.avatar" /></span>
				<span class="score">{{ entry.score }}</span>
				<span v-if="moves?.[entry.id]" class="move" :class="moves[entry.id]" role="img" :aria-label="t(MOVE_LABELS[moves[entry.id]])">{{ MOVE_SYMBOLS[moves[entry.id]] }}</span>
			</component>
		</li>
		<li v-if="!entries.length" key="empty" class="muted">{{ t('common.noPlayers') }}</li>
	</TransitionGroup>
</template>

<style scoped>
.leaderboard {
	display: flex;
	flex-direction: column;
	gap: 0.5rem;
	margin: 0;
	padding: 0;
	list-style: none;
}

.row {
	display: flex;
	width: 100%;
	border: none;
	text-align: left;
	align-items: center;
	gap: 0.75rem;
	padding: 0.6rem 1rem;
	border-left: 0.4rem solid var(--rank-color);
	border-radius: var(--radius-sm);
	background: var(--surface-2);
	animation: slide-in 0.4s ease-out backwards;
}

.clickable {
	cursor: pointer;
}

.clickable:hover {
	filter: brightness(1.1);
}

li:nth-child(2) .row {
	animation-delay: 0.08s;
}

li:nth-child(3) .row {
	animation-delay: 0.16s;
}

.highlight {
	outline: 2px solid var(--color-3);
}

.rank {
	min-width: 2rem;
	font-size: 1.2rem;
	font-weight: 700;
	text-align: center;
}

.avatar {
	font-size: 1.5rem;
}

/* No overflow: hidden here: it would clip the tag's tilt, shadow and animations.
   min-width: 0 lets the cell shrink; NameTag ellipsizes its own text. */
.name {
	flex: 1;
	min-width: 0;
	padding-block: 0.2em;
	font-weight: 600;
}

.score {
	font-weight: 700;
	font-variant-numeric: tabular-nums;
}

.move {
	min-width: 1.2em;
	font-weight: 800;
	text-align: center;
	color: var(--text-muted);
	animation: pop 0.35s ease-out backwards;
}

.move.up {
	color: var(--success);
}

.move.down {
	color: var(--danger);
}

.row-move {
	transition: transform 1s cubic-bezier(0.34, 1.3, 0.64, 1);
}

/* Climbers slide over the rows they overtake, not under them. */
li:has(.move.up) {
	position: relative;
	z-index: 1;
}

@keyframes pop {
	from {
		transform: scale(0);
	}
}

@keyframes slide-in {
	from {
		opacity: 0;
		clip-path: inset(0 100% 0 0 round var(--radius-sm));
	}

	to {
		clip-path: inset(0 0 0 0 round var(--radius-sm));
	}
}
</style>
