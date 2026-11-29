<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import QrCode from '@/views/components/utils/image/QrCode.vue';
import PlayerBadge from '@/views/components/spoken/PlayerBadge.vue';
import ProjectorStatus from '@/views/components/spoken/ProjectorStatus.vue';
import type { ClientMessage } from '@/interfaces/Game/GameInterface';
import type { SpokenHostState, SpokenJudging, SpokenPlayerPublic, SpokenSettings } from '@/interfaces/Game/SpokenInterface';
import { t, tp } from '@/i18n';
import { randomAvatar } from '@/utils/Avatars';
import { copyText } from '@/utils/Clipboard';

const MAX_NAME = 24;

const props = defineProps<{ state: SpokenHostState }>();

const emit = defineEmits<{ command: [message: ClientMessage] }>();

const newName = ref('');
const editing = ref<number | null>(null);
const editName = ref('');
const editInput = ref<HTMLInputElement[]>([]);

const projectorLink = computed(() => `${location.origin}/present/${props.state.displayToken}`);
const playersCount = computed(() => props.state.players.length);
const unused = computed(() => props.state.questionsCount - props.state.turnsCount);
const maxRounds = computed(() => Math.floor(props.state.questionsCount / Math.max(playersCount.value, 1)));
const canStart = computed(() => playersCount.value >= 2 && props.state.plannedRounds > 0);

// Its own window, so it can be dragged onto the projector while this console stays here.
const openProjector = (): void => {
	window.open(projectorLink.value, '_blank');
};

const add = (): void => {
	const name = newName.value.trim();
	if (!name) {
		return;
	}
	emit('command', { type: 'add-player', name, avatar: randomAvatar() });
	newName.value = '';
};

const startEdit = async (player: SpokenPlayerPublic): Promise<void> => {
	editing.value = player.id;
	editName.value = player.name;
	await nextTick();
	editInput.value[0]?.select();
};

const saveEdit = (): void => {
	if (editing.value !== null && editName.value.trim()) {
		emit('command', { type: 'rename-player', playerId: editing.value, name: editName.value.trim() });
	}
	editing.value = null;
};

const setting = (change: Partial<SpokenSettings>): void => {
	emit('command', { type: 'spoken-settings', ...props.state.settings, ...change });
};

const JUDGING: { value: SpokenJudging; label: 'spoken.judgingChoice' | 'spoken.judgingVerdict'; hint: 'spoken.judgingChoiceHint' | 'spoken.judgingVerdictHint' }[] = [{ value: 'choice', label: 'spoken.judgingChoice', hint: 'spoken.judgingChoiceHint' }, { value: 'verdict', label: 'spoken.judgingVerdict', hint: 'spoken.judgingVerdictHint' }];
</script>

<template>
	<section class="lobby">
		<div class="card players-card">
			<header class="card-head">
				<h2><AppIcon name="players" /> {{ t('spoken.lobbyTitle') }}</h2>
				<span class="muted">{{ t('spoken.count', { n: playersCount, max: state.maxPlayers }) }}</span>
			</header>
			<p class="muted hint">{{ t('spoken.orderHint') }}</p>

			<ol class="player-list">
				<li v-for="(player, index) in state.players" :key="player.id" class="player-row">
					<span class="order num">{{ index + 1 }}</span>
					<form v-if="editing === player.id" class="edit" @submit.prevent="saveEdit">
						<input ref="editInput" v-model="editName" :maxlength="MAX_NAME" :aria-label="t('spoken.rename', { name: player.name })" @blur="saveEdit" @keydown.esc="editing = null">
					</form>
					<button v-else type="button" class="name" :aria-label="t('spoken.rename', { name: player.name })" @click="startEdit(player)">
						<PlayerBadge :player="player" />
						<AppIcon class="pencil" name="pencil" />
					</button>
					<span class="row-tools">
						<button type="button" class="tool" :disabled="index === 0" :aria-label="t('spoken.moveUp', { name: player.name })" @click="emit('command', { type: 'move-player', playerId: player.id, delta: -1 })">▲</button>
						<button type="button" class="tool" :disabled="index === playersCount - 1" :aria-label="t('spoken.moveDown', { name: player.name })" @click="emit('command', { type: 'move-player', playerId: player.id, delta: 1 })">▼</button>
						<button type="button" class="tool danger" :aria-label="t('spoken.remove', { name: player.name })" @click="emit('command', { type: 'remove-player', playerId: player.id })"><AppIcon name="trash" /></button>
					</span>
				</li>
				<li v-if="!playersCount" class="empty muted">{{ t('spoken.empty') }}</li>
			</ol>

			<form class="add" @submit.prevent="add">
				<input v-model="newName" :maxlength="MAX_NAME" :placeholder="t('spoken.namePlaceholder')" :aria-label="t('spoken.namePlaceholder')" :disabled="playersCount >= state.maxPlayers">
				<BaseButton type="submit" :disabled="!newName.trim() || playersCount >= state.maxPlayers"><AppIcon name="plus" /> {{ t('spoken.add') }}</BaseButton>
			</form>
			<BaseButton variant="ghost" size="sm" :disabled="playersCount < 2" @click="emit('command', { type: 'shuffle-players' })"><AppIcon name="dice" /> {{ t('spoken.drawOrder') }}</BaseButton>
		</div>

		<div class="side">
			<div class="card">
				<h2><AppIcon name="gear" /> {{ t('spoken.settings') }}</h2>
				<fieldset class="field">
					<legend>{{ t('spoken.judging') }}</legend>
					<label v-for="option in JUDGING" :key="option.value" class="choice" :class="{ on: state.settings.judging === option.value }">
						<input type="radio" name="judging" :checked="state.settings.judging === option.value" @change="setting({ judging: option.value })">
						<span><strong>{{ t(option.label) }}</strong><span class="muted">{{ t(option.hint) }}</span></span>
					</label>
				</fieldset>
				<label class="toggle">
					<input type="checkbox" :checked="state.settings.rebound" @change="setting({ rebound: ($event.target as HTMLInputElement).checked })">
					<span><strong>{{ t('spoken.rebound') }}</strong><span class="muted">{{ t('spoken.reboundHint') }}</span></span>
				</label>
				<label class="toggle">
					<input type="checkbox" :checked="state.settings.shuffle" @change="setting({ shuffle: ($event.target as HTMLInputElement).checked })">
					<span><strong>{{ t('spoken.shuffle') }}</strong></span>
				</label>
				<label class="field">
					{{ t('spoken.rounds') }}
					<select :value="state.settings.rounds ?? ''" @change="setting({ rounds: Number(($event.target as HTMLSelectElement).value) || null })">
						<option value="">{{ t('spoken.roundsAll') }}</option>
						<option v-for="rounds in maxRounds" :key="rounds" :value="rounds">{{ rounds }}</option>
					</select>
				</label>
				<p v-if="playersCount >= 2 && !state.plannedRounds" class="plan warn"><AppIcon name="warning" /> {{ t('spoken.notEnough') }}</p>
				<p v-else-if="playersCount >= 2" class="plan">
					<AppIcon name="page" /> {{ tp('spoken.plan', state.plannedRounds, { turns: state.turnsCount }) }}
					<span v-if="unused > 0" class="muted">{{ tp('spoken.unused', unused) }}</span>
				</p>
			</div>

			<div class="card projector">
				<h2><AppIcon name="monitor" /> {{ t('spoken.projector') }}</h2>
				<p class="muted hint">{{ t('spoken.projectorHint') }}</p>
				<div class="projector-body">
					<QrCode class="qr" :value="projectorLink" :label="t('spoken.projectorQr')" />
					<div class="projector-actions">
						<p class="link selectable">{{ projectorLink }}</p>
						<div class="buttons">
							<BaseButton size="sm" variant="secondary" @click="openProjector"><AppIcon name="monitor" /> {{ t('spoken.openProjector') }}</BaseButton>
							<BaseButton size="sm" variant="ghost" @click="copyText(projectorLink, t('spoken.linkCopied'))"><AppIcon name="clipboard" /> {{ t('spoken.copyLink') }}</BaseButton>
						</div>
						<ProjectorStatus :count="state.displays" />
					</div>
				</div>
			</div>

			<BaseButton size="lg" variant="success" block :disabled="!canStart" :data-tip="canStart ? undefined : t('spoken.empty')" @click="emit('command', { type: 'start' })">
				<AppIcon name="play" /> {{ t('spoken.start') }}
			</BaseButton>
		</div>
	</section>
</template>

<style scoped>
.lobby {
	display: grid;
	flex: 1;
	grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
	gap: clamp(0.75rem, 2vw, 1.5rem);
	min-height: 0;
	padding: clamp(0.75rem, 2.5vw, 2rem);
	overflow-y: auto;
}

.card {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
	padding: clamp(1rem, 2vw, 1.5rem);
	border: 1px solid var(--border);
	border-radius: calc(var(--radius) * 1.5);
	background: color-mix(in srgb, var(--surface) 90%, transparent);
	box-shadow: var(--shadow);
}

.card h2 {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	margin: 0;
	font-size: 1.25rem;
}

.card-head {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	gap: 1rem;
}

.hint {
	margin: 0;
	font-size: 0.9rem;
}

.side {
	display: flex;
	flex-direction: column;
	gap: clamp(0.75rem, 2vw, 1.5rem);
}

.player-list {
	display: flex;
	flex-direction: column;
	gap: 0.4rem;
	margin: 0;
	padding: 0;
	list-style: none;
}

.player-row {
	display: flex;
	align-items: center;
	gap: 0.6rem;
	padding: 0.35rem 0.5rem;
	border-radius: var(--radius-sm);
	background: var(--surface-2);
	animation: pop-in 0.3s ease-out;
}

.order {
	width: 1.6rem;
	color: var(--text-muted);
	font-weight: 700;
	text-align: center;
}

.name {
	display: flex;
	flex: 1;
	align-items: center;
	gap: 0.5rem;
	min-width: 0;
	padding: 0.2rem;
	border: none;
	background: none;
	text-align: left;
	cursor: text;
}

.pencil {
	opacity: 0;
	color: var(--text-muted);
	transition: opacity 0.15s;
}

.name:hover .pencil,
.name:focus-visible .pencil {
	opacity: 1;
}

.edit {
	flex: 1;
}

.edit input {
	padding: 0.35rem 0.6rem;
}

.row-tools {
	display: flex;
	gap: 0.25rem;
}

.tool {
	display: grid;
	place-items: center;
	width: 2rem;
	height: 2rem;
	border: none;
	border-radius: 50%;
	background: var(--surface);
	font-size: 0.8rem;
	cursor: pointer;
}

.tool:disabled {
	opacity: 0.35;
	cursor: default;
}

.tool:enabled:hover {
	background: var(--accent);
	color: var(--on-accent);
}

.tool.danger:hover {
	background: var(--btn-danger);
	color: var(--on-color);
}

.empty {
	padding: 1rem;
	text-align: center;
}

.add {
	display: flex;
	gap: 0.5rem;
}

.field {
	display: flex;
	flex-direction: column;
	gap: 0.4rem;
	margin: 0;
	padding: 0;
	border: none;
}

.field legend {
	margin-bottom: 0.4rem;
	font-weight: 500;
}

.choice,
.toggle {
	display: flex;
	align-items: flex-start;
	gap: 0.6rem;
	padding: 0.6rem 0.75rem;
	border: 2px solid var(--border);
	border-radius: var(--radius-sm);
	cursor: pointer;
}

.choice.on {
	border-color: var(--accent-line);
}

.choice input,
.toggle input {
	margin-top: 0.3rem;
}

.choice span,
.toggle span {
	display: flex;
	flex-direction: column;
}

.choice .muted,
.toggle .muted {
	font-size: 0.85rem;
	font-weight: 400;
}

.plan {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.4rem;
	margin: 0;
	font-weight: 600;
}

.plan .muted {
	flex-basis: 100%;
	font-size: 0.85rem;
	font-weight: 400;
}

.plan.warn {
	color: var(--danger);
}

.projector-body {
	display: flex;
	align-items: center;
	gap: 1rem;
}

.qr {
	width: 8rem;
	flex-shrink: 0;
}

.projector-actions {
	display: flex;
	flex-direction: column;
	gap: 0.5rem;
	min-width: 0;
}

.link {
	margin: 0;
	font-family: var(--font-mono);
	font-size: 0.8rem;
	overflow-wrap: anywhere;
}

.buttons {
	display: flex;
	flex-wrap: wrap;
	gap: 0.5rem;
}

@media (max-width: 860px) {
	.lobby {
		grid-template-columns: 1fr;
		overflow: visible;
	}
}

@keyframes pop-in {
	from {
		opacity: 0;
		transform: scale(0.6);
	}
}
</style>
