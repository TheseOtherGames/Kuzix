import { api } from '@/utils/API';
import { t } from '@/i18n';

// Mirror server features/image/image.ts: the server refuses anything bigger.
export const MAX_IMAGE_BYTES = 400 * 1024;
export const MAX_GIF_BYTES = 2 * 1024 * 1024;
// Before compression: bigger files are refused before the browser even tries to decode them.
const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
// Longest side once resized: sharp on a projector, light on a phone.
const MAX_SIDE = 1280;
const QUALITIES = [
	0.82,
	0.7,
	0.55,
	0.4,
];

export const imageUrl = (hash: string): string => `/api/images/${hash}`;

const encode = (canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> => {
	return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
};

// Redraws the picture on a canvas: resizes it, drops metadata (EXIF/GPS) and anything hidden in the file,
// then encodes WebP (JPEG on browsers that can't), lowering the quality until it fits MAX_IMAGE_BYTES.
// GIFs are sent as they are: a canvas only keeps the first frame. The server checks and cleans them.
export const compressImage = async (file: File): Promise<Blob> => {
	if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
		throw new Error(t('img.notImage'));
	}
	if (file.type === 'image/gif') {
		if (file.size > MAX_GIF_BYTES) {
			throw new Error(t('img.gifTooBig', { mb: MAX_GIF_BYTES / 1024 / 1024 }));
		}

		return file;
	}
	if (file.size > MAX_SOURCE_BYTES) {
		throw new Error(t('img.tooBig', { mb: MAX_SOURCE_BYTES / 1024 / 1024 }));
	}
	const bitmap = await createImageBitmap(file).catch(() => null);
	if (!bitmap) {
		throw new Error(t('img.unreadable'));
	}
	const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
	const canvas = document.createElement('canvas');
	canvas.width = Math.max(1, Math.round(bitmap.width * scale));
	canvas.height = Math.max(1, Math.round(bitmap.height * scale));
	const context = canvas.getContext('2d')!;
	context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
	bitmap.close();
	let flattened = false;
	for (const quality of QUALITIES) {
		const webp = await encode(canvas, 'image/webp', quality);
		if (webp?.type === 'image/webp' && webp.size <= MAX_IMAGE_BYTES) {
			return webp;
		}
		if (webp?.type !== 'image/webp') {
			// JPEG has no transparency: put a white background behind it once.
			if (!flattened) {
				context.globalCompositeOperation = 'destination-over';
				context.fillStyle = '#ffffff';
				context.fillRect(0, 0, canvas.width, canvas.height);
				flattened = true;
			}
			const jpeg = await encode(canvas, 'image/jpeg', quality);
			if (jpeg && jpeg.size <= MAX_IMAGE_BYTES) {
				return jpeg;
			}
		}
	}

	throw new Error(t('img.tooDetailed'));
};

// Returns the hash to store on the question.
export const uploadImage = async (file: File): Promise<string> => {
	const { hash } = await api<{ hash: string }>('/images', 'POST', await compressImage(file));

	return hash;
};
