import { createHash } from 'node:crypto';
import type pg from 'pg';
import { pool } from '../../core/db/pool';
import { assert } from '../../core/httpError';
import type { ImageInfo, ImageMime } from './image';

// Uploaded but not saved in a quiz yet: capped per user so nobody can fill the database between two cleanups (≤ 60 MB with animations).
const MAX_UNUSED_IMAGES = 30;
const UNUSED = 'NOT EXISTS (SELECT 1 FROM questions q WHERE q.image = i.hash)';

// Returns the image hash. Uploading the same file again reuses its row (and keeps it from the next cleanup).
export const saveImage = async (ownerId: number, { data, ...info }: ImageInfo): Promise<string> => {
	await pool.query(`DELETE FROM images i WHERE created_at < now() - interval '1 day' AND ${UNUSED}`);
	const { rows: [{ count }] } = await pool.query<{ count: number }>(
		`SELECT count(*)::int AS count FROM images i WHERE owner_id = $1 AND ${UNUSED}`,
		[ownerId],
	);
	assert(count < MAX_UNUSED_IMAGES, 'Too many unsaved images, save your quiz first', 429);
	const hash = createHash('sha256').update(data).digest('hex').slice(0, 32);
	await pool.query(
		`INSERT INTO images (hash, mime, width, height, data, owner_id) VALUES ($1, $2, $3, $4, $5, $6)
		ON CONFLICT (hash) DO UPDATE SET created_at = now()`,
		[
			hash,
			info.mime,
			info.width,
			info.height,
			data,
			ownerId,
		],
	);

	return hash;
};

export const getImage = async (hash: string): Promise<{ mime: ImageMime; data: Buffer } | null> => {
	const { rows } = await pool.query<{ mime: ImageMime; data: Buffer }>('SELECT mime, data FROM images WHERE hash = $1', [hash]);

	return rows[0] ?? null;
};

// Run inside the quiz save transaction, before inserting questions: a clear 400 instead of a foreign key 500.
export const assertImagesExist = async (db: pg.PoolClient, hashes: string[]): Promise<void> => {
	const unique = [...new Set(hashes)];
	if (unique.length === 0) {
		return;
	}
	const { rows: [{ count }] } = await db.query<{ count: number }>('SELECT count(*)::int AS count FROM images WHERE hash = ANY($1)', [unique]);
	assert(count === unique.length, 'An image of this quiz no longer exists, add it again');
};
