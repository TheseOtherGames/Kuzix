import { readFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

// Every uploaded question picture is decoded and re-encoded here: resized, stamped with the Kuzix mark (so the server
// is useless as free image hosting) and stored as WebP, animated when the source was. Re-encoding also drops anything
// that is not pixels (EXIF/GPS, comments, hidden payloads), and only JPEG, PNG, WebP and GIF are decoded (never SVG).
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
// Longest side once resized: sharp on a projector, light on a phone.
export const MAX_IMAGE_SIDE = 1280;
// Stored size caps: the quality is lowered until the picture fits.
const MAX_STILL_BYTES = 400 * 1024;
const MAX_ANIMATED_BYTES = 2 * 1024 * 1024;
const QUALITIES = [
	82,
	70,
	55,
	40,
];
// Decoded pixels (frames × frame area, about 4 bytes each) and frames: a tiny file can't declare a canvas that eats the server's memory.
const MAX_SOURCE_PIXELS = 100_000_000;
const MAX_FRAMES = 500;
const FORMATS = [
	'jpeg',
	'png',
	'webp',
	'gif',
];

// Rows stored before server-side processing may still be JPEG or GIF.
export type ImageMime = 'image/webp' | 'image/jpeg' | 'image/gif';

export interface ImageInfo {
	mime: 'image/webp';
	width: number;
	height: number;
	data: Buffer;
}

// The header logo (icon + multicolour "Kuzix"), built from shared/icons/logo.svg with its letters as paths: no font needed.
const LOGO = readFileSync(path.join(import.meta.dirname, 'watermark.svg'), 'utf8');
const LOGO_VIEWBOX = LOGO.match(/viewBox="([^"]+)"/)![1];
const LOGO_RATIO = Number(LOGO_VIEWBOX.split(' ')[2]) / Number(LOGO_VIEWBOX.split(' ')[3]);
const LOGO_BODY = LOGO.slice(LOGO.indexOf('>', LOGO.indexOf('<svg')) + 1, LOGO.lastIndexOf('</svg>'));

// One frame's worth of overlay with the logo in its bottom-right corner, tiled over every frame of an animation.
const watermark = (width: number, height: number): Buffer => {
	const logoHeight = Math.min(Math.max(16, Math.min(width, height) * 0.09), width * 0.4 / LOGO_RATIO);
	const logoWidth = logoHeight * LOGO_RATIO;
	const margin = logoHeight * 0.3;

	return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
		<svg x="${width - logoWidth - margin}" y="${height - logoHeight - margin}" width="${logoWidth}" height="${logoHeight}"
			viewBox="${LOGO_VIEWBOX}" opacity="0.9">${LOGO_BODY}</svg>
	</svg>`);
};

// Null when the bytes are not an accepted picture, too big to decode, or can't fit the stored cap.
export const processImage = async (data: Buffer): Promise<ImageInfo | null> => {
	if (data.length === 0 || data.length > MAX_UPLOAD_BYTES) {
		return null;
	}
	const options = { animated: true, limitInputPixels: MAX_SOURCE_PIXELS };
	const meta = await sharp(data, options).metadata().catch(() => null);
	const pages = meta?.pages ?? 1;
	if (!meta || !FORMATS.includes(meta.format) || pages > MAX_FRAMES) {
		return null;
	}
	// EXIF orientation is applied (autoOrient), so a portrait phone photo stays portrait.
	const source = pages > 1 ? { width: meta.width, height: meta.pageHeight ?? meta.height } : meta.autoOrient;
	const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(source.width, source.height));
	const width = Math.max(1, Math.round(source.width * scale));
	const height = Math.max(1, Math.round(source.height * scale));
	const mark = watermark(width, height);
	for (const quality of QUALITIES) {
		const output = await sharp(data, options)
			.autoOrient()
			.resize(MAX_IMAGE_SIDE, MAX_IMAGE_SIDE, { fit: 'inside', withoutEnlargement: true })
			.composite([{ input: mark, tile: true, gravity: 'northwest' }])
			.webp({ quality })
			.toBuffer()
			.catch(() => null);
		if (!output) {
			return null;
		}
		if (output.length <= (pages > 1 ? MAX_ANIMATED_BYTES : MAX_STILL_BYTES)) {
			return {
				mime: 'image/webp', width, height, data: output,
			};
		}
	}

	return null;
};

// Images are referenced by the first 32 hex chars of their SHA-256.
export const isImageHash = (value: unknown): value is string => {
	return typeof value === 'string' && /^[0-9a-f]{32}$/.test(value);
};
