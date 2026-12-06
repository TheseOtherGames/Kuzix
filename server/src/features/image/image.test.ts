import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { isImageHash, MAX_IMAGE_SIDE, processImage } from './image';

const plain = (width: number, height: number) => sharp({ create: {
	width, height, channels: 3, background: '#2060c0',
} });

// Brightest value every channel reaches in a frame's bottom-right corner: high only where the white mark is.
const corner = async (data: Buffer, page = 0): Promise<number> => {
	const image = sharp(data, { page });
	const { width, height } = await image.metadata();
	const { channels } = await image
		.extract({
			left: Math.round(width * 0.7), top: Math.round(height * 0.8), width: Math.round(width * 0.3), height: Math.round(height * 0.2),
		})
		.stats();

	return Math.min(...channels.slice(0, 3).map((channel) => channel.max));
};

test('processImage resizes, marks and stores every accepted format as WebP', async () => {
	for (const source of [await plain(3000, 1500).jpeg().toBuffer(), await plain(400, 300).png().toBuffer(), await plain(400, 300).webp().toBuffer()]) {
		const info = await processImage(source);
		assert.ok(info);
		assert.equal(info.mime, 'image/webp');
		assert.equal((await sharp(info.data).metadata()).format, 'webp');
		assert.ok(Math.max(info.width, info.height) <= MAX_IMAGE_SIDE);
		assert.ok(await corner(info.data) > 150, 'watermark missing');
	}
	const big = await processImage(await plain(3000, 1500).jpeg().toBuffer());
	assert.deepEqual([big?.width, big?.height], [MAX_IMAGE_SIDE, 640]);
});

test('processImage follows EXIF orientation and drops metadata', async () => {
	const photo = await plain(300, 200).jpeg().withMetadata({ orientation: 6 }).toBuffer();
	const info = await processImage(photo);
	assert.deepEqual([info?.width, info?.height], [200, 300]);
	const meta = await sharp(info!.data).metadata();
	assert.equal(meta.exif, undefined);
	assert.equal(meta.orientation, undefined);
});

test('processImage keeps GIF animations and marks every frame', async () => {
	const frames = await Promise.all(['#c02020', '#20c020', '#2020c0'].map((background) => {
		return sharp({ create: {
			width: 300, height: 200, channels: 3, background,
		} }).png().toBuffer();
	}));
	const gif = await sharp(frames, { join: { animated: true } }).gif().toBuffer();
	const info = await processImage(gif);
	assert.ok(info);
	assert.deepEqual([info.width, info.height], [300, 200]);
	const meta = await sharp(info.data, { animated: true }).metadata();
	assert.equal(meta.pages, 3);
	for (const page of [0, 1, 2]) {
		assert.ok(await corner(info.data, page) > 150, `frame ${page} not marked`);
	}
});

test('processImage refuses anything else', async () => {
	assert.equal(await processImage(Buffer.alloc(0)), null);
	assert.equal(await processImage(Buffer.from('<html><script>alert(1)</script></html>')), null);
	assert.equal(await processImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>')), null);
	assert.equal(await processImage(await plain(50, 50).tiff().toBuffer()), null);
	const jpeg = await plain(50, 50).jpeg().toBuffer();
	assert.equal(await processImage(jpeg.subarray(0, 40)), null);
	// A JPEG header declaring a canvas far beyond the pixel cap is refused before decoding.
	const huge = Buffer.from(jpeg);
	const sof = huge.indexOf(Buffer.from([0xff, 0xc0]));
	huge.writeUInt16BE(60000, sof + 5);
	huge.writeUInt16BE(60000, sof + 7);
	assert.equal(await processImage(huge), null);
});

test('isImageHash only takes 32 lowercase hex chars', () => {
	assert.ok(isImageHash('0123456789abcdef0123456789abcdef'));
	assert.ok(!isImageHash('0123456789ABCDEF0123456789abcdef'));
	assert.ok(!isImageHash('0123456789abcdef'));
	assert.ok(!isImageHash(42));
});
