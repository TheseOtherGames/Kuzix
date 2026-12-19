CREATE TABLE IF NOT EXISTS users (
	id SERIAL PRIMARY KEY,
	email TEXT UNIQUE,
	password_hash TEXT,
	username TEXT NOT NULL,
	avatar TEXT NOT NULL DEFAULT '🦊',
	created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Subscription plan; its limits live in server/src/features/user/plans.ts.
ALTER TABLE users ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free';

-- Application admin (access to /admin). Grant the first one by hand: UPDATE users SET is_admin = true WHERE email = '...';
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT false;

-- Banned by an admin: every request and login is refused while set.
ALTER TABLE users ADD COLUMN IF NOT EXISTS banned_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS ban_reason TEXT;

-- Tokens issued before this are refused (set when a verified social login takes over a password account).
ALTER TABLE users ADD COLUMN IF NOT EXISTS tokens_valid_after TIMESTAMPTZ;

-- Email proven by a confirmation link or an SSO provider (NULL = never proven, e.g. sign-ups made without SMTP).
-- Only checked at password login while SMTP is configured.
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;
-- Last confirmation email sent, to throttle resends.
ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_sent_at TIMESTAMPTZ;

-- One account per email, case-insensitively: older SSO sign-ups stored the provider's casing.
-- If this fails at startup, two accounts share an address in different cases: merge them by hand.
UPDATE users SET email = lower(email)
WHERE email <> lower(email) AND NOT EXISTS (SELECT 1 FROM users other WHERE other.email = lower(users.email));
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower ON users (lower(email));

-- Account deleted by its owner: email, username and logins are wiped, quizzes and game history stay.
ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- Admin-made roles: a badge (name, icon, colour) shown on public pages. Each max_* overrides the same limit
-- of the holder's plan, NULL keeps the plan value, -1 means no limit (LIMIT_COLUMNS in server/src/features/user/roles.ts).
CREATE TABLE IF NOT EXISTS roles (
	id SERIAL PRIMARY KEY,
	name TEXT NOT NULL UNIQUE,
	icon TEXT NOT NULL,
	color TEXT NOT NULL,
	max_quizzes INTEGER CHECK (max_quizzes > 0 OR max_quizzes = -1),
	max_questions INTEGER CHECK (max_questions > 0 OR max_questions = -1),
	max_players INTEGER CHECK (max_players > 0 OR max_players = -1),
	-- Admin panel sections the role opens (ADMIN_COLUMNS in roles.ts). Roles and the admin flag stay full-admin only.
	admin_overview BOOLEAN NOT NULL DEFAULT false,
	admin_users BOOLEAN NOT NULL DEFAULT false,
	admin_quizzes BOOLEAN NOT NULL DEFAULT false,
	admin_games BOOLEAN NOT NULL DEFAULT false,
	admin_reports BOOLEAN NOT NULL DEFAULT false,
	created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- -1 (no limit) allowed on tables made before it existed.
ALTER TABLE roles DROP CONSTRAINT IF EXISTS roles_max_quizzes_check;
ALTER TABLE roles ADD CONSTRAINT roles_max_quizzes_check CHECK (max_quizzes > 0 OR max_quizzes = -1);
ALTER TABLE roles DROP CONSTRAINT IF EXISTS roles_max_questions_check;
ALTER TABLE roles ADD CONSTRAINT roles_max_questions_check CHECK (max_questions > 0 OR max_questions = -1);
ALTER TABLE roles DROP CONSTRAINT IF EXISTS roles_max_players_check;
ALTER TABLE roles ADD CONSTRAINT roles_max_players_check CHECK (max_players > 0 OR max_players = -1);
ALTER TABLE roles ADD COLUMN IF NOT EXISTS max_reorder_items INTEGER CHECK (max_reorder_items > 0 OR max_reorder_items = -1);
ALTER TABLE users ADD COLUMN IF NOT EXISTS role_id INTEGER REFERENCES roles(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS user_identities (
	provider TEXT NOT NULL,
	provider_user_id TEXT NOT NULL,
	user_id INTEGER NOT NULL REFERENCES users(id),
	PRIMARY KEY (provider, provider_user_id)
);

CREATE TABLE IF NOT EXISTS quizzes (
	id SERIAL PRIMARY KEY,
	code CHAR(6) NOT NULL UNIQUE CHECK (code ~ '^[a-z0-9]{6}$'),
	owner_id INTEGER NOT NULL REFERENCES users(id),
	title TEXT NOT NULL,
	reveal_mode TEXT NOT NULL DEFAULT 'question' CHECK (reveal_mode IN ('question', 'end')),
	created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seconds of "get ready" countdown shown before each question (0 = none).
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS countdown INTEGER NOT NULL DEFAULT 3 CHECK (countdown BETWEEN 0 AND 10);
-- Full-screen ranking between questions, every N questions (0 = never).
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS ranking_every INTEGER NOT NULL DEFAULT 2 CHECK (ranking_every BETWEEN 0 AND 50);

-- Soft delete: players' history still points at deleted quizzes.
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- A quiz only has a join code while it is open (see openRun / closeRun).
ALTER TABLE quizzes ALTER COLUMN code DROP NOT NULL;

-- Stable public reference (URLs, API); the integer id stays internal.
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS uid TEXT NOT NULL DEFAULT substr(md5(gen_random_uuid()::text), 1, 10);
CREATE UNIQUE INDEX IF NOT EXISTS quizzes_uid ON quizzes (uid);

-- Public profile URL (/creators/<uid>); the integer id stays internal.
ALTER TABLE users ADD COLUMN IF NOT EXISTS uid TEXT NOT NULL DEFAULT substr(md5(gen_random_uuid()::text), 1, 10);
CREATE UNIQUE INDEX IF NOT EXISTS users_uid ON users (uid);

-- Library: a public quiz can be copied by anyone; a copy remembers its source and the source version it holds.
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS source_id INTEGER REFERENCES quizzes(id);
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS synced_at TIMESTAMPTZ;

-- Admin moderation: a warned quiz stays usable, a banned one leaves the library and cannot be opened.
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS moderation TEXT CHECK (moderation IN ('warned', 'banned'));
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS moderation_reason TEXT;

-- 'quiz' = played live (phones or aloud), 'form' = filled by anyone at /forms/<uid> while open (features/form).
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'quiz' CHECK (kind IN ('quiz', 'form'));
-- Forms only: what each response must give (name, email; both off = anonymous) and whether it sees its score once sent.
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS ask_name BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS ask_email BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS show_score BOOLEAN NOT NULL DEFAULT true;
-- Replaced by ask_name + ask_email before any release.
ALTER TABLE quizzes DROP COLUMN IF EXISTS ask_identity;

CREATE TABLE IF NOT EXISTS questions (
	id SERIAL PRIMARY KEY,
	quiz_id INTEGER NOT NULL REFERENCES quizzes(id),
	position INTEGER NOT NULL,
	text TEXT NOT NULL,
	time_limit INTEGER NOT NULL CHECK (time_limit BETWEEN 5 AND 120),
	difficulty INTEGER NOT NULL CHECK (difficulty BETWEEN 1 AND 5)
);

-- Question type. Adding one: extend this list, give it a settings table below if it needs one, and a kind in quiz/question.kinds.ts.
ALTER TABLE questions ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'choice';
ALTER TABLE questions DROP CONSTRAINT IF EXISTS questions_type_check;
ALTER TABLE questions ADD CONSTRAINT questions_type_check CHECK (type IN ('choice', 'slider', 'pin', 'reorder'));

-- false = no right or wrong answer (forms only): every answer is saved as not correct and scores nothing.
ALTER TABLE questions ADD COLUMN IF NOT EXISTS graded BOOLEAN NOT NULL DEFAULT true;
-- Forms only: a response must answer it (always false in a quiz).
ALTER TABLE questions ADD COLUMN IF NOT EXISTS required BOOLEAN NOT NULL DEFAULT false;

-- Question pictures: resized, watermarked and re-encoded as WebP by features/image/image.ts, served by GET /api/images/:hash.
-- hash = first 32 hex chars of the SHA-256 of data (same picture = same row). Rows no question uses are deleted after a day.
CREATE TABLE IF NOT EXISTS images (
	hash CHAR(32) PRIMARY KEY CHECK (hash ~ '^[0-9a-f]{32}$'),
	mime TEXT NOT NULL,
	width INTEGER NOT NULL CHECK (width > 0),
	height INTEGER NOT NULL CHECK (height > 0),
	data BYTEA NOT NULL,
	owner_id INTEGER NOT NULL REFERENCES users(id),
	created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE images DROP CONSTRAINT IF EXISTS images_mime_check;
ALTER TABLE images ADD CONSTRAINT images_mime_check CHECK (mime IN ('image/webp', 'image/jpeg', 'image/gif'));
-- Already compressed: skip TOAST's pointless pglz pass.
ALTER TABLE images ALTER COLUMN data SET STORAGE EXTERNAL;
CREATE INDEX IF NOT EXISTS images_owner ON images (owner_id);
ALTER TABLE questions ADD COLUMN IF NOT EXISTS image CHAR(32) REFERENCES images(hash);
CREATE INDEX IF NOT EXISTS questions_image ON questions (image) WHERE image IS NOT NULL;

-- Slider question: players guess a value between min and max; right when it falls in [correct_min, correct_max] (equal = one exact value).
CREATE TABLE IF NOT EXISTS question_sliders (
	question_id INTEGER PRIMARY KEY REFERENCES questions(id) ON DELETE CASCADE,
	min DOUBLE PRECISION NOT NULL,
	max DOUBLE PRECISION NOT NULL,
	step DOUBLE PRECISION NOT NULL CHECK (step > 0),
	correct_min DOUBLE PRECISION NOT NULL,
	correct_max DOUBLE PRECISION NOT NULL,
	CHECK (min < max AND min <= correct_min AND correct_min <= correct_max AND correct_max <= max)
);

-- Pin question: players drop a pin on the question picture; right inside the polygon of these points (joined in position order,
-- the last back to the first). x/y are fractions of the picture's width/height.
CREATE TABLE IF NOT EXISTS question_pin_points (
	question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
	position INTEGER NOT NULL,
	x DOUBLE PRECISION NOT NULL CHECK (x BETWEEN 0 AND 1),
	y DOUBLE PRECISION NOT NULL CHECK (y BETWEEN 0 AND 1),
	PRIMARY KEY (question_id, position)
);

-- Reorder question: the items in the right order (players get them shuffled).
CREATE TABLE IF NOT EXISTS question_reorder_items (
	question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
	position INTEGER NOT NULL,
	text TEXT NOT NULL,
	PRIMARY KEY (question_id, position)
);

CREATE TABLE IF NOT EXISTS answers (
	id SERIAL PRIMARY KEY,
	question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
	position INTEGER NOT NULL,
	text TEXT NOT NULL,
	is_correct BOOLEAN NOT NULL
);

-- A run is one opening of a quiz; the quiz is open while a run has no ended_at.
CREATE TABLE IF NOT EXISTS runs (
	id SERIAL PRIMARY KEY,
	quiz_id INTEGER NOT NULL REFERENCES quizzes(id),
	started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
	ended_at TIMESTAMPTZ
);

-- Owner cleared the stats: hidden from them, players keep the run in their history.
ALTER TABLE runs ADD COLUMN IF NOT EXISTS cleared_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS runs_one_open_per_quiz ON runs (quiz_id) WHERE ended_at IS NULL;

-- Game mode of the run: 'phones' (players join with the code) or 'aloud' (no phones, the host adds players and judges).
ALTER TABLE runs ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'phones' CHECK (mode IN ('phones', 'aloud'));
-- 'form': a form accepting responses (one players row per response, no live game).
ALTER TABLE runs DROP CONSTRAINT IF EXISTS runs_mode_check;
ALTER TABLE runs ADD CONSTRAINT runs_mode_check CHECK (mode IN ('phones', 'aloud', 'form'));

-- Needs runs, so it sits after its CREATE TABLE (a fresh database has no runs before).
UPDATE quizzes q SET code = NULL
WHERE code IS NOT NULL AND NOT EXISTS (SELECT 1 FROM runs r WHERE r.quiz_id = q.id AND r.ended_at IS NULL);

CREATE TABLE IF NOT EXISTS players (
	id SERIAL PRIMARY KEY,
	run_id INTEGER NOT NULL REFERENCES runs(id),
	user_id INTEGER REFERENCES users(id),
	token TEXT NOT NULL UNIQUE,
	nickname TEXT NOT NULL,
	avatar TEXT NOT NULL,
	score INTEGER NOT NULL DEFAULT 0,
	rank INTEGER,
	joined_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS players_user_id ON players (user_id);
-- Set by form responses that ask for it (quizzes.ask_email); game players have none.
ALTER TABLE players ADD COLUMN IF NOT EXISTS email TEXT;

CREATE TABLE IF NOT EXISTS player_answers (
	player_id INTEGER NOT NULL REFERENCES players(id),
	question_id INTEGER NOT NULL REFERENCES questions(id),
	answer_id INTEGER NOT NULL REFERENCES answers(id),
	time_ms INTEGER NOT NULL,
	points INTEGER NOT NULL,
	PRIMARY KEY (player_id, question_id)
);

-- NULL = the question was asked to this player but they gave no answer (aloud mode, where each player only gets their turns).
ALTER TABLE player_answers ALTER COLUMN answer_id DROP NOT NULL;

-- Answer of a question type without answer rows (slider: the guessed value).
ALTER TABLE player_answers ADD COLUMN IF NOT EXISTS value DOUBLE PRECISION;
-- Pin question: where the pin was dropped (fractions of the picture, like question_pin_points).
ALTER TABLE player_answers ADD COLUMN IF NOT EXISTS pin_x DOUBLE PRECISION;
ALTER TABLE player_answers ADD COLUMN IF NOT EXISTS pin_y DOUBLE PRECISION;
-- Reorder question: the order given, as positions of question_reorder_items ({0,1,2…} = right).
ALTER TABLE player_answers ADD COLUMN IF NOT EXISTS item_order INTEGER[];
-- Set by the game when the answer is given, so stats never need to know how each question type is judged.
ALTER TABLE player_answers ADD COLUMN IF NOT EXISTS is_correct BOOLEAN;
UPDATE player_answers pa SET is_correct = coalesce((SELECT a.is_correct FROM answers a WHERE a.id = pa.answer_id), false) WHERE is_correct IS NULL;
ALTER TABLE player_answers ALTER COLUMN is_correct SET DEFAULT false;
ALTER TABLE player_answers ALTER COLUMN is_correct SET NOT NULL;

-- Moderation history on the owner: one row per quiz warning or ban, kept when the quiz is cleared.
CREATE TABLE IF NOT EXISTS user_notes (
	id SERIAL PRIMARY KEY,
	user_id INTEGER NOT NULL REFERENCES users(id),
	quiz_id INTEGER NOT NULL REFERENCES quizzes(id),
	admin_id INTEGER NOT NULL REFERENCES users(id),
	kind TEXT NOT NULL CHECK (kind IN ('warned', 'banned')),
	reason TEXT,
	created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Library reports: a user flags a public quiz, admins review them. One open report per user and quiz.
CREATE TABLE IF NOT EXISTS quiz_reports (
	id SERIAL PRIMARY KEY,
	quiz_id INTEGER NOT NULL REFERENCES quizzes(id),
	reporter_id INTEGER NOT NULL REFERENCES users(id),
	reason TEXT NOT NULL,
	created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
	resolved_at TIMESTAMPTZ,
	resolved_by INTEGER REFERENCES users(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS quiz_reports_open ON quiz_reports (quiz_id, reporter_id) WHERE resolved_at IS NULL;
