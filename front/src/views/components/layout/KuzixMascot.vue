<script setup lang="ts">
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import BaseButton from '@/views/components/utils/form/BaseButton.vue';
import { act, hush, mascot, say } from '@/utils/Mascot';
import { BROWS, CHEEKS, EYES, MOUTHS, PUPILS, SNORES, TALKING_MOUTH, TEXTURE_URL } from '@/utils/MascotArt';
import type { MascotMood, MascotMove } from '@/utils/Mascot';
import type { MessageKey } from '@/locales/en';
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { t } from '@/i18n';
import { firstVisitTip, nextTip, resetTips, topicOf } from '@/utils/Helper';

const POKE_LINES = 6;
const POKE_MOVES: MascotMove[] = [
	'jump',
	'dance',
	'spin',
	'shake',
	'wave',
];
const CUBE_SIDES = [
	'front',
	'back',
	'left',
	'right',
	'top',
	'bottom',
];
const SLEEP_AFTER_MS = 60_000;
const FIDGET_MS = 15_000;
const GREETED_KEY = 'kuzix-mascot-hi';
// Lets the page settle first. After the greeting, so that one always comes first.
const FIRST_TIP_MS = 1800;
// Pages with a bar stuck to the bottom of small screens: Kubi sits above it.
const BOTTOM_BAR_TOPICS = ['editor', 'form', 'profile'];

const route = useRoute();
const topic = computed(() => topicOf(route.matched[0]?.path));
const svg = ref<SVGSVGElement | null>(null);
const mover = ref<HTMLElement | null>(null);
const look = ref({ x: 0, y: 0 });
const blinking = ref(false);
const sleeping = ref(false);
const replaying = ref(false);
let lastPoke = -1;
let blinkTimer = 0;
let sleepTimer = 0;
let greetTimer = 0;
let fidgetTimer = 0;
let tipTimer = 0;

const talking = computed(() => mascot.line !== null && mascot.shown < mascot.line.length);
const mood = computed<MascotMood>(() => (sleeping.value && !mascot.line ? 'sleepy' : mascot.mood));
const eyes = computed(() => {
	if (mood.value === 'excited') {
		return 'smiling';
	}
	if (blinking.value || mood.value === 'sleepy') {
		return 'closed';
	}

	return mood.value === 'surprised' ? 'wide' : 'open';
});
const faceLayers = computed(() => [...CHEEKS, ...(BROWS[mood.value] ?? []), ...EYES[eyes.value]]);
const pupils = computed(() => (mood.value === 'thinking' ? { x: 1, y: -1 } : look.value));

// Every act() restarts the move animation, even the same move twice in a row.
watch(() => mascot.beat, async () => {
	replaying.value = true;
	await nextTick();
	mover.value?.getBoundingClientRect();
	replaying.value = false;
});

const poke = (): void => {
	let index = Math.floor(Math.random() * POKE_LINES);
	if (index === lastPoke) {
		index = (index + 1) % POKE_LINES;
	}
	lastPoke = index;
	hush();
	say(t(`mascot.poke.${index}` as MessageKey), { mood: 'excited', move: POKE_MOVES[index % POKE_MOVES.length] });
};

// A click asks for help; once the page has nothing more to say, Kubi just plays.
const help = (): void => {
	const tip = nextTip(topic.value);
	if (!tip) {
		poke();

		return;
	}
	hush();
	say(tip.text, { mood: 'happy', move: 'jump', ...tip });
};

const runAction = (): void => {
	const action = mascot.action;
	hush();
	action?.run();
};

// A new page: what was said about the last one no longer applies.
watch(topic, (current) => {
	hush();
	resetTips();
	clearTimeout(tipTimer);
	if (current) {
		tipTimer = window.setTimeout(() => {
			const tip = firstVisitTip(current);
			if (tip) {
				say(tip.text, { move: 'wave' });
			}
		}, FIRST_TIP_MS);
	}
}, { immediate: true });

const blinkLoop = (): void => {
	blinkTimer = window.setTimeout(() => {
		blinking.value = true;
		window.setTimeout(() => {
			blinking.value = false;
		}, 150);
		blinkLoop();
	}, 2500 + Math.random() * 3000);
};

const resetSleep = (): void => {
	clearTimeout(sleepTimer);
	if (sleeping.value) {
		sleeping.value = false;
		act('jump', 'surprised');
	}
	sleepTimer = window.setTimeout(() => {
		sleeping.value = true;
	}, SLEEP_AFTER_MS);
};

// Left alone, Kubi hops now and then.
const fidget = (): void => {
	if (!mascot.line && !sleeping.value) {
		act('jump');
	}
};

const follow = (event: PointerEvent): void => {
	resetSleep();
	const box = svg.value?.getBoundingClientRect();
	if (!box) {
		return;
	}
	// Whole pixels only: the pupils sit on the same grid as the rest of the face.
	const snap = (distance: number): number => Math.max(-1, Math.min(1, Math.round(distance / 200)));
	look.value = {
		x: snap(event.clientX - (box.left + box.width / 2)),
		y: snap(event.clientY - (box.top + box.height / 2)),
	};
};

onMounted(() => {
	blinkLoop();
	resetSleep();
	fidgetTimer = window.setInterval(fidget, FIDGET_MS);
	window.addEventListener('pointermove', follow, { passive: true });
	window.addEventListener('keydown', resetSleep, { passive: true });
	window.addEventListener('scroll', resetSleep, { passive: true });
	if (!sessionStorage.getItem(GREETED_KEY)) {
		greetTimer = window.setTimeout(() => {
			sessionStorage.setItem(GREETED_KEY, '1');
			say(t('mascot.hello'), { mood: 'excited', move: 'wave' });
		}, 1500);
	}
});

onUnmounted(() => {
	clearTimeout(blinkTimer);
	clearTimeout(sleepTimer);
	clearTimeout(greetTimer);
	clearTimeout(tipTimer);
	clearInterval(fidgetTimer);
	window.removeEventListener('pointermove', follow);
	window.removeEventListener('keydown', resetSleep);
	window.removeEventListener('scroll', resetSleep);
	hush();
});
</script>

<template>
	<div class="dock" :class="{ raised: topic && BOTTOM_BAR_TOPICS.includes(topic) }">
		<Transition name="bubble">
			<div v-if="mascot.line" class="bubble" @click="hush">
				<!-- The full line, invisible, holds the bubble at its final size while the typed copy fills in on top. -->
				<p class="text" aria-hidden="true">
					<span class="ghost">{{ mascot.line }}</span>
					<span>{{ mascot.line.slice(0, mascot.shown) }}</span>
				</p>
				<BaseButton v-if="mascot.action" class="action" size="sm" @click.stop="runAction">{{ mascot.action.label }}</BaseButton>
				<button type="button" class="hush" :aria-label="t('mascot.hush')" @click.stop="hush">
					<AppIcon name="cross" />
				</button>
			</div>
		</Transition>
		<p class="sr-only" role="status" aria-live="polite">{{ mascot.line ?? '' }}</p>
		<button type="button" class="kubi" :class="`mood-${mood}`" :aria-label="t('mascot.label')" @click="help">
			<span ref="mover" class="mover" :class="replaying ? '' : `move-${mascot.move}`">
				<span class="glow" />
				<span class="shadow" />
				<span class="scene">
					<span class="cube" :style="{ '--texture': TEXTURE_URL }">
						<span v-for="side in CUBE_SIDES" :key="side" class="side" :class="side" />
					</span>
					<!-- Stays turned to the viewer, just in front of the cube, while the cube rotates behind it. -->
					<svg ref="svg" class="face" viewBox="0 0 16 12" shape-rendering="crispEdges" aria-hidden="true">
						<path v-for="(layer, index) in faceLayers" :key="index" :style="{ fill: layer.fill }" :d="layer.path" />
						<g v-if="eyes === 'open' || eyes === 'wide'" :style="{ transform: `translate(${pupils.x}px, ${pupils.y}px)` }">
							<path v-for="(layer, index) in PUPILS" :key="index" :style="{ fill: layer.fill }" :d="layer.path" />
						</g>
						<g :class="{ talk: talking }">
							<path v-for="(layer, index) in talking ? TALKING_MOUTH : MOUTHS[mood]" :key="index" :style="{ fill: layer.fill }" :d="layer.path" />
						</g>
					</svg>
				</span>
				<!-- Outside the 3D scene, where browsers cut off what sticks out of the cube. -->
				<svg v-if="mood === 'sleepy'" class="snores" viewBox="0 0 10 14" shape-rendering="crispEdges" aria-hidden="true">
					<g v-for="(snore, index) in SNORES" :key="index" class="snore">
						<path v-for="layer in snore" :key="layer.path" :style="{ fill: layer.fill }" :d="layer.path" />
					</g>
				</svg>
			</span>
		</button>
	</div>
</template>

<style scoped>
.dock {
	position: fixed;
	left: 0.75rem;
	bottom: 0.75rem;
	z-index: 60;
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 0.3rem;
	pointer-events: none;
}

.dock > * {
	pointer-events: auto;
}

.kubi {
	/* Size of one art pixel. Whole screen pixels keep the grid even. */
	--px: 4px;
	--edge: calc(var(--px) * 16);
	width: calc(var(--edge) * 1.7);
	padding: 0;
	border: none;
	background: none;
	cursor: pointer;
	border-radius: var(--radius);
}

.kubi:focus-visible {
	outline: 3px solid var(--focus-ring);
	outline-offset: 2px;
}

.kubi:hover .glow {
	opacity: 1;
}

.mover {
	position: relative;
	display: block;
	height: calc(var(--edge) * 1.85);
}

/* Fixed colours like the avatar parts: Kubi looks the same in both themes. */
.glow {
	position: absolute;
	inset: -12%;
	border-radius: 50%;
	background: radial-gradient(closest-side, rgba(61, 139, 255, 0.5), rgba(61, 139, 255, 0.16) 60%, transparent);
	opacity: 0.7;
	transition: opacity 0.3s;
}

.shadow {
	position: absolute;
	left: calc(50% - var(--px) * 7);
	bottom: 0;
	width: calc(var(--px) * 14);
	height: calc(var(--px) * 2);
	background: #1a5fd6;
	opacity: 0.35;
	/* Ellipse with pixel steps. */
	clip-path: polygon(0 0, 100% 0, 100% 50%, 85.71% 50%, 85.71% 100%, 14.29% 100%, 14.29% 50%, 0 50%);
}

.scene {
	position: absolute;
	inset: 0 0 8%;
	display: grid;
	place-items: center;
	perspective: calc(var(--edge) * 7);
	transform-style: preserve-3d;
	animation: hover 4s ease-in-out infinite;
}

.mood-sleepy .scene {
	animation-duration: 7s;
}

/* No opacity or filter here: either one would flatten the 3D. */
.cube {
	grid-area: 1 / 1;
	position: relative;
	width: var(--edge);
	height: var(--edge);
	transform: rotateX(-24deg) rotateY(32deg);
	transform-style: preserve-3d;
	animation: turn 24s linear infinite;
}

.side {
	position: absolute;
	inset: 0;
	background: var(--shade, transparent) var(--texture) 0 0 / 100% 100%;
	image-rendering: pixelated;
	transform: var(--turn) translateZ(calc(var(--edge) / 2));
}

.left,
.right {
	--shade: rgba(20, 60, 190, 0.16);
}

.top {
	--shade: rgba(170, 215, 255, 0.25);
}

.front {
	--turn: rotateY(0deg);
}

.back {
	--turn: rotateY(180deg);
}

.left {
	--turn: rotateY(-90deg);
}

.right {
	--turn: rotateY(90deg);
}

.top {
	--turn: rotateX(90deg);
}

.bottom {
	--turn: rotateX(-90deg);
}

.face {
	grid-area: 1 / 1;
	width: var(--edge);
	/* In front of the nearest corner, so the texture never covers it. Scaled back down for the perspective. */
	transform: translateZ(var(--edge)) scale(0.84);
	overflow: visible;
}

.snores {
	position: absolute;
	left: calc(50% + var(--px) * 9);
	top: calc(var(--px) * -5);
	width: calc(var(--px) * 10);
}

.talk {
	transform-box: fill-box;
	transform-origin: center;
	animation: talk 0.3s steps(2, jump-none) infinite alternate;
}

.snore {
	animation: float 2s ease-in-out infinite;
}

.snore + .snore {
	animation-delay: 1s;
}

.move-wave {
	animation: wave 0.8s ease-in-out 2;
}

.move-jump {
	animation: jump 0.7s cubic-bezier(0.3, 0, 0.4, 1);
}

.move-jump .shadow {
	animation: shrink 0.7s ease-in-out;
}

.move-dance {
	animation: dance 0.45s ease-in-out 4;
}

.move-spin {
	animation: spin 0.9s ease-in-out;
}

.move-shake {
	animation: shake 0.15s ease-in-out 4;
}

.bubble {
	position: relative;
	max-width: min(17rem, calc(100vw - 2rem));
	margin-left: 1.2rem;
	padding: 0.65rem 2.2rem 0.65rem 0.9rem;
	border: 2px solid var(--border);
	border-radius: var(--radius);
	background: var(--surface);
	color: var(--text);
	box-shadow: 0 0.3rem 0 color-mix(in srgb, #3d8bff 55%, black);
	font-weight: 600;
	line-height: 1.35;
	cursor: pointer;
	transform-origin: 1rem 100%;
}

/* Tail pointing down at the mascot. */
.bubble::after {
	content: '';
	position: absolute;
	left: 1.4rem;
	bottom: -0.55rem;
	width: 1rem;
	height: 1rem;
	background: var(--surface);
	border-right: 2px solid var(--border);
	border-bottom: 2px solid var(--border);
	transform: rotate(45deg);
}

.text {
	display: grid;
	margin: 0;
}

.text > span {
	grid-area: 1 / 1;
}

.action {
	margin-top: 0.6rem;
}

.ghost {
	visibility: hidden;
}

.hush {
	position: absolute;
	top: 0.4rem;
	right: 0.4rem;
	display: grid;
	place-items: center;
	width: 1.5rem;
	height: 1.5rem;
	padding: 0;
	border: none;
	border-radius: 50%;
	background: var(--surface-2);
	color: var(--text-muted);
	font-size: 0.7rem;
	cursor: pointer;
	transition: transform 0.2s, color 0.15s;
}

.hush:hover {
	color: var(--text);
	transform: rotate(90deg);
}

.sr-only {
	position: absolute;
	width: 1px;
	height: 1px;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
}

.bubble-enter-active {
	animation: pop 0.35s cubic-bezier(0.3, 1.6, 0.5, 1);
}

.bubble-leave-active {
	animation: pop 0.2s ease-in reverse;
}

@keyframes pop {
	from {
		opacity: 0;
		transform: scale(0.4);
	}
}
@keyframes talk {
	from {
		transform: scaleY(0.34);
	}
}
@keyframes float {
	from {
		opacity: 0;
		transform: translateY(1px);
	}

	50% {
		opacity: 1;
	}

	to {
		opacity: 0;
		transform: translateY(-2px);
	}
}
@keyframes shrink {
	50% {
		transform: scale(0.6);
		opacity: 0.15;
	}
}
@keyframes dance {
	25% {
		transform: rotate(-9deg) translateX(-6%);
	}

	75% {
		transform: rotate(9deg) translateX(6%);
	}
}
@keyframes spin {
	to {
		transform: rotateY(360deg);
	}
}
@keyframes shake {
	25% {
		transform: translateX(-6%) rotate(-4deg);
	}

	75% {
		transform: translateX(6%) rotate(4deg);
	}
}

@keyframes jump {
	15% {
		transform: scale(1.1, 0.85);
	}

	50% {
		transform: translateY(-28%) scale(0.95, 1.08);
	}

	85% {
		transform: scale(1.08, 0.9);
	}
}

@keyframes wave {
	25% {
		transform: rotate(-14deg);
	}

	75% {
		transform: rotate(14deg);
	}
}

@keyframes hover {
	50% {
		transform: translateY(-5%);
	}
}

@keyframes turn {
	from {
		transform: rotateX(-24deg) rotateY(32deg);
	}

	to {
		transform: rotateX(-24deg) rotateY(392deg);
	}
}

/* Small enough to fit in the margin beside the page on a laptop. */
@media (max-width: 1400px) {
	.dock {
		left: 0.25rem;
	}

	.kubi {
		--px: 3px;
	}
}

/* No margin left: stay above the bar stuck to the bottom. */
@media (max-width: 1240px) {
	.dock.raised {
		bottom: 8.5rem;
	}
}

/* The editor bar is taller here, and grows with its "Unsaved changes" row. */
@media (max-width: 900px) {
	.dock.raised {
		bottom: 11.5rem;
	}
}

/* main.css only shortens animations here, which would make endless ones flicker. */
@media (prefers-reduced-motion: reduce) {
	.scene,
	.cube,
	.talk,
	.snore {
		animation: none;
	}
}
</style>
