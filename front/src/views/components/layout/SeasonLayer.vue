<script setup lang="ts">
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
import { onBeforeUnmount, watchEffect } from 'vue';
import { useRoute } from 'vue-router';
import { decorOn } from '@/utils/Decor';

type Decor = 'snow' | 'christmas' | 'newYear' | 'love' | 'spring' | 'fish' | 'beach' | 'school' | 'autumn' | 'halloween';
type Motion = 'fall' | 'rise' | 'swim' | 'glide';
type Shape = 'dot' | 'petal' | 'leaf' | 'confetti' | 'bubble';
type Ground = 'snow' | 'grass' | 'leaves' | 'night' | 'water' | 'ruler';
type Garland = 'lights' | 'bunting' | 'hearts';

interface Kind {
	motion: Motion;
	icon?: string;
	shape?: Shape;
}

// Sticker standing on the ground, `offset` vw from its side, `size` in rem. It sways, or bobs on water with `bob`.
interface Prop {
	icon: string;
	side: 'left' | 'right';
	offset: number;
	size: number;
	bob?: boolean;
}

interface Decoration {
	count: number;
	kinds: Kind[];
	ground?: Ground;
	garland?: Garland;
	sky?: string;
	props?: Prop[];
}

const SNOW: Kind[] = [
	{ motion: 'fall', shape: 'dot' },
	{ motion: 'fall', shape: 'dot' },
	{ motion: 'fall', shape: 'dot' },
	{ motion: 'fall', icon: 'snowflake' },
];

// Particles are picked from `kinds` in turn, so repeat a kind to make it more common.
const DECORS: Record<Decor, Decoration> = {
	snow: {
		count: 20,
		kinds: SNOW,
		ground: 'snow',
		props: [
			{
				icon: 'snowman', side: 'right', offset: 4, size: 4.2,
			},
		],
	},
	christmas: {
		count: 22,
		kinds: SNOW,
		ground: 'snow',
		garland: 'lights',
		props: [
			{
				icon: 'tree', side: 'left', offset: 2, size: 5,
			},
			{
				icon: 'tree', side: 'left', offset: 8, size: 3.4,
			},
			{
				icon: 'snowman', side: 'right', offset: 4, size: 4.2,
			},
		],
	},
	newYear: {
		count: 26,
		kinds: [{ motion: 'fall', shape: 'confetti' }],
		garland: 'bunting',
		sky: 'party',
	},
	love: {
		count: 10,
		kinds: [{ motion: 'rise', icon: 'heart' }],
		garland: 'hearts',
	},
	spring: {
		count: 12,
		kinds: [{ motion: 'fall', shape: 'petal' }],
		ground: 'grass',
		props: [
			{
				icon: 'flower', side: 'left', offset: 2, size: 3,
			},
			{
				icon: 'flower', side: 'left', offset: 7, size: 2.2,
			},
			{
				icon: 'flower', side: 'right', offset: 3, size: 3.2,
			},
			{
				icon: 'flower', side: 'right', offset: 9, size: 2.2,
			},
		],
	},
	fish: {
		count: 10,
		kinds: [
			{ motion: 'swim', icon: 'fish' },
			{ motion: 'swim', icon: 'fish' },
			{ motion: 'swim', icon: 'puffer' },
			{ motion: 'rise', shape: 'bubble' },
			{ motion: 'rise', shape: 'bubble' },
		],
		ground: 'water',
	},
	beach: {
		count: 0,
		kinds: [],
		ground: 'water',
		sky: 'sun',
		props: [
			{
				icon: 'beach-ball', side: 'left', offset: 6, size: 2.6, bob: true,
			},
			{
				icon: 'beach-ball', side: 'left', offset: 30, size: 2, bob: true,
			},
			{
				icon: 'beach-ball', side: 'right', offset: 18, size: 2.2, bob: true,
			},
			{
				icon: 'beach-ball', side: 'right', offset: 5, size: 2.8, bob: true,
			},
		],
	},
	school: {
		count: 8,
		kinds: [{ motion: 'fall', icon: 'pencil' }, { motion: 'glide', icon: 'paper-plane' }, { motion: 'fall', icon: 'page' }],
		ground: 'ruler',
		garland: 'bunting',
	},
	autumn: {
		count: 12,
		kinds: [{ motion: 'fall', shape: 'leaf' }],
		ground: 'leaves',
		props: [
			{
				icon: 'pumpkin', side: 'right', offset: 4, size: 3.2,
			},
		],
	},
	halloween: {
		count: 10,
		kinds: [{ motion: 'fall', shape: 'leaf' }, { motion: 'glide', icon: 'bat' }],
		ground: 'night',
		sky: 'moon',
		props: [
			{
				icon: 'pumpkin', side: 'left', offset: 3, size: 3.6,
			},
			{
				icon: 'pumpkin', side: 'right', offset: 4, size: 3,
			},
			{
				icon: 'pumpkin', side: 'right', offset: 10, size: 2.2,
			},
		],
	},
};

const TONES: Record<Shape, string[]> = {
	dot: ['var(--snow)'],
	petal: ['color-mix(in srgb, var(--color-1) 40%, white)', 'color-mix(in srgb, var(--color-1) 20%, white)', 'color-mix(in srgb, var(--color-4) 55%, white)'],
	leaf: ['var(--color-6)', 'var(--color-3)', 'color-mix(in srgb, var(--color-1) 70%, black)'],
	confetti: [
		'var(--color-1)',
		'var(--color-2)',
		'var(--color-3)',
		'var(--color-4)',
		'var(--color-5)',
		'var(--color-6)',
	],
	bubble: ['color-mix(in srgb, var(--color-2) 45%, white)'],
};

// Points where a lamp, flag or heart hangs on one swag of the garland (on the curve M0 4Q60 44 120 4).
const GARLAND_POINTS = [[30, 19], [60, 24], [90, 19]];
const SMALL_HEART = 'M6 12C2 9 0 6 0 3.5C0 1.5 1.5 0 3 0C4.5 0 5.5 1 6 2.5C6.5 1 7.5 0 9 0C10.5 0 12 1.5 12 3.5C12 6 10 9 6 12Z';

// By date, northern hemisphere. February outside the 14th has no decoration.
const decorFor = (date: Date): Decor | null => {
	const month = date.getMonth() + 1;
	const day = date.getDate();
	if ((month === 12 && day === 31) || (month === 1 && day === 1)) {
		return 'newYear';
	}
	if (month === 12) {
		return 'christmas';
	}
	if (month === 1) {
		return 'snow';
	}
	if (month === 2) {
		return day === 14 ? 'love' : null;
	}
	if (month === 4 && day === 1) {
		return 'fish';
	}
	if (month <= 5) {
		return 'spring';
	}
	if (month <= 8) {
		return 'beach';
	}
	if (month === 9) {
		return 'school';
	}

	return month === 10 && day >= 25 ? 'halloween' : 'autumn';
};

// "?decor=christmas" previews another decoration.
const forced = new URLSearchParams(location.search).get('decor') as Decor | null;
const decor = forced && forced in DECORS ? forced : decorFor(new Date());
const scene = decor ? DECORS[decor] : null;

// App.vue mounts this twice: once as the fixed sky layer (particles, garland, sky icon, title stickers),
// once with `ground` between the page and the footer, for the home page's ground strip.
const props = defineProps<{ ground?: boolean }>();

// data-decor on <html> drives the small sticker on page titles (unscoped styles below).
const route = useRoute();
watchEffect(() => {
	if (props.ground) {
		return;
	}
	if (decor && decorOn.titles && !route.meta.immersive) {
		document.documentElement.dataset.decor = decor;
	} else {
		delete document.documentElement.dataset.decor;
	}
});
onBeforeUnmount(() => {
	if (props.ground) {
		return;
	}
	delete document.documentElement.dataset.decor;
});

const between = (min: number, max: number): number => min + Math.random() * (max - min);

const sizeOf = (kind: Kind): number => kind.icon ? between(0.9, 1.5) : between(0.25, 0.6);

const particles = scene && !props.ground ? Array.from({ length: scene.count }, (_, particleIndex) => {
	const kind = scene.kinds[particleIndex % scene.kinds.length];
	const tones = kind.shape ? TONES[kind.shape] : [''];
	// Every other fish swims right to left, mirrored.
	const flipped = kind.motion === 'swim' && particleIndex % 2 === 1;

	return {
		...kind,
		style: {
			'--x': `${between(0, 100)}vw`,
			'--y': `${between(10, 85)}vh`,
			'--size': `${sizeOf(kind)}rem`,
			'--duration': `${between(10, 22)}s`,
			'--delay': `${-between(0, 20)}s`,
			'--sway': `${between(-6, 6)}vw`,
			'--tone': tones[particleIndex % tones.length],
			'--flip': flipped ? '-1' : '1',
			'--direction': flipped ? 'reverse' : 'normal',
		},
	};
}) : [];
</script>

<template>
	<div v-if="scene?.ground && ground && decorOn.ground && $route.path === '/'" class="decor strip" aria-hidden="true">
			<template v-if="scene.ground === 'water'">
				<svg v-for="wave in 2" :key="wave" class="ground waves" viewBox="0 0 200 20" preserveAspectRatio="none">
					<path d="M0 10Q12.5 0 25 10T50 10T75 10T100 10T125 10T150 10T175 10T200 10V20H0Z" />
				</svg>
			</template>
			<div v-else-if="scene.ground === 'ruler'" class="ground ruler"></div>
			<svg v-else-if="scene.ground" class="ground mounds" :class="scene.ground" viewBox="0 0 100 20" preserveAspectRatio="none">
				<path d="M0 20V11Q8 4 17 10T34 9T51 11T68 8T85 10T100 9V20Z" />
			</svg>
			<AppIcon
				v-for="(prop, propIndex) in scene.props"
				:key="propIndex"
				:name="prop.icon"
				class="prop"
				:class="{ bob: prop.bob }"
				:style="{ [prop.side]: `${prop.offset}vw`, '--size': `${prop.size}rem`, '--delay': `${-propIndex * 1.3}s` }"
			/>
	</div>
	<div v-if="scene && !ground && !$route.meta.immersive" class="decor" :class="decor" aria-hidden="true">
		<div v-if="scene.garland && decorOn.scenery" class="garland" :class="scene.garland">
			<svg v-for="swag in 16" :key="swag" viewBox="0 0 120 50" class="swag">
				<path class="string" d="M0 4Q60 44 120 4" />
				<g v-for="(point, pointIndex) in GARLAND_POINTS" :key="pointIndex" :class="`bulb tone-${(swag * 3 + pointIndex) % 5}`">
					<template v-if="scene.garland === 'lights'">
						<rect :x="point[0] - 2.5" :y="point[1] - 1" width="5" height="4" rx="1" />
						<ellipse :cx="point[0]" :cy="point[1] + 9" rx="4.5" ry="7" />
					</template>
					<polygon v-else-if="scene.garland === 'bunting'" :points="`${point[0] - 8},${point[1] - 3} ${point[0] + 8},${point[1] - 3} ${point[0]},${point[1] + 13}`" />
					<path v-else :d="SMALL_HEART" :transform="`translate(${point[0] - 6} ${point[1] - 2})`" />
				</g>
			</svg>
		</div>
		<AppIcon v-if="scene.sky && decorOn.scenery" :name="scene.sky" class="sky" :class="scene.sky" />
		<div v-if="decorOn.particles && decorOn.motion" class="particles">
			<span v-for="(particle, particleIndex) in particles" :key="particleIndex" :class="[particle.motion, particle.shape, particle.icon]" :style="particle.style">
				<AppIcon v-if="particle.icon" :name="particle.icon" />
			</span>
		</div>
	</div>
</template>

<style scoped>
.decor {
	--snow: white;
}

[data-theme='light'] .decor {
	--snow: color-mix(in srgb, var(--color-2) 30%, white);
}

.particles,
.sky {
	position: fixed;
	z-index: -1;
	pointer-events: none;
}

/* Particles */

.particles {
	inset: 0;
	overflow: hidden;
}

.particles span {
	position: absolute;
	font-size: var(--size);
	animation-duration: var(--duration);
	animation-timing-function: linear;
	animation-delay: var(--delay);
	animation-iteration-count: infinite;
	will-change: transform;
}

.particles .app-icon {
	display: block;
	opacity: 0.55;
}

.particles .beach-ball .app-icon {
	opacity: 0.8;
}

.fall {
	top: -3rem;
	left: var(--x);
	animation-name: fall;
}

.rise {
	bottom: -3rem;
	left: var(--x);
	animation-name: rise;
}

.swim {
	top: var(--y);
	left: -4rem;
	animation-name: swim;
	animation-direction: var(--direction);
}

.swim .app-icon {
	scale: var(--flip) 1;
	animation: wiggle 2s ease-in-out infinite;
}

.glide {
	top: calc(var(--y) - 40vh);
	left: -4rem;
	animation-name: glide;
}

.paper-plane .app-icon {
	rotate: 35deg;
}

.bat .app-icon {
	animation: wiggle 0.6s ease-in-out infinite;
}

.dot,
.petal,
.leaf,
.confetti,
.bubble {
	width: var(--size);
	height: var(--size);
	background: var(--tone);
	opacity: 0.6;
}

.dot {
	border-radius: 50%;
}

.petal {
	border-radius: 70% 0 70% 0;
}

.leaf {
	width: calc(var(--size) * 1.4);
	height: calc(var(--size) * 1.4);
	border-radius: 0 80% 0 80%;
}

.confetti {
	height: calc(var(--size) * 0.5);
	border-radius: 2px;
}

.bubble {
	border: 2px solid var(--tone);
	border-radius: 50%;
	background: none;
}

/* Garland hanging under the header */

/* Hangs from the bottom edge of the header pill (TopBar: bottom padding 0.4rem) and follows it while scrolling,
   just under the header (z-index 50) and above the page. Ends fade out under the pill's round corners. */
.garland {
	position: fixed;
	top: calc(var(--header-height) - 0.85rem);
	left: 0;
	right: 0;
	z-index: 49;
	width: min(100% - 2 * clamp(0.5rem, 2vw, 1.25rem) - 2rem, 72rem);
	margin-inline: auto;
	display: flex;
	justify-content: center;
	overflow: hidden;
	pointer-events: none;
	mask-image: linear-gradient(to right, transparent, black 2rem, black calc(100% - 2rem), transparent);
}

.swag {
	flex: none;
	width: 9rem;
	overflow: visible;
}

.string {
	fill: none;
	stroke: var(--text-muted);
	stroke-width: 1.5;
}

.lights .string {
	stroke: color-mix(in srgb, var(--color-4) 60%, black);
	stroke-width: 2.5;
}

.bulb rect {
	fill: var(--text-muted);
}

.tone-0 {
	fill: var(--color-1);
}

.tone-1 {
	fill: var(--color-3);
}

.tone-2 {
	fill: var(--color-2);
}

.tone-3 {
	fill: var(--color-4);
}

.tone-4 {
	fill: var(--color-6);
}

.lights ellipse {
	animation: twinkle 2.4s ease-in-out infinite;
}

.lights .tone-1 ellipse {
	animation-delay: -0.6s;
}

.lights .tone-2 ellipse {
	animation-delay: -1.2s;
}

.lights .tone-3 ellipse {
	animation-delay: -1.8s;
}

.lights .tone-4 ellipse {
	animation-delay: -0.3s;
}

.bunting polygon {
	opacity: 0.85;
}

.hearts .bulb {
	fill: var(--color-1);
}

.hearts .tone-1,
.hearts .tone-3 {
	fill: color-mix(in srgb, var(--color-1) 45%, white);
}

/* Sky, ground and props */

.sky {
	top: 5.5rem;
	right: 2rem;
	font-size: clamp(3rem, 8vw, 6rem);
	opacity: 0.55;
	animation: float 6s ease-in-out infinite;
}

.sky.party {
	opacity: 0.9;
}

.sky.sun {
	animation: spin 60s linear infinite;
}

/* In the page flow just above the footer, so the footer text never sits on the ground. */
.strip {
	position: relative;
	z-index: -1;
	height: 3.5rem;
	overflow-x: clip;
	pointer-events: none;
}

.ground,
.prop {
	position: absolute;
}

.ground {
	bottom: 0;
	left: 0;
	width: 100%;
	height: 2.2rem;
}

.mounds.snow {
	fill: var(--snow);
	opacity: 0.85;
}

.mounds.grass {
	fill: color-mix(in srgb, var(--color-4) 45%, transparent);
}

.mounds.leaves {
	fill: color-mix(in srgb, var(--color-6) 45%, transparent);
}

.mounds.night {
	fill: color-mix(in srgb, var(--color-5) 40%, transparent);
}

.waves {
	width: 200%;
	height: 3.5rem;
	fill: color-mix(in srgb, var(--color-2) 22%, transparent);
	animation: tide 14s linear infinite;
}

.waves + .waves {
	height: 2.4rem;
	fill: color-mix(in srgb, var(--color-2) 30%, transparent);
	animation-duration: 9s;
	animation-direction: reverse;
}

/* A ruler lying along the bottom: long tick every 2rem, short one in between. */
.ruler {
	height: 1.6rem;
	border-top: 2px solid color-mix(in srgb, var(--color-3) 70%, black);
	background:
		repeating-linear-gradient(to right, var(--text) 0 2px, transparent 2px 2rem) top / 100% 0.8rem no-repeat,
		repeating-linear-gradient(to right, var(--text) 0 1px, transparent 1px 0.5rem) top / 100% 0.4rem no-repeat,
		color-mix(in srgb, var(--color-3) 55%, transparent);
	opacity: 0.6;
}

.prop {
	/* Low enough that the sticker's base sinks into the ground mounds instead of floating above them. */
	bottom: 0.35rem;
	font-size: min(var(--size), 12vw);
	transform-origin: bottom center;
	animation: sway 4s ease-in-out var(--delay) infinite;
}

.prop.bob {
	bottom: 1.2rem;
	animation-name: bob;
}

/* Keyframes */

@keyframes fall {
	to {
		transform: translate(var(--sway), calc(100dvh + 6rem)) rotate(540deg);
	}
}

@keyframes rise {
	to {
		transform: translate(var(--sway), calc(-100dvh - 6rem));
	}
}

@keyframes swim {
	to {
		transform: translateX(calc(100vw + 8rem));
	}
}

@keyframes glide {
	to {
		transform: translate(calc(100vw + 8rem), 60vh);
	}
}

@keyframes wiggle {
	50% {
		transform: translateY(-0.25em);
	}
}

@keyframes bob {
	50% {
		transform: translateY(-0.6rem) rotate(20deg);
	}
}

@keyframes twinkle {
	50% {
		opacity: 0.35;
	}
}

@keyframes spin {
	to {
		rotate: 360deg;
	}
}

@keyframes float {
	50% {
		transform: translateY(-0.5rem);
	}
}

@keyframes sway {
	25% {
		rotate: -3deg;
	}

	75% {
		rotate: 3deg;
	}
}

@keyframes tide {
	to {
		transform: translateX(-50%);
	}
}

/* The global reduced-motion rule would make the infinite particle loops flicker: drop them, keep the still decorations. */
@media (prefers-reduced-motion: reduce) {
	.particles {
		display: none;
	}
}
</style>

<style>
/* Small sticker perched at the end of every page title (h1), tilted, raised like an exponent. */
[data-decor] h1::after {
	content: '';
	display: inline-block;
	width: 0.7em;
	height: 0.7em;
	margin-left: 0.2em;
	vertical-align: 0.6em;
	background: center / contain no-repeat;
	rotate: 14deg;
}

[data-decor='snow'] h1::after {
	background-image: url('@/shared/icons/snowflake.svg');
}

[data-decor='newYear'] h1::after {
	background-image: url('@/shared/icons/party.svg');
}

[data-decor='love'] h1::after {
	background-image: url('@/shared/icons/heart.svg');
}

[data-decor='spring'] h1::after {
	background-image: url('@/shared/icons/flower.svg');
}

[data-decor='fish'] h1::after {
	background-image: url('@/shared/icons/fish.svg');
}

[data-decor='beach'] h1::after {
	background-image: url('@/shared/icons/sun.svg');
}

[data-decor='school'] h1::after {
	background-image: url('@/shared/icons/pencil.svg');
}

[data-decor='autumn'] h1::after {
	background-image: url('@/shared/icons/pumpkin.svg');
}

[data-decor='halloween'] h1::after {
	background-image: url('@/shared/icons/bat.svg');
}

/* Christmas: a Santa hat on the first letter instead. */
[data-decor='christmas'] h1::after {
	content: none;
}

[data-decor='christmas'] h1::before {
	content: '';
	display: inline-block;
	width: 0.8em;
	height: 0.8em;
	margin-right: -0.5em;
	vertical-align: 0.45em;
	position: relative;
	z-index: 1;
	background: url('@/shared/icons/santa-hat.svg') center / contain no-repeat;
	rotate: -20deg;
}
</style>
