import express, { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import { assert, HttpError } from '../../core/httpError';
import { createLimiter } from '../../core/rateLimit';
import { isImageHash, MAX_GIF_BYTES, MAX_IMAGE_BYTES, MAX_IMAGE_SIDE, readImage } from './image';
import { getImage, saveImage } from './image.service';

export const imageRouter = Router();

const uploads = createLimiter(30, 60_000);

// Public (guests see the pictures on the host board). The stored bytes were sniffed as WebP, JPEG or GIF; these headers make
// sure a browser never treats them as anything else, even opened directly in a tab.
imageRouter.get('/:hash', async (req, res) => {
	assert(isImageHash(req.params.hash), 'Image not found', 404);
	const image = await getImage(req.params.hash);
	assert(image, 'Image not found', 404);
	res.set({
		'Content-Type': image.mime,
		'Content-Disposition': 'inline; filename="image"',
		'Content-Security-Policy': 'default-src \'none\'; sandbox',
		'X-Content-Type-Options': 'nosniff',
		'Cross-Origin-Resource-Policy': 'same-origin',
		// The URL is the content hash: it never changes.
		'Cache-Control': 'public, max-age=31536000, immutable',
	});
	res.end(image.data);
});

const limitUploads = (req: express.Request, res: express.Response, next: express.NextFunction): void => {
	const key = String(req.userId);
	const wait = uploads.wait(key);
	if (wait) {
		res.setHeader('Retry-After', Math.ceil(wait / 1000));

		throw new HttpError(429, 'Too many requests, please slow down');
	}
	uploads.hit(key);
	next();
};

// Raw body, never parsed: the declared Content-Type is ignored, the bytes decide (readImage).
imageRouter.post('/', requireAuth, limitUploads, express.raw({ type: () => true, limit: MAX_GIF_BYTES }), async (req, res) => {
	const data: unknown = req.body;
	const info = Buffer.isBuffer(data) ? readImage(data) : null;
	assert(info, `The image must be a WebP or JPEG of at most ${MAX_IMAGE_BYTES / 1024} KB, or a GIF of at most ${MAX_GIF_BYTES / 1024 / 1024} MB, and ${MAX_IMAGE_SIDE} px`);
	res.status(201).json({ hash: await saveImage(req.userId!, info) });
});
