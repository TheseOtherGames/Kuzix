import { pool, withTransaction } from '../../core/db/pool';
import type { OAuthProfile, Plan, PlayHistoryEntry, RoleCatalog, User, UserStats } from './user.types';
import { PLANS } from './plans';
import { adminAreasOf, mergeLimits, readRole, roleColumns, type RoleRow } from './roles';
import type { PlayerAnswerDetail } from '../quiz/quiz.types';
import { assert, HttpError } from '../../core/httpError';
import { POINTS_PER_DIFFICULTY } from '../game/scoring';
import { hashPassword, verifyPassword } from '../auth/auth.service';

// providers: how the account can log in ('password' + linked OAuth providers).
const USER_COLUMNS = `id, uid, email, username, avatar, plan, is_admin AS "isAdmin", ${roleColumns('users.role_id')},
	ARRAY(SELECT 'password' WHERE users.password_hash IS NOT NULL
		UNION ALL SELECT provider FROM user_identities WHERE user_id = users.id ORDER BY 1) AS providers`;

type UserRow = Omit<User, 'limits' | 'role' | 'adminAreas'> & RoleRow;

const toUser = <T extends UserRow>(row: T): Omit<T, keyof RoleRow> & User => {
	const user = readRole(row);

	return {
		...user, limits: mergeLimits(PLANS[row.plan as Plan] ?? PLANS.free, user.role), adminAreas: adminAreasOf(row.isAdmin, user.role),
	};
};

export const cleanUsername = (value: unknown): string => {
	const username = typeof value === 'string' ? value.trim() : '';
	assert(username.length >= 3 && username.length <= 24, 'Username must be 3 to 24 characters');

	return username;
};

export const cleanEmail = (value: unknown): string => {
	const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
	assert(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254, 'Invalid email');

	return email;
};

export const cleanAvatar = (value: unknown): string => {
	const avatar = typeof value === 'string' ? value.trim() : '';
	assert(avatar.length >= 1 && avatar.length <= 64, 'Invalid avatar');

	return avatar;
};

export const findUserById = async (id: number): Promise<User | null> => {
	const { rows } = await pool.query<UserRow>(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]);

	return rows[0] ? toUser(rows[0]) : null;
};

type LoginRow = UserRow & { passwordHash: string | null; banned: boolean; emailVerified: boolean };

export const findUserWithPassword = async (email: string): Promise<(User & Omit<LoginRow, keyof RoleRow>) | null> => {
	const { rows } = await pool.query<LoginRow>(
		`SELECT ${USER_COLUMNS}, password_hash AS "passwordHash", banned_at IS NOT NULL AS banned,
			email_verified_at IS NOT NULL AS "emailVerified"
		FROM users WHERE email = $1`,
		[email],
	);

	return rows[0] ? toUser(rows[0]) : null;
};

// Also revokes every session (tokens_valid_after): the caller swaps in a fresh token.
export const changePassword = async (userId: number, currentPassword: string, newPassword: string): Promise<void> => {
	const { rows } = await pool.query<{ passwordHash: string | null }>('SELECT password_hash AS "passwordHash" FROM users WHERE id = $1', [userId]);
	const stored = rows[0]?.passwordHash;
	assert(stored, 'This account has no password', 409);
	assert(await verifyPassword(currentPassword, stored), 'Wrong current password');
	await pool.query('UPDATE users SET password_hash = $2, tokens_valid_after = now() WHERE id = $1', [userId, await hashPassword(newPassword)]);
};

export const createUser = async (email: string, passwordHash: string, username: string): Promise<User> => {
	const { rows } = await pool.query<UserRow>(
		`INSERT INTO users (email, password_hash, username) VALUES ($1, $2, $3) RETURNING ${USER_COLUMNS}`,
		[email, passwordHash, username],
	);

	return toUser(rows[0]);
};

export const findOrCreateOAuthUser = async (provider: string, profile: OAuthProfile): Promise<User> => {
	return withTransaction(async (client) => {
		const identity = await client.query<UserRow>(
			`SELECT ${USER_COLUMNS} FROM users
			WHERE id = (SELECT user_id FROM user_identities WHERE provider = $1 AND provider_user_id = $2)`,
			[provider, profile.id],
		);
		if (identity.rows[0]) {
			return toUser(identity.rows[0]);
		}
		// Emails are stored lowercase (see cleanEmail); providers may not send them that way.
		const email = profile.email?.toLowerCase() ?? null;
		let user: UserRow | undefined;
		if (email) {
			// The provider verified this email. If the account never proved it (no confirmation link), whoever
			// registered it first may not own it: drop that password and its sessions, only the email owner keeps a way in.
			// (SET expressions all read the row as it was before the update.)
			const existing = await client.query<UserRow>(
				`UPDATE users SET
					tokens_valid_after = CASE WHEN password_hash IS NOT NULL AND email_verified_at IS NULL THEN now() ELSE tokens_valid_after END,
					password_hash = CASE WHEN email_verified_at IS NULL THEN NULL ELSE password_hash END,
					email_verified_at = coalesce(email_verified_at, now())
				WHERE email = $1 RETURNING ${USER_COLUMNS}`,
				[email],
			);
			user = existing.rows[0];
		}
		if (!user) {
			// Provider names can be shorter than ours allow ("Li" becomes "Player Li").
			const name = profile.username.trim().slice(0, 24).trim();
			const created = await client.query<UserRow>(
				`INSERT INTO users (email, username, email_verified_at)
				VALUES ($1, $2, CASE WHEN $1::text IS NULL THEN NULL ELSE now() END) RETURNING ${USER_COLUMNS}`,
				[email, name.length >= 3 ? name : `Player ${name}`.trim()],
			);
			user = created.rows[0];
		}
		await client.query(
			'INSERT INTO user_identities (provider, provider_user_id, user_id) VALUES ($1, $2, $3)',
			[provider, profile.id, user.id],
		);

		return toUser(user);
	});
};

// Reserves a confirmation email for the account: its address, or null when one went out less than 5 minutes ago.
export const claimConfirmationSend = async (userId: number): Promise<string | null> => {
	const { rows } = await pool.query<{ email: string }>(
		`UPDATE users SET verification_sent_at = now()
		WHERE id = $1 AND email IS NOT NULL AND (verification_sent_at IS NULL OR verification_sent_at < now() - interval '5 minutes')
		RETURNING email`,
		[userId],
	);

	return rows[0]?.email ?? null;
};

// The email failed to go out: let the next attempt send again at once.
export const releaseConfirmationSend = async (userId: number): Promise<void> => {
	await pool.query('UPDATE users SET verification_sent_at = NULL WHERE id = $1', [userId]);
};

// The link names the email it was sent to, so it stops working if the address changed since.
export const confirmEmail = async (userId: number, email: string): Promise<boolean> => {
	const { rowCount } = await pool.query(
		'UPDATE users SET email_verified_at = coalesce(email_verified_at, now()) WHERE id = $1 AND email = $2 AND deleted_at IS NULL',
		[userId, email],
	);

	return Boolean(rowCount);
};

export const updateProfile = async (id: number, username: string, avatar: string): Promise<User> => {
	const { rows } = await pool.query<UserRow>(
		`UPDATE users SET username = $2, avatar = $3 WHERE id = $1 RETURNING ${USER_COLUMNS}`,
		[id, username, avatar],
	);

	return toUser(rows[0]);
};

export const claimPlayer = async (userId: number, playerToken: string): Promise<void> => {
	const { rowCount } = await pool.query(
		'UPDATE players SET user_id = $1 WHERE token = $2 AND user_id IS NULL',
		[userId, playerToken],
	);
	if (!rowCount) {
		throw new HttpError(404, 'Score not found or already saved');
	}
};

// Players only read back finished runs: during one, their report holds the answer key and their score says which answer was right.
const FINISHED_PLAYERS = 'players p JOIN runs r ON r.id = p.run_id AND r.ended_at IS NOT NULL';
// A form set not to show the score: whoever filled it must not read it back from their profile either.
const HIDDEN_SCORE = "(q.kind = 'form' AND NOT q.show_score)";
const SCORED_PLAYERS = `${FINISHED_PLAYERS} JOIN quizzes q ON q.id = r.quiz_id AND NOT ${HIDDEN_SCORE}`;

export const getHistory = async (userId: number): Promise<PlayHistoryEntry[]> => {
	const { rows } = await pool.query<PlayHistoryEntry>(
		`SELECT p.id AS "playerId", q.title AS "quizTitle", p.nickname, p.avatar,
			CASE WHEN NOT ${HIDDEN_SCORE} THEN p.score END AS score, CASE WHEN NOT ${HIDDEN_SCORE} THEN p.rank END AS rank,
			(SELECT count(*)::int FROM players o WHERE o.run_id = p.run_id) AS "playersCount",
			p.joined_at AS "playedAt"
		FROM ${FINISHED_PLAYERS}
		JOIN quizzes q ON q.id = r.quiz_id
		WHERE p.user_id = $1
		ORDER BY p.joined_at DESC`,
		[userId],
	);

	return rows;
};

export const listRoleCatalog = async (): Promise<RoleCatalog> => {
	const { rows } = await pool.query<RoleRow>(`SELECT ${roleColumns('r.id')} FROM roles r ORDER BY r.name`);

	return { plan: PLANS.free, roles: rows.map((row) => readRole(row).role!) };
};

// Accuracy (answered, correct) only counts questions with a right answer: a form may have others.
export const getStats = async (userId: number): Promise<UserStats> => {
	const { rows } = await pool.query<UserStats>(
		`SELECT
			(SELECT count(*)::int FROM ${FINISHED_PLAYERS} WHERE p.user_id = $1) AS "gamesPlayed",
			(SELECT coalesce(sum(p.score), 0)::int FROM ${SCORED_PLAYERS} WHERE p.user_id = $1) AS "totalScore",
			(SELECT min(p.rank) FROM ${SCORED_PLAYERS} WHERE p.user_id = $1) AS "bestRank",
			count(pa.*)::int AS answered,
			count(pa.*) FILTER (WHERE pa.is_correct)::int AS correct
		FROM ${SCORED_PLAYERS}
		JOIN player_answers pa ON pa.player_id = p.id
		JOIN questions qu ON qu.id = pa.question_id AND qu.graded
		WHERE p.user_id = $1 AND (pa.answer_id IS NOT NULL OR pa.value IS NOT NULL OR pa.pin_x IS NOT NULL OR pa.item_order IS NOT NULL)`,
		[userId],
	);

	return rows[0];
};

// Includes unanswered questions of the run's quiz so the player sees what they missed (out loud: only the ones they were asked).
// asPlayer: read by the player, not the owner: a form that hides its score comes back as if nothing was graded.
// Texts per question type: choice from answers, slider from the guessed value and its correct range (a new type adds its own coalesce branch).
// Pin: the spot as "x%, y%" of the picture; it has no correct answer text (the report hides an empty one).
// Reorder: the items in the order given, and in the right order, joined with spaces.
export const getPlayerAnswers = async (playerId: number, asPlayer: boolean): Promise<PlayerAnswerDetail[]> => {
	const { rows } = await pool.query<PlayerAnswerDetail>(
		`SELECT qu.text AS question, coalesce(a.text, pa.value::text, round(pa.pin_x * 100) || '%, ' || round(pa.pin_y * 100) || '%',
			(SELECT string_agg(ri.text, ' ' ORDER BY given.ord) FROM unnest(pa.item_order) WITH ORDINALITY AS given(position, ord)
				JOIN question_reorder_items ri ON ri.question_id = qu.id AND ri.position = given.position)) AS answer,
			shown.graded, shown.graded AND coalesce(pa.is_correct, false) AS "isCorrect",
			CASE WHEN shown.graded THEN coalesce(pa.points, 0) ELSE 0 END AS points, pa.time_ms AS "timeMs",
			qu.time_limit AS "timeLimit", CASE WHEN shown.graded THEN qu.difficulty * $2 ELSE 0 END AS "maxPoints",
			CASE WHEN shown.graded THEN coalesce(
				(SELECT string_agg(ca.text, ' / ' ORDER BY ca.position) FROM answers ca WHERE ca.question_id = qu.id AND ca.is_correct),
				CASE WHEN s.correct_min = s.correct_max THEN s.correct_min::text ELSE s.correct_min || ' - ' || s.correct_max END,
				(SELECT string_agg(ri.text, ' ' ORDER BY ri.position) FROM question_reorder_items ri WHERE ri.question_id = qu.id),
				''
			) ELSE '' END AS "correctAnswer"
		FROM players p
		JOIN runs r ON r.id = p.run_id
		JOIN quizzes q ON q.id = r.quiz_id
		JOIN questions qu ON qu.quiz_id = q.id
		CROSS JOIN LATERAL (SELECT qu.graded AND NOT ($3 AND ${HIDDEN_SCORE}) AS graded) shown
		LEFT JOIN player_answers pa ON pa.player_id = p.id AND pa.question_id = qu.id
		LEFT JOIN answers a ON a.id = pa.answer_id
		LEFT JOIN question_sliders s ON s.question_id = qu.id
		WHERE p.id = $1 AND (r.mode <> 'aloud' OR pa.player_id IS NOT NULL)
		ORDER BY qu.position`,
		[playerId, POINTS_PER_DIFFICULTY, asPlayer],
	);

	return rows;
};

export const isPlayerOwnedBy = async (playerId: number, userId: number): Promise<boolean> => {
	const { rowCount } = await pool.query(`SELECT 1 FROM ${FINISHED_PLAYERS} WHERE p.id = $1 AND p.user_id = $2`, [playerId, userId]);

	return Boolean(rowCount);
};

export const DELETED_USERNAME = 'Deleted user';

// Anonymises instead of deleting the row: quizzes, runs and players keep pointing at it.
export const deleteAccount = async (userId: number): Promise<void> => {
	await withTransaction(async (client) => {
		await client.query('DELETE FROM user_identities WHERE user_id = $1', [userId]);
		await client.query(
			`UPDATE users SET email = NULL, password_hash = NULL, username = $2, deleted_at = now() WHERE id = $1`,
			[userId, DELETED_USERNAME],
		);
		// What their games and form responses kept of who they are.
		await client.query('UPDATE players SET email = NULL, nickname = $2 WHERE user_id = $1', [userId, DELETED_USERNAME]);
	});
};

export const isBanned = async (userId: number): Promise<boolean> => {
	const { rowCount } = await pool.query('SELECT 1 FROM users WHERE id = $1 AND banned_at IS NOT NULL', [userId]);

	return Boolean(rowCount);
};
