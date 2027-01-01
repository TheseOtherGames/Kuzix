import type { MascotMood } from '@/utils/Mascot';

// Kubi's pixel art: every sprite is a list of rows, one character per pixel, a space is empty.
export interface PixelLayer {
	fill: string;
	path: string;
}

const COLORS: Record<string, string> = {
	// Face
	K: '#1b1f4b',
	W: '#ffffff',
	P: '#ff8fb8',
	T: '#ff6f9f',
	Z: 'var(--text-muted)',
	// Crystal, see-through
	E: 'rgba(196, 228, 255, 0.85)',
	H: 'rgba(235, 247, 255, 0.8)',
	L: 'rgba(122, 186, 255, 0.5)',
	B: 'rgba(61, 139, 255, 0.42)',
	D: 'rgba(30, 92, 220, 0.5)',
	N: 'rgba(22, 62, 176, 0.58)',
};

// One path per colour, offset by (left, top) pixels.
export const draw = (rows: string[], left = 0, top = 0): PixelLayer[] => {
	const paths = new Map<string, string>();
	rows.forEach((row, y) => [...row].forEach((pixel, x) => {
		if (pixel !== ' ') {
			paths.set(pixel, `${paths.get(pixel) ?? ''}M${left + x} ${top + y}h1v1h-1z`);
		}
	}));

	return [...paths].map(([pixel, path]) => ({ fill: COLORS[pixel], path }));
};

const TEXTURE = draw([
	'EEEEEEEEEEEEEEEE',
	'EHHHLLLLLLLLBLDE',
	'EHHLLLLLLBLBLBDE',
	'EHLLLLLLBLBBBBDE',
	'ELLLLLLBLBBBBDNE',
	'ELLLLLBLBBBLBBDE',
	'ELLLLBLBBBLBBDNE',
	'ELLLBLBBBBBBDBDE',
	'ELLBLBBBBBBDBDNE',
	'ELBLBBDBBBDBDDDE',
	'EBLBBDBBBDBDDDNE',
	'ELBBBBBBDBDDLDNE',
	'EBBBBBBDBDDLDNNE',
	'EBBBBDBDDDDDNNNE',
	'EDDBDDDNDNDNNNNE',
	'EEEEEEEEEEEEEEEE',
]);

// CSS background of a side of the cube.
export const TEXTURE_URL = `url("data:image/svg+xml,${encodeURIComponent(
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${TEXTURE.map(({ fill, path }) => `<path fill="${fill}" d="${path}"/>`).join('')}</svg>`,
)}")`;

// The face is 16 x 12 pixels. Eyes start at columns 2 and 10.
const pair = (left: string[], right: string[], top: number): PixelLayer[] => [...draw(left, 2, top), ...draw(right, 10, top)];

const OPEN_EYE = [
	' WW ',
	'WWWW',
	'WWWW',
	'WWWW',
	' WW ',
];
const WIDE_EYE = [
	' WW ',
	'WWWW',
	'WWWW',
	'WWWW',
	'WWWW',
	'WWWW',
	' WW ',
];
const PUPIL = ['WK', 'KK', 'KK'];
const SMILING_EYE = [' KK ', 'K  K'];
const CLOSED_EYE = ['K  K', ' KK '];

export const EYES = {
	open: pair(OPEN_EYE, OPEN_EYE, 2),
	wide: pair(WIDE_EYE, WIDE_EYE, 1),
	smiling: pair(SMILING_EYE, SMILING_EYE, 4),
	closed: pair(CLOSED_EYE, CLOSED_EYE, 4),
};
export const PUPILS = [...draw(PUPIL, 3, 3), ...draw(PUPIL, 11, 3)];
export const CHEEKS = [...draw(['PP'], 1, 8), ...draw(['PP'], 13, 8)];
export const BROWS: Partial<Record<MascotMood, PixelLayer[]>> = {
	sad: pair(['  KK', 'KK  '], ['KK  ', '  KK'], 0),
	thinking: draw(['KKKK'], 10, 0),
};
export const MOUTHS: Record<MascotMood, PixelLayer[]> = {
	happy: draw(['K    K', ' KKKK '], 5, 8),
	excited: draw(['KKKKKK', 'KKTTKK', ' KTTK '], 5, 8),
	surprised: draw(['KK', 'KK'], 7, 9),
	thinking: draw(['KK  KK', '  KK  '], 5, 9),
	sad: draw([' KKKK ', 'K    K'], 5, 9),
	sleepy: draw(['KK'], 7, 9),
};
export const TALKING_MOUTH = draw([' KK ', 'KTTK', ' KK '], 6, 8);

const LETTER_Z = [
	'ZZZZ',
	'  Z ',
	' Z  ',
	'ZZZZ',
];
// Drawn on their own 10 x 14 grid, next to the cube. The empty rows are room to float up.
export const SNORES = [draw(LETTER_Z, 0, 8), draw(LETTER_Z, 5, 3)];
