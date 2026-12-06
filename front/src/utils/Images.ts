import { api } from '@/utils/API';
import { t } from '@/i18n';

// Mirror server features/image/image.ts: the server resizes, watermarks and compresses every picture itself.
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const TYPES = [
	'image/jpeg',
	'image/png',
	'image/webp',
	'image/gif',
];

// Pictures picked in the editor stay in the browser until the quiz is saved: question.image holds an object URL
// (a key of this map) instead of a server hash, so a picture of a quiz never saved never reaches the server.
const pending = new Map<string, File>();

export const imageUrl = (image: string): string => (pending.has(image) ? image : `/api/images/${image}`);

// Checked here only for a quick message: the server decides from the bytes when the quiz is saved.
export const keepImage = (file: File): string => {
	if (!TYPES.includes(file.type)) {
		throw new Error(t('img.notImage'));
	}
	if (file.size > MAX_UPLOAD_BYTES) {
		throw new Error(t('img.tooBig', { mb: MAX_UPLOAD_BYTES / 1024 / 1024 }));
	}
	const url = URL.createObjectURL(file);
	pending.set(url, file);

	return url;
};

// Run just before saving a quiz: uploads every picture still in the browser and puts its hash in its place.
// One upload per picture even when duplicated questions share it.
export const uploadPendingImages = async (questions: { image?: string | null }[]): Promise<void> => {
	for (const question of questions) {
		const file = question.image ? pending.get(question.image) : undefined;
		if (!file) {
			continue;
		}
		const url = question.image!;
		const { hash } = await api<{ hash: string }>('/images', 'POST', file);
		for (const sharing of questions) {
			if (sharing.image === url) {
				sharing.image = hash;
			}
		}
		pending.delete(url);
		URL.revokeObjectURL(url);
	}
};
