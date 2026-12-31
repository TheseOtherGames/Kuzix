import type { NextFunction, Request, Response } from 'express';
import { pool } from '../../core/db/pool';
import { HttpError } from '../../core/httpError';
import { type TokenClaims, verifyToken } from './auth.service';

export const BANNED_MESSAGE = 'This account has been banned';

const readClaims = (req: Request): TokenClaims | null => {
	const header = req.headers.authorization;

	return header?.startsWith('Bearer ') ? verifyToken(header.slice(7)) : null;
};

// The account behind a token, null when it is deleted or the token was revoked (password change).
const findAccount = async ({ userId, issuedAt }: TokenClaims): Promise<{ banned: boolean; isAdmin: boolean } | null> => {
	// iat has whole seconds: truncating keeps the token issued in the same second as the revocation valid.
	const { rows } = await pool.query<{ banned: boolean; isAdmin: boolean; revoked: boolean }>(
		`SELECT banned_at IS NOT NULL AS banned, is_admin AS "isAdmin",
			coalesce(date_trunc('second', tokens_valid_after) > to_timestamp($2), false) AS revoked
		FROM users WHERE id = $1 AND deleted_at IS NULL`,
		[userId, issuedAt],
	);

	return rows[0] && !rows[0].revoked ? rows[0] : null;
};

const activeUserId = async (claims: TokenClaims | null): Promise<number | null> => {
	const account = claims && await findAccount(claims);

	return account && !account.banned ? claims!.userId : null;
};

// Same checks as requireAuth where an account is optional or there is no Express request (WebSocket): null = act as a guest.
export const readActiveToken = (token: unknown): Promise<number | null> => {
	return activeUserId(typeof token === 'string' ? verifyToken(token) : null);
};

export const readActiveBearer = (req: Request): Promise<number | null> => activeUserId(readClaims(req));

// Token only, no DB check: fine for display hints on public routes, never for access control.
export const readBearer = (req: Request): number | null => {
	return readClaims(req)?.userId ?? null;
};

// Reads the account on every request so a ban or an admin change applies at once (tokens are long-lived).
export const requireAuth = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
	const claims = readClaims(req);
	if (!claims) {
		throw new HttpError(401, 'Authentication required');
	}
	const account = await findAccount(claims);
	if (!account) {
		throw new HttpError(401, 'Account not found');
	}
	if (account.banned) {
		throw new HttpError(403, BANNED_MESSAGE);
	}
	req.userId = claims.userId;
	req.isAdmin = account.isAdmin;
	next();
};
