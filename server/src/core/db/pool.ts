import { readFile } from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';
import { config } from '../config';

export const pool = new pg.Pool({ connectionString: config.databaseUrl });
// An idle connection dropped by PostgreSQL (restart) must not stop the server: the pool opens a new one.
pool.on('error', (error) => console.error('Idle database connection lost', error));

export const migrate = async (): Promise<void> => {
	const sql = await readFile(path.join(import.meta.dirname, 'schema.sql'), 'utf8');
	await pool.query(sql);
};

export const withTransaction = async <T>(work: (client: pg.PoolClient) => Promise<T>): Promise<T> => {
	const client = await pool.connect();
	try {
		await client.query('BEGIN');
		const result = await work(client);
		await client.query('COMMIT');

		return result;
	} catch (error) {
		await client.query('ROLLBACK');

		throw error;
	} finally {
		client.release();
	}
};
