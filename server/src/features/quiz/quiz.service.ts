import { randomInt } from 'node:crypto';
import type pg from 'pg';
import { pool, withTransaction } from '../../core/db/pool';
import type { PublicProfile, QuizKind, RunMode, PublicQuiz, QuizPreview, Question, Quiz, QuizInput, QuizSummary, Run, RunAnswer } from './quiz.types';
import { assert, HttpError, isUniqueViolation } from '../../core/httpError';
import { MAX_TITLE_LENGTH, uniqueTitle } from './title';
import { findUserById } from '../user/user.service';
import { limitCap, readRole, roleColumns, type RoleRow } from '../user/roles';
import type { PlanLimits } from '../user/user.types';
import { isQuestionType, isString, QUESTION_KINDS } from './question.kinds';
import { isImageHash } from '../image/image';
import { assertImagesExist } from '../image/image.service';

const CODE_CHARS = '0123456789';
export const MAX_COUNTDOWN = 10;
const DEFAULT_COUNTDOWN = 3;
// Highest "ranking every N questions" (quiz setting and live game setting).
export const MAX_RANKING_EVERY = 50;
const DEFAULT_RANKING_EVERY = 2;

const generateCode = (): string => {
	return Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
};

const isIntBetween = (value: unknown, min: number, max: number): value is number => {
	return Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
};

// `limits` = the author's (plan + role). `kind` = the stored one when editing (a quiz never becomes a form), else read from the body.
export const parseQuizInput = (body: unknown, limits: PlanLimits, storedKind?: QuizKind): QuizInput => {
	const maxQuestions = limitCap(limits.maxQuestions);
	const input = body as Partial<QuizInput> | null;
	assert(input && isString(input.title, MAX_TITLE_LENGTH), 'Title is required (max 100 characters)');
	// Missing in files exported before forms existed: they were all quizzes.
	const kind = storedKind ?? input.kind ?? 'quiz';
	assert(kind === 'quiz' || kind === 'form', 'Invalid quiz kind');
	assert(input.revealMode === 'question' || input.revealMode === 'end', 'Invalid reveal mode');
	// Missing in files exported before the setting existed: fall back to the default.
	const countdown = input.countdown ?? DEFAULT_COUNTDOWN;
	assert(isIntBetween(countdown, 0, MAX_COUNTDOWN), `Countdown must be 0 to ${MAX_COUNTDOWN} seconds`);
	const rankingEvery = input.rankingEvery ?? DEFAULT_RANKING_EVERY;
	assert(isIntBetween(rankingEvery, 0, MAX_RANKING_EVERY), `Ranking must be every 0 to ${MAX_RANKING_EVERY} questions`);
	assert(Array.isArray(input.questions) && input.questions.length >= 1, 'A quiz needs at least one question');
	assert(input.questions.length <= maxQuestions, 'Too many questions for your plan');
	const questions = input.questions.map((question, index) => {
		const label = `Question ${index + 1}`;
		assert(question && isString(question.text, 300), `${label}: text is required (max 300 characters)`);
		assert(isIntBetween(question.timeLimit, 5, 120), `${label}: time limit must be 5 to 120 seconds`);
		assert(isIntBetween(question.difficulty, 1, 5), `${label}: difficulty must be 1 to 5`);
		// Missing in files exported before question types existed: they were all multiple choice.
		const type = question.type ?? 'choice';
		assert(isQuestionType(type), `${label}: unknown question type`);
		const image = question.image ?? null;
		assert(image === null || isImageHash(image), `${label}: invalid image`);
		// A live game scores every question; only a form may ask without a right answer.
		const graded = kind === 'quiz' || question.graded !== false;
		const required = kind === 'form' && question.required === true;

		return {
			type,
			text: question.text.trim(),
			timeLimit: question.timeLimit,
			difficulty: question.difficulty,
			image,
			graded,
			required,
			...QUESTION_KINDS[type].parse({ ...question, graded }, label, limits),
		};
	});

	return {
		kind,
		askName: input.askName !== false,
		askEmail: input.askEmail !== false,
		showScore: input.showScore !== false,
		title: input.title.trim(),
		revealMode: input.revealMode,
		countdown,
		rankingEvery,
		questions,
	};
};

const insertQuestions = async (client: pg.PoolClient, quizId: number, input: QuizInput): Promise<void> => {
	await assertImagesExist(client, input.questions.flatMap((question) => question.image ?? []));
	for (const [position, question] of input.questions.entries()) {
		const { rows } = await client.query<{ id: number }>(
			'INSERT INTO questions (quiz_id, position, type, text, time_limit, difficulty, image, graded, required) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id',
			[
				quizId,
				position,
				question.type,
				question.text,
				question.timeLimit,
				question.difficulty,
				question.image,
				question.graded,
				question.required,
			],
		);
		await QUESTION_KINDS[question.type].insert(client, rows[0].id, question);
	}
};

// Titles are made unique in app code, not by a constraint; two concurrent saves can still collide (cosmetic only).
const freeTitle = async (ownerId: number, title: string, excludeQuizId: number | null = null): Promise<string> => {
	const { rows } = await pool.query<{ title: string }>(
		'SELECT title FROM quizzes WHERE owner_id = $1 AND deleted_at IS NULL AND id IS DISTINCT FROM $2',
		[ownerId, excludeQuizId],
	);

	return uniqueTitle(title, rows.map((row) => row.title));
};

interface QuizSourceLink {
	id: number;
	syncedAt: string;
}

// Returns the new quiz uid.
export const createQuiz = async (ownerId: number, input: QuizInput, source: QuizSourceLink | null = null): Promise<string> => {
	// Count-then-insert can race past the limit by one on parallel requests; fine for a plan cap.
	const { rows: [{ count }] } = await pool.query<{ count: number }>('SELECT count(*)::int AS count FROM quizzes WHERE owner_id = $1 AND deleted_at IS NULL', [ownerId]);
	assert(count < limitCap((await findUserById(ownerId))!.limits.maxQuizzes), 'Quiz limit reached for your plan');
	const title = await freeTitle(ownerId, input.title);

	return withTransaction(async (client) => {
		const { rows } = await client.query<{ id: number; uid: string }>(
			'INSERT INTO quizzes (owner_id, kind, ask_name, ask_email, show_score, title, reveal_mode, countdown, source_id, synced_at, ranking_every) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id, uid',
			[
				ownerId,
				input.kind,
				input.askName,
				input.askEmail,
				input.showScore,
				title,
				input.revealMode,
				input.countdown,
				source?.id ?? null,
				source?.syncedAt ?? null,
				input.rankingEvery,
			],
		);
		await insertQuestions(client, rows[0].id, input);

		return rows[0].uid;
	});
};

export const hasAnswers = async (quizId: number): Promise<boolean> => {
	const { rowCount } = await pool.query(
		'SELECT 1 FROM player_answers pa JOIN questions q ON q.id = pa.question_id WHERE q.quiz_id = $1 LIMIT 1',
		[quizId],
	);

	return Boolean(rowCount);
};

// Players keep their score and rank, but their per-question answers are dropped with the old questions.
// syncedAt is set by a pull: the source version the copy now holds.
export const updateQuiz = async (quiz: Quiz, input: QuizInput, syncedAt: string | null = null): Promise<void> => {
	const quizId = quiz.id;
	const title = await freeTitle(quiz.ownerId, input.title, quizId);
	// Check-then-update, an open racing the save is not blocked; lock the quiz row if that ever matters.
	assert(!(await getOpenRun(quizId)), 'Close this quiz before editing it', 409);
	await withTransaction(async (client) => {
		await client.query(
			'UPDATE quizzes SET title = $2, reveal_mode = $3, countdown = $4, updated_at = now(), synced_at = coalesce($5, synced_at), ask_name = $6, ask_email = $7, show_score = $8, ranking_every = $9 WHERE id = $1',
			[
				quizId,
				title,
				input.revealMode,
				input.countdown,
				syncedAt,
				input.askName,
				input.askEmail,
				input.showScore,
				input.rankingEvery,
			],
		);
		await client.query('DELETE FROM player_answers WHERE question_id IN (SELECT id FROM questions WHERE quiz_id = $1)', [quizId]);
		await client.query('DELETE FROM questions WHERE quiz_id = $1', [quizId]);
		await insertQuestions(client, quizId, input);
	});
};

// includeDeleted: admin previews only; owners and players never see a deleted quiz.
export const getQuiz = async (quizId: number, includeDeleted = false): Promise<Quiz | null> => {
	const { rows } = await pool.query<Omit<Quiz, 'questions'>>(
		'SELECT id, uid, code, owner_id AS "ownerId", kind, ask_name AS "askName", ask_email AS "askEmail", show_score AS "showScore", title, reveal_mode AS "revealMode", countdown, ranking_every AS "rankingEvery" FROM quizzes WHERE id = $1 AND ($2 OR deleted_at IS NULL)',
		[quizId, includeDeleted],
	);
	if (!rows[0]) {
		return null;
	}
	const questions = await pool.query<Omit<Question, 'answers'>>(
		`SELECT id, type, text, time_limit AS "timeLimit", difficulty, image, graded, required FROM questions WHERE quiz_id = $1 ORDER BY position`,
		[quizId],
	);
	// One query per kind for the whole quiz, then each question takes its own type's fields.
	const fields = await Promise.all(Object.values(QUESTION_KINDS).map((kind) => kind.load(pool, quizId)));

	return {
		...rows[0],
		questions: questions.rows.map((question) => Object.assign({ ...question, answers: [] }, ...fields.map((byQuestion) => byQuestion.get(question.id)))),
	};
};

export const findQuizIdByUid = async (uid: unknown): Promise<number | null> => {
	if (typeof uid !== 'string') {
		return null;
	}
	const { rows } = await pool.query<{ id: number }>('SELECT id FROM quizzes WHERE uid = $1 AND deleted_at IS NULL', [uid]);

	return rows[0]?.id ?? null;
};

// A library quiz that can still be copied or pulled from (s = the quiz, su = its owner).
const SOURCE_AVAILABLE = `s.is_public AND s.deleted_at IS NULL AND s.moderation IS DISTINCT FROM 'banned'
	AND su.banned_at IS NULL AND su.deleted_at IS NULL`;

export const listQuizzes = async (ownerId: number): Promise<QuizSummary[]> => {
	const { rows } = await pool.query<QuizSummary>(
		`SELECT q.uid, q.kind, q.code, q.title, q.created_at AS "createdAt", q.is_public AS "isPublic",
			q.moderation, q.moderation_reason AS "moderationReason",
			EXISTS (SELECT 1 FROM runs r WHERE r.quiz_id = q.id AND r.ended_at IS NULL) AS "isOpen",
			(SELECT count(*)::int FROM questions qu WHERE qu.quiz_id = q.id) AS "questionsCount",
			(SELECT count(*)::int FROM runs r WHERE r.quiz_id = q.id AND r.cleared_at IS NULL) AS "runsCount",
			(SELECT count(*)::int FROM players p JOIN runs r ON r.id = p.run_id WHERE r.quiz_id = q.id AND r.cleared_at IS NULL) AS "playersCount",
			CASE WHEN s.id IS NULL THEN NULL ELSE json_build_object(
				'uid', s.uid,
				'title', s.title,
				'owner', su.username,
				'available', ${SOURCE_AVAILABLE},
				'updateAvailable', (${SOURCE_AVAILABLE}) AND s.updated_at > q.synced_at
			) END AS source
		FROM quizzes q
		LEFT JOIN quizzes s ON s.id = q.source_id
		LEFT JOIN users su ON su.id = s.owner_id
		WHERE q.owner_id = $1 AND q.deleted_at IS NULL
		ORDER BY q.created_at DESC`,
		[ownerId],
	);

	return rows;
};

// Search is a plain ILIKE on title and owner, capped like the admin lists; add paging when the library grows.
// viewerId (optional) only adds display hints: isOwn hides the report button, reported fills it, copied disables adding it again.
// downloads = users who ever copied it: deleted copies still count, duplicates of a copy don't.
// ownerUid (optional) narrows it to one creator's public card.
export const listPublicQuizzes = async (search: string, viewerId: number | null, ownerUid: string | null = null): Promise<PublicQuiz[]> => {
	const { rows } = await pool.query<Omit<PublicQuiz, 'ownerRole'> & RoleRow>(
		`SELECT s.uid, s.title, su.username AS owner, su.uid AS "ownerUid", su.avatar AS "ownerAvatar", ${roleColumns('su.role_id')}, s.updated_at AS "updatedAt", s.moderation,
			(SELECT count(*)::int FROM questions qu WHERE qu.quiz_id = s.id) AS "questionsCount",
			(SELECT count(DISTINCT c.owner_id)::int FROM quizzes c WHERE c.source_id = s.id) AS downloads,
			coalesce(s.owner_id = $2::int, false) AS "isOwn",
			EXISTS (SELECT 1 FROM quizzes c WHERE c.source_id = s.id AND c.owner_id = $2::int AND c.deleted_at IS NULL) AS copied,
			EXISTS (SELECT 1 FROM quiz_reports r WHERE r.quiz_id = s.id AND r.reporter_id = $2::int AND r.resolved_at IS NULL) AS reported
		FROM quizzes s
		JOIN users su ON su.id = s.owner_id
		WHERE ${SOURCE_AVAILABLE} AND ($1 = '' OR s.title ILIKE '%' || $1 || '%' OR su.username ILIKE '%' || $1 || '%')
			AND ($3::text IS NULL OR su.uid = $3)
		ORDER BY s.updated_at DESC
		LIMIT 200`,
		[search, viewerId, ownerUid],
	);

	return rows.map((row) => {
		const { role, ...quiz } = readRole(row);

		return { ...quiz, ownerRole: role };
	});
};

// 404 unless the user has a library quiz: a profile only exists through what its owner chose to publish.
export const getPublicProfile = async (uid: string, viewerId: number | null): Promise<PublicProfile> => {
	const quizzes = await listPublicQuizzes('', viewerId, uid);
	assert(quizzes.length, 'Profile not found', 404);
	const { rows } = await pool.query<{ createdAt: string }>('SELECT created_at AS "createdAt" FROM users WHERE uid = $1', [uid]);

	return {
		uid,
		username: quizzes[0].owner,
		avatar: quizzes[0].ownerAvatar,
		role: quizzes[0].ownerRole,
		createdAt: rows[0].createdAt,
		quizzes,
	};
};

// The library quiz behind a uid (copy) or a copy's source_id (pull), with the version it is at.
const findSource = async (where: 'uid' | 'id', value: string | number): Promise<{ quiz: Quiz; updatedAt: string } | null> => {
	// ::text keeps the microseconds a JS Date would drop, so synced_at compares equal to updated_at.
	const { rows } = await pool.query<{ id: number; updatedAt: string }>(
		`SELECT s.id, s.updated_at::text AS "updatedAt" FROM quizzes s JOIN users su ON su.id = s.owner_id
		WHERE s.${where} = $1 AND ${SOURCE_AVAILABLE}`,
		[value],
	);
	const quiz = rows[0] ? await getQuiz(rows[0].id) : null;

	return quiz ? { quiz, updatedAt: rows[0].updatedAt } : null;
};

export const toPreview = async (quiz: Quiz, withCorrect: boolean): Promise<QuizPreview> => {
	const { rows } = await pool.query<{ owner: string }>('SELECT username AS owner FROM users WHERE id = $1', [quiz.ownerId]);

	return {
		uid: quiz.uid,
		title: quiz.title,
		owner: rows[0].owner,
		questions: quiz.questions.map((question) => ({
			type: question.type,
			text: question.text,
			timeLimit: question.timeLimit,
			difficulty: question.difficulty,
			image: question.image,
			...QUESTION_KINDS[question.type].preview(question, withCorrect),
		})),
	};
};

export const previewPublicQuiz = async (uid: string): Promise<QuizPreview> => {
	const source = await findSource('uid', uid);
	assert(source, 'Quiz not found', 404);

	return toPreview(source.quiz, false);
};

const toInput = (quiz: Quiz): QuizInput => ({
	kind: quiz.kind,
	askName: quiz.askName,
	askEmail: quiz.askEmail,
	showScore: quiz.showScore,
	title: quiz.title,
	revealMode: quiz.revealMode,
	countdown: quiz.countdown,
	rankingEvery: quiz.rankingEvery,
	questions: quiz.questions,
});

// A second open report from the same user is a no-op (409 would only tell them what they already know).
export const reportPublicQuiz = async (userId: number, uid: string, reason: string): Promise<void> => {
	const source = await findSource('uid', uid);
	assert(source, 'Quiz not found', 404);
	assert(source.quiz.ownerId !== userId, 'You cannot report your own quiz', 403);
	await pool.query(
		`INSERT INTO quiz_reports (quiz_id, reporter_id, reason) VALUES ($1, $2, $3)
		ON CONFLICT (quiz_id, reporter_id) WHERE resolved_at IS NULL DO NOTHING`,
		[source.quiz.id, userId, reason],
	);
};

// GDPR export: the reports a user filed.
export const listOwnReports = async (userId: number): Promise<{ quiz: string; reason: string; createdAt: string }[]> => {
	const { rows } = await pool.query<{ quiz: string; reason: string; createdAt: string }>(
		`SELECT q.title AS quiz, r.reason, r.created_at AS "createdAt"
		FROM quiz_reports r JOIN quizzes q ON q.id = r.quiz_id WHERE r.reporter_id = $1 ORDER BY r.created_at`,
		[userId],
	);

	return rows;
};

export const copyPublicQuiz = async (userId: number, uid: string): Promise<string> => {
	const source = await findSource('uid', uid);
	assert(source, 'Quiz not found', 404);
	const { rowCount } = await pool.query('SELECT 1 FROM quizzes WHERE source_id = $1 AND owner_id = $2 AND deleted_at IS NULL', [source.quiz.id, userId]);
	assert(!rowCount, 'This quiz is already in your quizzes', 409);

	return createQuiz(userId, toInput(source.quiz), { id: source.quiz.id, syncedAt: source.updatedAt });
};

// Same rules as an owner edit (closed quiz only, per-question stats dropped): it is one.
export const pullSource = async (quiz: Quiz): Promise<void> => {
	const { rows } = await pool.query<{ sourceId: number | null }>('SELECT source_id AS "sourceId" FROM quizzes WHERE id = $1', [quiz.id]);
	assert(rows[0].sourceId, 'This quiz is not a copy');
	const source = await findSource('id', rows[0].sourceId);
	assert(source, 'The original quiz is no longer public', 409);
	await updateQuiz(quiz, toInput(source.quiz), source.updatedAt);
};

export const setPublic = async (quizId: number, isPublic: boolean): Promise<void> => {
	if (isPublic) {
		const { rows } = await pool.query<{ isCopy: boolean; banned: boolean; isForm: boolean }>(
			`SELECT source_id IS NOT NULL AS "isCopy", moderation = 'banned' AS banned, kind = 'form' AS "isForm" FROM quizzes WHERE id = $1`,
			[quizId],
		);
		assert(!rows[0].isForm, 'Forms cannot be published', 409);
		assert(!rows[0].banned, 'This quiz was banned by a moderator', 403);
		assert(!rows[0].isCopy, 'A copy of a library quiz cannot be published', 409);
	}
	await pool.query('UPDATE quizzes SET is_public = $2 WHERE id = $1', [quizId, isPublic]);
};

// A duplicated copy stays a copy, so it can still pull and can't be republished as someone's own.
export const duplicateQuiz = async (quiz: Quiz): Promise<string> => {
	const { rows } = await pool.query<{ id: number | null; syncedAt: string; banned: boolean }>(
		`SELECT source_id AS id, synced_at::text AS "syncedAt", moderation IS NOT DISTINCT FROM 'banned' AS banned FROM quizzes WHERE id = $1`,
		[quiz.id],
	);
	// The duplicate would carry no flag and could be opened and published again.
	assert(!rows[0].banned, 'This quiz was banned by a moderator', 403);

	return createQuiz(quiz.ownerId, toInput(quiz), rows[0].id ? { id: rows[0].id, syncedAt: rows[0].syncedAt } : null);
};

// Opening a phones game is what gives the quiz its join code; aloud games and forms have none (nobody joins).
export const openRun = async (quizId: number, mode: RunMode): Promise<void> => {
	const { rowCount } = await pool.query(`SELECT 1 FROM quizzes WHERE id = $1 AND moderation = 'banned'`, [quizId]);
	assert(!rowCount, 'This quiz was banned by a moderator', 403);
	try {
		await pool.query('INSERT INTO runs (quiz_id, mode) VALUES ($1, $2)', [quizId, mode]);
	} catch (error) {
		if (isUniqueViolation(error)) {
			throw new HttpError(409, 'This quiz is already open');
		}

		throw error;
	}
	if (mode === 'phones') {
		// Not in the insert's transaction (a unique violation would abort it); a crash between leaves an open quiz without code, closing it again fixes it.
		await assignNewCode(quizId);
	}
};

export const getOpenRun = async (quizId: number): Promise<{ id: number; mode: RunMode } | null> => {
	const { rows } = await pool.query<{ id: number; mode: RunMode }>('SELECT id, mode FROM runs WHERE quiz_id = $1 AND ended_at IS NULL', [quizId]);

	return rows[0] ?? null;
};

// Gives the quiz a fresh code; the old code and its share links stop working.
export const assignNewCode = async (quizId: number): Promise<string> => {
	for (let attempt = 0; attempt < 10; attempt++) {
		try {
			const code = generateCode();
			await pool.query('UPDATE quizzes SET code = $2 WHERE id = $1', [quizId, code]);

			return code;
		} catch (error) {
			if (!isUniqueViolation(error)) {
				throw error;
			}
		}
	}

	throw new Error('Could not generate a free quiz code');
};

// Every session end (finished, stopped or closed) goes through here, and each one retires the code,
// so a code that circulated in one class can't be used to drop into the next session.
export const closeRun = async (quizId: number): Promise<void> => {
	await withTransaction(async (client) => {
		await client.query('UPDATE runs SET ended_at = now() WHERE quiz_id = $1 AND ended_at IS NULL', [quizId]);
		await client.query('UPDATE quizzes SET code = NULL WHERE id = $1', [quizId]);
	});
};

// Returns the closed quiz ids so the caller can abort their live games.
export const closeOwnerRuns = async (ownerId: number): Promise<number[]> => {
	const { rows } = await pool.query<{ quizId: number }>(
		`SELECT DISTINCT r.quiz_id AS "quizId" FROM runs r JOIN quizzes q ON q.id = r.quiz_id
		WHERE q.owner_id = $1 AND r.ended_at IS NULL`,
		[ownerId],
	);
	for (const { quizId } of rows) {
		await closeRun(quizId);
	}

	return rows.map((row) => row.quizId);
};

export const deleteQuiz = async (quizId: number): Promise<void> => {
	await withTransaction(async (client) => {
		await client.query('UPDATE runs SET ended_at = now() WHERE quiz_id = $1 AND ended_at IS NULL', [quizId]);
		await client.query('UPDATE quizzes SET deleted_at = now(), code = NULL WHERE id = $1', [quizId]);
	});
};

// Finished runs only: a running game keeps its stats. No runId = every run of the quiz.
export const clearStats = async (quizId: number, runId?: number): Promise<void> => {
	await pool.query(
		'UPDATE runs SET cleared_at = now() WHERE quiz_id = $1 AND ($2::int IS NULL OR id = $2) AND ended_at IS NOT NULL AND cleared_at IS NULL',
		[quizId, runId ?? null],
	);
};

export const listRuns = async (quizId: number): Promise<Run[]> => {
	const runs = await pool.query<Omit<Run, 'players'>>(
		'SELECT id, mode, started_at AS "startedAt", ended_at AS "endedAt" FROM runs WHERE quiz_id = $1 AND cleared_at IS NULL ORDER BY started_at DESC',
		[quizId],
	);
	const players = await pool.query<Omit<Run['players'][number], 'answers'> & { runId: number }>(
		`SELECT p.id, p.run_id AS "runId", p.nickname, p.email, p.avatar, p.score, p.rank
		FROM players p JOIN runs r ON r.id = p.run_id
		WHERE r.quiz_id = $1 ORDER BY p.score DESC`,
		[quizId],
	);

	// Positions, not ids: the front matches them with the quiz it already loaded (editing a played quiz wipes its answers).
	const answers = await pool.query<Omit<RunAnswer, 'pin'> & { playerId: number; pinX: number | null; pinY: number | null }>(
		`SELECT pa.player_id AS "playerId", qu.position AS question, a.position AS answer, pa.value, pa.is_correct AS "isCorrect",
			pa.pin_x AS "pinX", pa.pin_y AS "pinY", pa.item_order AS "order",
			pa.time_ms AS "timeMs", pa.points
		FROM player_answers pa
		JOIN questions qu ON qu.id = pa.question_id
		LEFT JOIN answers a ON a.id = pa.answer_id
		WHERE qu.quiz_id = $1`,
		[quizId],
	);

	return runs.rows.map((run) => ({
		...run,
		players: players.rows.filter((player) => player.runId === run.id).map(({ runId, ...player }) => ({
			...player,
			answers: answers.rows.filter((row) => row.playerId === player.id).map(({
				playerId, pinX, pinY, ...row
			}) => ({ ...row, pin: pinX === null || pinY === null ? null : { x: pinX, y: pinY } })),
		})),
	}));
};

export const isPlayerInQuiz = async (playerId: number, quizId: number): Promise<boolean> => {
	const { rowCount } = await pool.query(
		'SELECT 1 FROM players p JOIN runs r ON r.id = p.run_id WHERE p.id = $1 AND r.quiz_id = $2 AND r.cleared_at IS NULL',
		[playerId, quizId],
	);

	return Boolean(rowCount);
};

export const findQuizIdByCode = async (code: string): Promise<number | null> => {
	const { rows } = await pool.query<{ id: number }>('SELECT id FROM quizzes WHERE code = $1 AND deleted_at IS NULL', [code]);

	return rows[0]?.id ?? null;
};
