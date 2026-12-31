---
name: server-feature
description: How to add or change Express routes, services, middleware, database schema or OAuth providers in Kuzix server/. Use for any REST API, auth or PostgreSQL work.
---

# Server features (server/src)

## Layers

Per feature (`features/auth|user|quiz|game/`):

```
<name>.routes.ts       express Router: parse the request, call services, send JSON. No SQL here.
<name>.service.ts      business logic and SQL through `pool` / `withTransaction` (core/db/pool.ts)
<name>.middleware.ts   auth: requireAuth (async, DB lookup: rejects banned, deleted, and tokens issued before `users.tokens_valid_after`; sets req.userId + req.isAdmin), `readActiveBearer(req)` / `readActiveToken(token)` (same checks, null instead of an error: routes where the account is optional, and the WebSocket), `readBearer` (no DB check: display hints on public GETs only) · quiz: requireQuizOwner (sets req.quiz, 404 otherwise)
<name>.types.ts        types (mirrored in front/src/interfaces/<Domain>/<Domain>Interface.ts)
```

`core/`: `config.ts` (loads `server/.env`, two levels up), `rateLimit.ts` (in-memory fixed window: `createLimiter(max, windowMs)` → `{ wait(key), hit(key) }` for custom keys, and the `rateLimit` per-IP middleware built on it; `index.ts` sets `trust proxy` loopback and mounts 600/min on `/api` + 30/min on `/api/auth/login|register|verify` and `/api/users/me/password`, all before the JSON parser; an IPv6 client is limited per /64; WebSocket gameplay is not limited, only wrong join codes are (see `game-protocol`): keep limits generous, a classroom shares one IP), `db/pool.ts` + `db/schema.sql` (idempotent DDL, run on startup by `migrate()`), `httpError.ts`, `errorHandler.ts`, `express.d.ts` (augments Request with userId and quiz). Game: `game.ts` (state machine), `game.server.ts` (WebSocket), `game.registry.ts`, `scoring.ts`.

Routers are mounted in `index.ts` under `/api/<area>`.

Quiz routes (`/api/quizzes`): `:id` is the quiz **uid** (`requireQuizOwner` → `findQuizIdByUid`); create/duplicate/copy answer `{ uid }`. Public, before `requireAuth`: `GET /public?q=` (library, `listPublicQuizzes`; with a Bearer token (read by `readBearer`, no DB check: display hints only) each row also says `isOwn`, `reported` = the viewer has an open report, and `copied` = the viewer has a non-deleted copy), `GET /public/:uid` (`QuizPreview` via `previewPublicQuiz`: question/answer texts, **never `isCorrect`** so players can't look answers up; 404 unless the source is available). Rest `requireAuth`: `POST /public/:uid/copy` (`copyPublicQuiz`, 409 if the viewer already has a non-deleted copy), `POST /public/:uid/report` (`{ reason }` 1–500 chars, `reportPublicQuiz`: 403 on own quiz, a repeat open report is a silent no-op via the partial unique index `quiz_reports_open`), `PUT /:id/public` (`{ isPublic }`, `setPublic`), `POST /:id/pull` (`pullSource`, refresh a copy from its source), `GET /`, `POST /`, `GET|PUT|DELETE /:id` (`GET` returns `QuizDetail` = `Quiz` + `hasAnswers`), `POST /:id/open|close|duplicate|code` (`open` assigns the join code, `close` clears it; `code` regenerates it, open quizzes only, and pushes it to a live game), `GET|DELETE /:id/runs`, `DELETE /:id/runs/:runId` (soft-clear finished runs' stats via `clearStats`), `GET /:id/players/:playerId`. `DELETE` is a soft delete (`deleteQuiz`) plus `abortGame`.

User routes (`/api/users`): public, before `requireAuth`: `GET /public/:uid` (creator card, `getPublicProfile` in `quiz.service.ts`, 404 unless the user has an available library quiz; Bearer read like the library for `isOwn`/`reported`). The rest is `requireAuth` (`/me`, `/me/export`, history, stats, claim, `PUT /me/password`).

Form routes (`/api/forms`, `features/form/`, public, `readActiveBearer` for the optional user): `GET /:uid` (`getForm` → `FormView`), `POST /:uid` (`submitForm`, `{ nickname, email, avatar, answers }`, nickname only read when `askName`, email when `askEmail`, `rateLimit(30, 60_000)`, 201 `FormResult { correct, graded }`, `{}` when `showScore` is off); both 404 `This form is not taking answers` unless the form has an open `form` run. See `kuzix-conventions` "Forms".

Image routes (`/api/images`, `features/image/`): `POST /` (`requireAuth`, 30/min per user, `express.raw` capped at `MAX_UPLOAD_BYTES` 2 MB (nginx `client_max_body_size 3m` on `/api/`), body decoded and re-encoded by `processImage` (sharp), `saveImage` → `201 { hash }`; also runs the orphan cleanup and the 30-unused cap) and public `GET /:hash` (`isImageHash` first; answers with `nosniff`, `CSP default-src 'none'; sandbox`, `Content-Disposition: inline`, `CORP same-origin` and an immutable 1-year cache: keep those headers on anything serving user bytes). `insertQuestions` calls `assertImagesExist` first (400 instead of a foreign key 500).

Admin routes (`/api/admin`, `requireAuth` + `requireAdmin` from `admin/admin.middleware.ts`, each route gated with `allow(...areas)`, see the conventions skill "App admins"): `GET /overview` (DB counts + live games from `game.registry`), `GET /users?q=`, `GET /users/:id` (users, quizzes or reports area; `email` is null without the users area; `AdminUserDetail`: + ban reason, total score, sign-in methods, quiz list), `PATCH /users/:id` (`{ isAdmin }`, never self), `POST|DELETE /users/:id/ban` (`{ reason? }` ≤ 300 chars, never self; only a full admin bans or unbans a full admin), `GET /quizzes?q=` (deleted included), `GET /games` (live registry snapshot), `GET /quizzes/:id` (any area but overview; `QuizPreview` **with** `correct` answer indexes, deleted quizzes included: `getQuiz(id, true)` + shared `toPreview(quiz, withCorrect)`), `POST /quizzes/:id/close` (= owner Close: `closeRun` + `abortGame`), `POST|DELETE /quizzes/:id/moderation` (`{ kind: 'warned'|'banned', reason? }` via shared `reasonOf` ≤ 300 chars; `moderateQuiz` writes a `user_notes` row on the owner, `clearModeration` keeps it; `assertCanModerate`: 403 on one's own quiz unless full admin). `GET|POST /roles`, `PUT|DELETE /roles/:id` (`cleanRoleInput`, 409 on a taken name), `PUT /users/:id/role` (`{ roleId: number | null }`). `GET /reports?status=open|resolved` (`listReports`: open oldest first, resolved newest first), `POST /reports/:id/dismiss` (404 once resolved); a role holder neither sees nor dismisses reports about their own quizzes. `moderateQuiz` also resolves every open report of the quiz. `/overview` has `openReports`. `/users/me/export` includes `reports` (`listOwnReports`). Admin routes use the integer id, not the uid. Lists are capped at `LIST_LIMIT` (200, mirrored in the front views).

## Rules

- Express 5 forwards async errors to the error handler, so handlers don't need try/catch.
- Signal an error by throwing:
	- `throw new HttpError(status, message)`
	- `assert(cond, message, status = 400)`

	The error handler returns `{ error: message }` for these. Any other error becomes a 500 and is logged.
- Validate every request body at the boundary. Follow `parseQuizInput` and `cleanUsername`/`cleanAvatar` (avatar: any 1–64 char string; the front decides how to draw it): check types and bounds, trim strings, return a clean typed object.
- SQL:
	- always parameterized (`$1`)
	- camelCase through column aliases: `time_limit AS "timeLimit"`
	- cast counts with `::int`
- **No JSON in the database**: no `JSON`/`JSONB` columns and no `json_build_object` in new code; store fields as typed columns and shape objects in TypeScript (see `roleColumns`/`readRole`). Older queries still use `json_agg` for nested lists.
- Use `withTransaction(async (client) => ...)` for multi-statement writes. A failed statement aborts the whole transaction, so check for conflicts before inserting rather than catching a unique violation inside it.
- Error messages are English. If you add one that reaches the UI, add its French text to `frServerErrors` in `front/src/locales/fr.ts` (see front-feature).
- Pure logic that a test must import goes in its own module (like `scoring.ts`, `title.ts`): anything importing `core/db/pool` needs `DATABASE_URL`/`JWT_SECRET` and can't load under `npm test`.
- Question types: see the conventions skill (`QUESTION_KINDS` in `quiz/question.kinds.ts`). `getQuiz` loads base rows then each kind's `load`; `insertQuestions` and `toPreview` delegate to the kind.
- `getPlayerAnswers(playerId, asPlayer)` returns per question (out loud: only the questions that player was asked): `graded` (false = no right answer, or `asPlayer` on a form hiding its score: then no points and no correct answer), answer (choice text or slider guess), `isCorrect` (from `player_answers.is_correct`), `points`, `maxPoints` (`difficulty × POINTS_PER_DIFFICULTY`), `timeMs`, `timeLimit`, `correctAnswer` (correct texts joined with ` / `).
- Detect a unique violation with `isUniqueViolation(error)` and turn it into a 409.
- Authorization:
	- Quiz routes use `requireQuizOwner`. It answers 404, never 403, so it doesn't reveal that a quiz exists.
	- Player data is checked with `isPlayerOwnedBy` / `isPlayerInQuiz`.
- Passwords use `node:crypto` scrypt (`auth.service.ts`). Do not add bcrypt. Password rule (`cleanPassword` in `auth.service.ts`, sign-up and password change): 8–200 chars with a lowercase, an uppercase, a digit and a special char; the front mirrors it in `PASSWORD_PATTERN` (`utils/Auth.ts`, used by `AuthView` and `PasswordModal`). Usernames (`cleanUsername`): 3–24 chars.
- Config comes from `config.ts`, which loads `server/.env` through `process.loadEnvFile`. Do not add dotenv. Every new variable also goes in `server/.env.example`.

## Schema changes

Edit `core/db/schema.sql` using only idempotent statements (`CREATE ... IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`; a CHECK whose list grows is dropped and re-added by name, like `questions_type_check`). There is no migration tool. Keep it that way until a change can't be made idempotent.

## Email confirmation (SMTP)

Optional, like SSO: `SMTP_HOST`/`SMTP_PORT` (465 = TLS, else STARTTLS)/`SMTP_USER`/`SMTP_PASSWORD`/`SMTP_FROM` in `config.smtp`. `SMTP_HOST` empty = off: register answers `201 { token, user }` and logs in at once, exactly as before. On (`mailEnabled` in `features/auth/auth.mail.ts`, nodemailer):
- `POST /api/auth/register` creates the account and answers `202 { confirmationSent: true }` (no token; `503` if the email fails, the account stays and the next login resends). Body `locale` (`en`/`fr`) picks the email language (`CONFIRM_TEXT`). The email is `multipart/alternative`: `confirmationText` (plain) + `confirmationHtml`, from `Kuzix <SMTP_FROM>` (an SMTP_FROM already in `Name <address>` form is kept).
- **Email HTML rules (deliverability):** tables + inline styles only, `role="presentation"`, max-width 560; no images (the logo is the multicolour "Kuzix" text wordmark on the `#10151f` band, then a 6-colour answer strip), no scripts, forms, external CSS or web fonts (Fredoka falls back to Trebuchet/Arial); one short hidden preheader; every link on `FRONT_URL`, and the raw link shown under the button; same words in the text part; `escapeHtml` on every interpolated value; `color-scheme: light`. Hex colours are copied from the brand kit (`BrandView`). Check changes in Mailpit: `GET :8025/api/v1/message/<id>/html-check` (aim ≈ 90% supported) and `/link-check`, and look at `:8025/view/<id>.html` at 760 and 400 px.
- `POST /api/auth/login` with the right password on an unconfirmed account → `403 Confirm your email first…` and a fresh link. Sends are throttled to one per 5 min per account (`claimConfirmationSend` on `users.verification_sent_at`, released if sending fails); a wrong password never sends.
- The link is `${FRONT_URL}/auth/verify#token=<jwt>`: 24 h, signed with its own key (`${JWT_SECRET}:confirm-email`, `signEmailToken`/`readEmailToken`) so it can never pass as a login token; it carries the email, so it dies if the address changes. The front posts it to `POST /api/auth/verify` (`confirmEmail`, idempotent; 30/min like login) and sends the user to `/login`. No auto-login from the link.
- Only password login checks `email_verified_at`; accounts made before SMTP was turned on must confirm once at their next login. Without a password reset, someone who registered another person's address blocks it until the owner uses SSO.

To test locally, the user runs Mailpit (SMTP `:1025`, UI/API `:8025`): start the test server with `SMTP_HOST=127.0.0.1 SMTP_PORT=1025` and read messages with `GET :8025/api/v1/messages`. Leave the messages already in it alone. Without Mailpit, a fake SMTP sink (a `node:net` server answering 250 to everything and logging DATA) on another port works too.

## Adding an OAuth provider

1. In `features/auth/oauth.providers.ts`, add an `OAuthProvider`: `authorizeUrl`, `tokenUrl`, `scope`, credentials, and `fetchProfile` returning `{ id, email (verified only, else null), username }`. A verified email links to the existing account with that email (`findOrCreateOAuthUser`, lowercased); if that account never confirmed its email (`email_verified_at` NULL: every password sign-up made without SMTP), linking drops its password and revokes its tokens (`tokens_valid_after = now()`), so whoever registered someone else's address first loses access; a confirmed account keeps its password. Linking or signing up through a provider sets `email_verified_at`. The callback redirects to `/auth/callback#token=…`; the front accepts it only if that tab started the login (`startOAuth` on the provider button click, checked by `consumeOAuth`), so a crafted callback link can't log a visitor into another account. Then register it in the `providers` map.
2. Add the credentials to `config.ts` and `.env.example`.
3. Add a label in `PROVIDER_LABELS` in `front/src/utils/Auth.ts` (shared by AuthView and the Account card in the profile Settings tab).
4. Register the redirect URI with the provider: `${SERVER_URL}/api/auth/<name>/callback`.

A provider shows up in `/api/auth/providers` only when its `clientId` is set. Accounts are linked by `user_identities`, then by verified email. Emails are unique case-insensitively (`users_email_lower` index on `lower(email)`, schema.sql), so a password sign-up with an SSO account's address gets the 409. `User.providers` (from `USER_COLUMNS`) lists the login methods: `password` when a password hash is set + linked provider names.
