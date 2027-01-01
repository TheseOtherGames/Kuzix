import { onMounted, onUnmounted } from 'vue';
import type { MascotLineOptions } from '@/utils/Mascot';
import type { MessageKey } from '@/locales/en';
import { t } from '@/i18n';

// What Kubi the mascot says to help: the page's live advice first (useAdvice), then its fixed tips.
export interface Tip extends MascotLineOptions {
	text: string;
}

// Route path (as written in Router.ts) → topic. The tips of a topic are the `help.<topic>.<n>` keys.
const TOPICS: Record<string, string> = {
	'/': 'home',
	'/library': 'library',
	'/dashboard': 'dashboard',
	'/quizzes/new': 'editor',
	'/quizzes/:id/edit': 'editor',
	'/quizzes/:id/results': 'results',
	'/forms/:uid': 'form',
	'/profile/:tab(statistics|settings)?': 'profile',
};
const TIP_COUNTS: Record<string, number> = {
	home: 3,
	library: 2,
	dashboard: 3,
	editor: 3,
	results: 3,
	form: 1,
	profile: 3,
};
const SEEN_KEY = 'kuzix-tips-seen';

export const topicOf = (path: string | undefined): string | null => TOPICS[path ?? ''] ?? null;

const pageTips = (topic: string | null): Tip[] => {
	return topic ? Array.from({ length: TIP_COUNTS[topic] }, (_, index) => ({ text: t(`help.${topic}.${index}` as MessageKey) })) : [];
};

let adviser: (() => Tip[]) | null = null;
const told = new Set<string>();

// A page calls this in its setup to give advice from its own data. Read on each click, so it is always up to date.
export const useAdvice = (advise: () => Tip[]): void => {
	onMounted(() => {
		adviser = advise;
	});
	onUnmounted(() => {
		// The next page may already have set its own.
		if (adviser === advise) {
			adviser = null;
		}
	});
};

export const resetTips = (): void => told.clear();

// The next thing not said yet on this page, or null once everything was said (then it starts over).
export const nextTip = (topic: string | null): Tip | null => {
	const tip = [...(adviser?.() ?? []), ...pageTips(topic)].find(({ text }) => !told.has(text));
	if (!tip) {
		told.clear();

		return null;
	}
	told.add(tip.text);

	return tip;
};

// The first tip of a topic, once per device.
export const firstVisitTip = (topic: string): Tip | null => {
	const seen = (localStorage.getItem(SEEN_KEY) ?? '').split(',').filter(Boolean);
	if (seen.includes(topic)) {
		return null;
	}
	localStorage.setItem(SEEN_KEY, [...seen, topic].join(','));
	const [tip] = pageTips(topic);
	told.add(tip.text);

	return tip;
};
