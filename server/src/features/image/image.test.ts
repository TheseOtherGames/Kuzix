import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isImageHash, MAX_IMAGE_BYTES, readImage } from './image';

// RIFF/WEBP container around one chunk, with a correct RIFF size.
const webp = (chunk: string, payload: Buffer): Buffer => {
	const body = Buffer.concat([
		Buffer.from('WEBP'),
		Buffer.from(chunk),
		Buffer.alloc(4),
		payload,
	]);
	body.writeUInt32LE(payload.length, 8);
	const header = Buffer.from('RIFF\0\0\0\0');
	header.writeUInt32LE(body.length, 4);

	return Buffer.concat([header, body]);
};

const lossless = (width: number, height: number): Buffer => {
	const payload = Buffer.alloc(10);
	payload[0] = 0x2f;
	payload.writeUInt32LE(((width - 1) | ((height - 1) << 14)) >>> 0, 1);

	return webp('VP8L', payload);
};

const lossy = (width: number, height: number): Buffer => {
	const payload = Buffer.alloc(10);
	payload.set([0x9d, 0x01, 0x2a], 3);
	payload.writeUInt16LE(width, 6);
	payload.writeUInt16LE(height, 8);

	return webp('VP8 ', payload);
};

const extended = (flags: number): Buffer => {
	const payload = Buffer.alloc(10);
	payload[0] = flags;
	payload.writeUIntLE(99, 4, 3);
	payload.writeUIntLE(49, 7, 3);

	return webp('VP8X', payload);
};

const jpeg = (width: number, height: number, app1 = false): Buffer => {
	const app0 = Buffer.from([
		0xff,
		app1 ? 0xe1 : 0xe0,
		0x00,
		0x04,
		0x00,
		0x00,
	]);
	const sof = Buffer.from([
		0xff,
		0xc0,
		0x00,
		0x0b,
		0x08,
		height >> 8,
		height & 0xff,
		width >> 8,
		width & 0xff,
		0x01,
		0x01,
		0x11,
		0x00,
	]);

	return Buffer.concat([
		Buffer.from([0xff, 0xd8]),
		app0,
		sof,
		Buffer.from([0xff, 0xd9]),
	]);
};

// Animated 2×2 GIF: loop extension, a comment, then `frames` frames (graphic control + image), trailer.
const gif = ({ frames = 2, frameWidth = 2, comment = true } = {}): Buffer => {
	const header = Buffer.from('GIF89a\x02\x00\x02\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff', 'latin1');
	const loop = Buffer.from('\x21\xff\x0bNETSCAPE2.0\x03\x01\x00\x00\x00', 'latin1');
	const note = Buffer.from('\x21\xfe\x08<script>\x00', 'latin1');
	const frame = Buffer.concat([
		Buffer.from('\x21\xf9\x04\x04\x0a\x00\x00\x00', 'latin1'),
		Buffer.from([
			0x2c,
			0,
			0,
			0,
			0,
			frameWidth,
			0,
			2,
			0,
			0,
		]),
		Buffer.from('\x02\x02\x44\x01\x00', 'latin1'),
	]);

	return Buffer.concat([
		header,
		loop,
		...(comment ? [note] : []),
		...Array.from({ length: frames }, () => frame),
		Buffer.from([0x3b]),
	]);
};

const sizeOf = (data: Buffer) => {
	const found = readImage(data);

	return found && { mime: found.mime, width: found.width, height: found.height };
};

test('readImage accepts small WebP and JPEG files', () => {
	assert.deepEqual(sizeOf(lossless(640, 480)), { mime: 'image/webp', width: 640, height: 480 });
	assert.deepEqual(sizeOf(lossy(800, 600)), { mime: 'image/webp', width: 800, height: 600 });
	assert.deepEqual(sizeOf(extended(0x10)), { mime: 'image/webp', width: 100, height: 50 });
	assert.deepEqual(sizeOf(jpeg(1024, 768)), { mime: 'image/jpeg', width: 1024, height: 768 });
});

test('readImage refuses anything else', () => {
	assert.equal(readImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')), null);
	assert.equal(readImage(Buffer.from('<html><body>hi</body></html>')), null);
	assert.equal(readImage(Buffer.alloc(0)), null);
	// Decode bomb: tiny file, huge canvas.
	assert.equal(readImage(lossless(16000, 16000)), null);
	assert.equal(readImage(jpeg(60000, 100)), null);
	// Animation and EXIF/XMP metadata.
	assert.equal(readImage(extended(0x02)), null);
	assert.equal(readImage(extended(0x08)), null);
	assert.equal(readImage(jpeg(100, 100, true)), null);
	// Trailing payload after the RIFF container (polyglot).
	assert.equal(readImage(Buffer.concat([lossless(10, 10), Buffer.from('<script>')])), null);
	// Truncated JPEG.
	assert.equal(readImage(jpeg(100, 100).subarray(0, -2)), null);
	const huge = lossless(10, 10);
	assert.equal(readImage(Buffer.concat([huge, Buffer.alloc(MAX_IMAGE_BYTES)])), null);
});

test('readImage keeps animated GIFs but strips everything that is not drawn', () => {
	const found = readImage(gif());
	assert.equal(found?.mime, 'image/gif');
	assert.equal(found?.width, 2);
	assert.ok(!found?.data.includes('<script>'));
	assert.ok(found?.data.includes('NETSCAPE2.0'));
	assert.deepEqual(found?.data, gif({ comment: false }));
	assert.equal(readImage(gif({ comment: false }))?.data.length, gif({ comment: false }).length);
});

test('readImage refuses broken or abusive GIFs', () => {
	// Trailing payload after the trailer, truncated file, frame outside the canvas, no frame, frame bomb.
	assert.equal(readImage(Buffer.concat([gif(), Buffer.from('<html>')])), null);
	assert.equal(readImage(gif().subarray(0, -3)), null);
	assert.equal(readImage(gif({ frameWidth: 3 })), null);
	assert.equal(readImage(gif({ frames: 0 })), null);
	assert.equal(readImage(gif({ frames: 501 })), null);
});

test('isImageHash only takes 32 lowercase hex chars', () => {
	assert.ok(isImageHash('0123456789abcdef0123456789abcdef'));
	assert.ok(!isImageHash('0123456789ABCDEF0123456789abcdef'));
	assert.ok(!isImageHash('../../etc/passwd'));
	assert.ok(!isImageHash(42));
});
