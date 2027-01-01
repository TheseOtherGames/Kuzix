import { reactive } from 'vue';
import { decorOn } from '@/utils/Decor';

// Kubi, the mascot: one global state read by KuzixMascot.vue. Any page can make it talk with say() or move with act().
export type MascotMood = 'happy' | 'excited' | 'surprised' | 'thinking' | 'sad' | 'sleepy';
export type MascotMove = 'idle' | 'wave' | 'jump' | 'dance' | 'spin' | 'shake';

// A button under the line, e.g. "Show me".
export interface MascotAction {
	label: string;
	run: () => void;
}

export interface MascotLineOptions {
	mood?: MascotMood;
	move?: MascotMove;
	durationMs?: number;
	action?: MascotAction;
}

interface MascotLine extends MascotLineOptions {
	text: string;
}

// How long each move plays before going back to idle.
const MOVE_MS: Record<MascotMove, number> = {
	idle: 0,
	wave: 1600,
	jump: 700,
	dance: 1800,
	spin: 900,
	shake: 600,
};
const TYPE_MS = 32;
const READ_MS_PER_CHAR = 55;
const MIN_READ_MS = 2500;
// Time to reach the button of a line that has one.
const ACTION_MS = 8000;

export const mascot = reactive({
	mood: 'happy' as MascotMood,
	move: 'idle' as MascotMove,
	// Bumped on every act(), so the same move can play twice in a row.
	beat: 0,
	line: null as string | null,
	action: null as MascotAction | null,
	// Characters of `line` typed so far.
	shown: 0,
});

const queue: MascotLine[] = [];
let moveTimer = 0;
let typeTimer = 0;
let lineTimer = 0;

const instantText = (): boolean => !decorOn.motion || matchMedia('(prefers-reduced-motion: reduce)').matches;

export const act = (move: MascotMove, mood?: MascotMood): void => {
	if (mood) {
		mascot.mood = mood;
	}
	mascot.move = move;
	mascot.beat++;
	clearTimeout(moveTimer);
	if (move !== 'idle') {
		moveTimer = window.setTimeout(() => {
			mascot.move = 'idle';
			if (mascot.line === null) {
				mascot.mood = 'happy';
			}
		}, MOVE_MS[move]);
	}
};

// A short reaction to what just happened (see Toast.ts). Never cuts a line.
export const react = (move: MascotMove, mood: MascotMood): void => {
	if (mascot.line === null) {
		act(move, mood);
	}
};

const next = (): void => {
	clearInterval(typeTimer);
	clearTimeout(lineTimer);
	const line = queue.shift();
	if (!line) {
		mascot.line = null;
		mascot.action = null;
		mascot.mood = 'happy';

		return;
	}
	mascot.line = line.text;
	mascot.action = line.action ?? null;
	mascot.shown = 0;
	act(line.move ?? 'idle', line.mood ?? 'happy');
	const readMs = line.durationMs ?? Math.max(MIN_READ_MS, line.text.length * READ_MS_PER_CHAR) + (line.action ? ACTION_MS : 0);
	if (instantText()) {
		mascot.shown = line.text.length;
		lineTimer = window.setTimeout(next, readMs);

		return;
	}
	typeTimer = window.setInterval(() => {
		mascot.shown++;
		if (mascot.shown >= line.text.length) {
			clearInterval(typeTimer);
			lineTimer = window.setTimeout(next, readMs);
		}
	}, TYPE_MS);
};

// Queues a line: lines play one after the other, each typed out then held long enough to read.
export const say = (text: string, options: MascotLineOptions = {}): void => {
	if (!decorOn.mascot) {
		return;
	}
	queue.push({ text, ...options });
	if (mascot.line === null) {
		next();
	}
};

// Drops the current line and everything queued.
export const hush = (): void => {
	queue.length = 0;
	next();
};
