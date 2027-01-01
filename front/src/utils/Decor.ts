import { reactive, watchEffect } from 'vue';

// Parts of the seasonal decoration and animations a visitor can switch off (Profile → Settings). Saved on this device.
export type DecorPart = 'particles' | 'scenery' | 'titles' | 'ground' | 'background' | 'motion' | 'mascot';

export const DECOR_PARTS: { part: DecorPart; icon: string }[] = [
	{ part: 'particles', icon: 'snowflake' },
	{ part: 'scenery', icon: 'star' },
	{ part: 'titles', icon: 'santa-hat' },
	{ part: 'ground', icon: 'tree' },
	{ part: 'background', icon: 'shape-circle' },
	{ part: 'motion', icon: 'play' },
	{ part: 'mascot', icon: 'logo' },
];

const STORAGE_KEY = 'kuzix-decor-off';
const disabled = (localStorage.getItem(STORAGE_KEY) ?? '').split(',');

export const decorOn = reactive(Object.fromEntries(DECOR_PARTS.map(({ part }) => [part, !disabled.includes(part)])) as Record<DecorPart, boolean>);

// The two global switches are attributes on <html>, read by main.css.
watchEffect(() => {
	const root = document.documentElement;
	root.toggleAttribute('data-still-background', !decorOn.background);
	root.toggleAttribute('data-no-motion', !decorOn.motion);
	localStorage.setItem(STORAGE_KEY, DECOR_PARTS.filter(({ part }) => !decorOn[part]).map(({ part }) => part).join(','));
});
