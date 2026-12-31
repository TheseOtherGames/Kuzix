import { pool, withTransaction } from '../../core/db/pool';
import { assert } from '../../core/httpError';
import { randomToken } from '../auth/auth.service';
import { cleanAvatar, cleanEmail, cleanUsername, findUserById } from '../user/user.service';
import { getQuiz } from '../quiz/quiz.service';
import { QUESTION_KINDS } from '../quiz/question.kinds';
import type { FormResult, FormView, Quiz } from '../quiz/quiz.types';
import { scoreForm } from './form.score';

// Nickname stored for responses to a form that does not ask who answers.
const ANONYMOUS = 'Anonymous';

// A form someone may fill right now: not deleted, and open (a 'form' run without ended_at).
const findOpenForm = async (uid: string): Promise<{ quiz: Quiz; runId: number }> => {
	const { rows } = await pool.query<{ quizId: number; runId: number }>(
		`SELECT q.id AS "quizId", r.id AS "runId" FROM quizzes q JOIN runs r ON r.quiz_id = q.id AND r.ended_at IS NULL AND r.mode = 'form'
		WHERE q.uid = $1 AND q.kind = 'form' AND q.deleted_at IS NULL`,
		[uid],
	);
	const quiz = rows[0] ? await getQuiz(rows[0].quizId) : null;
	assert(quiz, 'This form is not taking answers', 404);

	return { quiz, runId: rows[0].runId };
};

export const getForm = async (uid: string): Promise<FormView> => {
	const { quiz } = await findOpenForm(uid);

	return {
		uid: quiz.uid,
		title: quiz.title,
		askName: quiz.askName,
		askEmail: quiz.askEmail,
		questions: quiz.questions.map((question) => {
			const view = QUESTION_KINDS[question.type].view(question);

			return {
				type: question.type,
				text: question.text,
				image: question.image,
				required: question.required,
				...view,
				answersCount: view.answers.length,
			};
		}),
	};
};

// One response = one player of the form's open run, so the results page reads it like a game.
export const submitForm = async (uid: string, body: unknown, userId: number | null): Promise<FormResult> => {
	const { quiz, runId } = await findOpenForm(uid);
	const input = body as { nickname?: unknown; email?: unknown; avatar?: unknown; answers?: unknown } | null;
	const avatar = cleanAvatar(input?.avatar);
	// Linked to the account only when the form asks who answers: an anonymous form stays anonymous even when logged in.
	const user = (quiz.askName || quiz.askEmail) && userId !== null ? await findUserById(userId) : null;
	const nickname = quiz.askName ? user?.username ?? cleanUsername(input?.nickname) : ANONYMOUS;
	const email = quiz.askEmail ? user?.email ?? cleanEmail(input?.email) : null;
	const scored = scoreForm(quiz.questions, input?.answers);
	await withTransaction(async (client) => {
		const { rows } = await client.query<{ id: number }>(
			'INSERT INTO players (run_id, user_id, token, nickname, email, avatar, score) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id',
			[
				runId,
				user?.id ?? null,
				randomToken(),
				nickname,
				email,
				avatar,
				scored.score,
			],
		);
		for (const { questionId, judged, points } of scored.rows) {
			await client.query(
				`INSERT INTO player_answers (player_id, question_id, answer_id, value, pin_x, pin_y, item_order, is_correct, time_ms, points)
				VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, $9)`,
				[
					rows[0].id,
					questionId,
					judged.answerId,
					judged.value,
					judged.pin?.x ?? null,
					judged.pin?.y ?? null,
					judged.order ?? null,
					judged.correct,
					points,
				],
			);
		}
		// Re-ranks the whole run: fine for a form's size, a rank column computed on read if responses grow large.
		await client.query(
			`UPDATE players p SET rank = ranked.rank
			FROM (SELECT id, rank() OVER (ORDER BY score DESC)::int AS rank FROM players WHERE run_id = $1) ranked
			WHERE p.id = ranked.id`,
			[runId],
		);
	});

	return quiz.showScore ? { correct: scored.correct, graded: scored.graded } : {};
};
