// Checks an uploaded question picture without decoding it. The browser already compressed it (front utils/Images.ts),
// except animated GIFs, sent as they are; here we only trust what the bytes say: WebP, JPEG or GIF only (never SVG/HTML),
// size caps, and pixel caps so a tiny file can't declare a huge canvas (or thousands of frames) that freezes every
// phone decoding it. WebP/JPEG are refused when anything looks off; a GIF is rebuilt with only its drawing blocks.
export const MAX_IMAGE_BYTES = 400 * 1024;
// GIF is already compressed (LZW) and the browser can't re-encode an animation, so it gets its own cap.
export const MAX_GIF_BYTES = 2 * 1024 * 1024;
export const MAX_IMAGE_SIDE = 2048;
const MAX_GIF_FRAMES = 500;
// Frames × canvas area: bounds the memory and CPU one GIF costs a player's browser.
const MAX_GIF_PIXELS = 200_000_000;
// Loop count extensions; every other application extension (XMP…) and comments are dropped.
const GIF_KEPT_APPS = ['NETSCAPE2.0', 'ANIMEXTS1.0'];
const GIF_IMAGE = 0x2c;
const GIF_EXTENSION = 0x21;
const GIF_TRAILER = 0x3b;
const GIF_GRAPHIC_CONTROL = 0xf9;
const GIF_APPLICATION = 0xff;

export type ImageMime = 'image/webp' | 'image/jpeg' | 'image/gif';

export interface ImageInfo {
	mime: ImageMime;
	width: number;
	height: number;
	// The bytes to store: the upload itself, or the cleaned GIF.
	data: Buffer;
}

type Size = Pick<ImageInfo, 'width' | 'height'>;

// VP8X flags: animation (0x02), XMP (0x04), EXIF (0x08). Canvas output never has them; EXIF can carry GPS.
const VP8X_REFUSED_FLAGS = 0x0e;
const JPEG_APP1 = 0xe1;
// SOF markers are C0-CF, except DHT (C4), JPG (C8) and DAC (CC).
const NOT_SOF = [0xc4, 0xc8, 0xcc];

const readWebp = (data: Buffer): Size | null => {
	if (data.length < 30 || data.toString('latin1', 0, 4) !== 'RIFF' || data.toString('latin1', 8, 12) !== 'WEBP') {
		return null;
	}
	if (data.readUInt32LE(4) + 8 !== data.length) {
		return null;
	}
	const chunk = data.toString('latin1', 12, 16);
	if (chunk === 'VP8 ') {
		if (data[23] !== 0x9d || data[24] !== 0x01 || data[25] !== 0x2a) {
			return null;
		}

		return { width: data.readUInt16LE(26) & 0x3fff, height: data.readUInt16LE(28) & 0x3fff };
	}
	if (chunk === 'VP8L') {
		if (data[20] !== 0x2f) {
			return null;
		}
		const bits = data.readUInt32LE(21);

		return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
	}
	if (chunk === 'VP8X') {
		if (data[20] & VP8X_REFUSED_FLAGS) {
			return null;
		}

		return { width: data.readUIntLE(24, 3) + 1, height: data.readUIntLE(27, 3) + 1 };
	}

	return null;
};

const readJpeg = (data: Buffer): Size | null => {
	if (data.length < 12 || data[0] !== 0xff || data[1] !== 0xd8 || data.at(-2) !== 0xff || data.at(-1) !== 0xd9) {
		return null;
	}
	let offset = 2;
	while (offset + 9 < data.length) {
		if (data[offset] !== 0xff) {
			return null;
		}
		const marker = data[offset + 1];
		if (marker === 0xff) {
			offset += 1;

			continue;
		}
		if (marker === JPEG_APP1) {
			return null;
		}
		if (marker >= 0xc0 && marker <= 0xcf && !NOT_SOF.includes(marker)) {
			return { height: data.readUInt16BE(offset + 5), width: data.readUInt16BE(offset + 7) };
		}
		const length = data.readUInt16BE(offset + 2);
		if (length < 2) {
			return null;
		}
		offset += 2 + length;
	}

	return null;
};

// Size of a colour table from a packed flags byte (bit 7 = present, bits 0-2 = size).
const colorTableBytes = (flags: number): number => (flags & 0x80 ? 3 * 2 ** ((flags & 0x07) + 1) : 0);

// Walks every block: frames must sit inside the canvas, the trailer must end the file (nothing hidden after it).
const readGif = (data: Buffer): (Size & { data: Buffer }) | null => {
	const signature = data.toString('latin1', 0, 6);
	if (data.length < 14 || (signature !== 'GIF87a' && signature !== 'GIF89a')) {
		return null;
	}
	const width = data.readUInt16LE(6);
	const height = data.readUInt16LE(8);
	let offset = 13 + colorTableBytes(data[10]);
	const kept = [data.subarray(0, offset)];
	let frames = 0;
	// End of a sub-block chain (after its 0 terminator), or -1 when the file stops before it.
	const chainEnd = (start: number): number => {
		let position = start;
		while (position < data.length) {
			if (data[position] === 0) {
				return position + 1;
			}
			position += data[position] + 1;
		}

		return -1;
	};
	while (offset < data.length) {
		const block = data[offset];
		if (block === GIF_TRAILER) {
			if (offset !== data.length - 1 || frames === 0) {
				return null;
			}
			kept.push(data.subarray(offset));

			return { width, height, data: Buffer.concat(kept) };
		}
		let end = -1;
		if (block === GIF_IMAGE && offset + 11 <= data.length) {
			const left = data.readUInt16LE(offset + 1);
			const top = data.readUInt16LE(offset + 3);
			if (left + data.readUInt16LE(offset + 5) > width || top + data.readUInt16LE(offset + 7) > height) {
				return null;
			}
			frames += 1;
			if (frames > MAX_GIF_FRAMES || frames * width * height > MAX_GIF_PIXELS) {
				return null;
			}
			// Skip the local colour table and the LZW code size byte, then the image data chain.
			end = chainEnd(offset + 10 + colorTableBytes(data[offset + 9]) + 1);
			kept.push(data.subarray(offset, end));
		} else if (block === GIF_EXTENSION && offset + 2 < data.length) {
			const label = data[offset + 1];
			end = chainEnd(offset + 2);
			const app = label === GIF_APPLICATION && data[offset + 2] === 11 ? data.toString('latin1', offset + 3, offset + 14) : '';
			if (end > 0 && (label === GIF_GRAPHIC_CONTROL || GIF_KEPT_APPS.includes(app))) {
				kept.push(data.subarray(offset, end));
			}
		}
		if (end < 0) {
			return null;
		}
		offset = end;
	}

	return null;
};

const sniff = (data: Buffer): ImageInfo | null => {
	if (data.length <= MAX_IMAGE_BYTES) {
		const webp = readWebp(data);
		if (webp) {
			return { mime: 'image/webp', ...webp, data };
		}
		const jpeg = readJpeg(data);
		if (jpeg) {
			return { mime: 'image/jpeg', ...jpeg, data };
		}
	}
	const gif = readGif(data);

	return gif && { mime: 'image/gif', ...gif };
};

export const readImage = (data: Buffer): ImageInfo | null => {
	if (data.length === 0 || data.length > MAX_GIF_BYTES) {
		return null;
	}
	const found = sniff(data);
	const fits = (side: number) => side > 0 && side <= MAX_IMAGE_SIDE;

	return found && fits(found.width) && fits(found.height) ? found : null;
};

// Images are referenced by the first 32 hex chars of their SHA-256.
export const isImageHash = (value: unknown): value is string => {
	return typeof value === 'string' && /^[0-9a-f]{32}$/.test(value);
};
