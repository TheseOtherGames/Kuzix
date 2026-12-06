---
name: kuzix-conventions
description: Code style and architecture rules for the Kuzix quiz game (Vue front + Express server). Use before writing or reviewing any code in front/ or server/.
---

# Kuzix conventions

## Layout

- `front/` (Vue 3 SPA) and `server/` (Express) are **separate git repositories**. Never import across them.
- The root `package.json` holds the dependencies and scripts for both. Install packages at the root, never inside `front/` or `server/`.
- `front/` is organised by **technical layer** (same layout as the Portfolio project); `server/` by **feature folder** (lowercase):

	```
	front/src/
	  main.ts, App.vue, Router.ts, i18n.ts (t, tp, locale)
	  assets/styles/main.css    variables, resets, base styles
	  locales/                  en.ts, fr.ts
	  interfaces/<Domain>/      <Domain>Interface.ts: Admin, Game, Quiz, User (types mirrored from the server)
	  utils/                    PascalCase TS modules: API, Answers, Auth, Avatars, ButtonTitles, Changelog, Download, GameSocket, Theme, Toast
	  views/pages/              every routed <Name>View.vue
	  views/components/<domain>/  one folder per page or feature: layout, admin, auth, brand, dashboard, game (shared by host + play), home, host, play, profile, quiz, results
	  views/components/utils/<category>/  generic UI: image (AppIcon, AvatarIcon), form (BaseButton, PillButton, SaveBar), card, modal, tooltip, badge, notification
	  shared/icons/, shared/avatar-parts/  SVG files only

	server/src/
	  index.ts
	  core/                config.ts, db/ (pool.ts, schema.sql), httpError.ts, errorHandler.ts, express.d.ts
	  features/<name>/     auth, user, quiz, game, admin: <name>.routes.ts, <name>.service.ts, <name>.middleware.ts,
	                       <name>.types.ts, pure helpers (+ their *.test.ts)
	```

	- Front: a component belongs to its domain folder under `views/components/`; generic, domain-free UI goes in `views/components/utils/<category>/`.
	- **A page (`views/pages/`) only composes components and holds the main logic**: data loading, API calls, sockets, route guards, state that several children share, and handlers for the events they emit. Every self-contained block of markup (a card, a table, a screen of a game phase, a modal with its own form) is its own component that owns its markup, styles and local state (copy-to-clipboard, a dismissed flag, a drag state). Keep only page layout CSS in the page. Children talk back with `emit` / `v-model`, never by reaching into the page.
	- Naming: folders lowercase; Vue components PascalCase (`HostView.vue`); front TS files PascalCase (`utils/GameSocket.ts`, `interfaces/Quiz/QuizInterface.ts`); server TS files `<name>.<role>.ts` (`quiz.service.ts`, `game.types.ts`).
	- Server cross-feature imports are allowed (e.g. `quiz.routes` uses `auth/auth.middleware`), but `core/` never imports from `features/`.
- Types are **duplicated**, not shared. If you change a shape that crosses the wire, update both copies: `server/src/features/<name>/<name>.types.ts` and `front/src/interfaces/<Domain>/<Domain>Interface.ts`. `game.types.ts` and `GameInterface.ts` are verbatim copies; keep them identical.

## Formatting (enforced by `.editorconfig` in each project and the root `eslint.config.js`)

- Tabs for indentation (width 4), including JSON. Only YAML uses spaces.
- Braces on every control structure, even single-line ones, on the same line as the statement.
- Callbacks are always arrow functions. Module-level functions are `const name = (...) => {}`.
- Never more than one blank line in a row.
- One blank line before `return`, `throw`, `break` and `continue`, unless it is the first statement of its block.
- Unfold big arrays, objects and destructuring (4+ items): one item per line, trailing comma. Shorter ones stay inline, like `reactive({ email: '', password: '', username: '' })`. Import and export lines are never unfolded. Function arguments stay inline.
- In `front/`, every import of a project file uses the `@/` alias (`@/utils/API`, `@/views/components/admin/AdminChart.vue`), even within the same folder; never `./` or `../`. The alias is set in `vite.config.ts` + `tsconfig.json`.
- Name every variable, parameter and loop variable after what it holds (`stats`, `count`, `answerIndex`, `(first, second) =>` in sorts), never one or two letters. Kept exceptions: the i18n helpers `t`/`tp`, and names that are already words or standard (`id`, `to` for a route, `db`, `ws`, `ai`, `en`/`fr`). An unused param stays `_`.
- These rules (and tab indent, no trailing spaces) are enforced by ESLint (`@stylistic`) in the root `eslint.config.js`. Run `npm run lint:fix` after editing; `npm run lint` must be clean.

	```ts
	import { computed, reactive, ref, watch } from 'vue';

	const form = reactive({ email: '', password: '' });
	const PRIVATE_PREFIXES = [
		'/api/',
		'/auth/',
		'/dashboard',
		'/quizzes/',
	];

	const find = (ids: string[], id: string): string | undefined => {
		if (!id) {
			return undefined;
		}
		const found = ids.find((x) => x === id);

		return found;
	};
	```

- Comments only for what the code cannot say. No JSDoc on obvious functions.
- A deliberate shortcut gets a plain comment naming its limit and upgrade path. Never prefix comments with `ponytail:` or any other tag. This overrides the ponytail plugin, which asks for that tag: write the comment without it, and strip any `ponytail:` you find in code you touch.

## TypeScript

- `strict` everywhere. Both projects use `moduleResolution: bundler` with extensionless imports. The server runs through `tsx` (a runtime dependency), so it has no build step; only the front is built (`npm run build` → `front/dist`, served by the server via `npm start`). SEO (sitemap, robots, llms.txt, meta, JSON-LD sitelinks): see the `front-feature` skill "SEO".
- Prefer `interface` for data shapes and `type` for unions.
- Use `import type` for type-only imports.

## Checks before finishing

```
npm run lint        # ESLint style rules (npm run lint:fix to autofix)
npm run typecheck   # tsc on server and vue-tsc on front
npm test            # node --test 'server/src/**/*.test.ts' (quoted: Node expands the glob, sh would only go one level deep)
```

Non-trivial server logic (scoring, validation, ranking) gets one small `*.test.ts` next to it, written with `node:test` and `node:assert/strict`.

## Keep the skills up to date

The skills in `.claude/skills/` are the project's living docs. Any change that makes a skill wrong or incomplete (a new file, component, route, store, endpoint, table, message, rule, convention, or a renamed/removed one) updates that skill in the same change, before committing. Fix the line that is wrong rather than appending a contradiction; add new facts in the section where a reader would look for them. A new recurring kind of work with no skill gets a new skill (folder + `SKILL.md` with `name` and a `description` saying when to use it). This rule covers itself: when the way skills are kept changes, update this section and the `changelog` skill's checklist.

## Domain rules (do not break)

- A quiz is only **soft-deleted** by its owner (`quizzes.deleted_at`), so players' history and stats keep pointing at it. Deleting ends any open run and aborts the live game. Every owner/join lookup (`getQuiz`, `listQuizzes`, `findQuizIdByCode`) filters `deleted_at IS NULL`; history queries deliberately don't.
- Owners can **clear stats** (`DELETE /api/quizzes/:id/runs[/:runId]` → `clearStats(quizId, runId?)`): a soft hide, `runs.cleared_at = now()` on finished runs only (a running game keeps its stats). Owner-side run queries (`runsCount`, `listRuns`, `isPlayerInQuiz`) filter `cleared_at IS NULL`; player history deliberately doesn't. UI on the results page: "Clear stats" danger button (all) + a trash icon per session, both through one warning modal (`clearing = 'all' | Run`); a "← My quizzes" back link in the header.
- Opening a quiz creates a `runs` row, and the quiz counts as open while a run has `ended_at IS NULL`. A partial unique index allows only one open run per quiz.
- Only an **open** quiz is frozen (`updateQuiz` answers 409). Editing a played quiz deletes its `player_answers` (players keep `score`/`rank`, but per-question stats are lost), so the editor warns first when `GET /quizzes/:id` returns `hasAnswers: true`.
- Quizzes are referenced outside the server by `quizzes.uid` (10 hex chars, DB default, unique): every `/api/quizzes/:id` route, front URL (`/quizzes/<uid>/edit`, `/host/<uid>`…) and the WebSocket `host` message (`quizUid`). `requireQuizOwner` resolves it with `findQuizIdByUid`; the integer id stays internal (FKs, game registry, admin routes). Create/duplicate/copy answer `{ uid }`.
- **Library** (`/library`, public, no auth to read): an owner publishes an original quiz (`quizzes.is_public`, `PUT /quizzes/:uid/public`); anyone logged in copies it (`POST /quizzes/public/:uid/copy`) into a normal quiz with `source_id` + `synced_at` (the source's `updated_at` when copied, kept as `::text` to keep microseconds). `updateQuiz` bumps `updated_at`, so a copy shows "Get update" while the source is newer; `POST /quizzes/:uid/pull` replaces the copy through `updateQuiz` (same rules as an edit: closed only, per-question stats dropped). A copy (or a duplicate of one) can't be published. One live copy per user: copying again is a 409 until that copy is deleted (`PublicQuiz.copied` disables the button). Copiers see a read-only preview first (`GET /quizzes/public/:uid`, no correct answers); `QuizSummary.source.uid` lets the dashboard preview the update. The library card shows `PublicQuiz.downloads`: distinct users who ever copied it (deleted copies still count, duplicates of a copy don't). A source counts only while public, not deleted, not banned and its owner not banned/deleted (`SOURCE_AVAILABLE`).
- **Creator card** (`/creators/<users.uid>`, public, `GET /api/users/public/:uid` → `PublicProfile` via `getPublicProfile`): avatar, username, member since and the user's library quizzes (`listPublicQuizzes(search, viewer, ownerUid)`, so the same `SOURCE_AVAILABLE` rules). It **only exists while the user has at least one available public quiz**: otherwise 404, so publishing is what makes a profile visible. `users.uid` (10 hex, like quizzes) is the only user reference in public URLs; `PublicQuiz.ownerUid` links library cards to it. The dashboard publish modal warns on the first publish (no quiz `isPublic` yet) and shows a "My public profile" pill while one is.
- **Reports** (`quiz_reports`: quiz, reporter, reason, `resolved_at`/`resolved_by`): any logged-in user flags a library quiz (flag button on `PublicQuizCard`, hidden on `isOwn`, filled + inert while `reported`; reason modal in `LibraryView`); admins review them in `/admin/reports`. Dismissing resolves one report; warning/banning the quiz resolves all its open ones. The owner is never told who reported.
- **Quiz moderation** (admin, `POST|DELETE /api/admin/quizzes/:id/moderation`, `{ kind: 'warned' | 'banned', reason? }`): `quizzes.moderation` + `moderation_reason` shown to the owner on the dashboard card. Banned = unpublished, can't be opened or republished, live game aborted; copies already made are kept. Each warn/ban adds a `user_notes` row on the owner (shown as "Moderation history" in `AdminUserModal`); lifting the flag keeps the note.
- Quiz titles are unique per owner among non-deleted quizzes: `uniqueTitle` (`server/src/features/quiz/title.ts`) appends ` (2)`, ` (3)`… on create, import, duplicate and rename. Duplicating `X (2)` gives the next free number of `X`.
- A quiz has a `countdown` setting (0–10 s, default 3): the "get ready" countdown before each question. `parseQuizInput` defaults it to 3 when missing, so exports made before it existed still import.
- A quiz code is 6 digits (`generateCode`; the database CHECK still allows `[a-z0-9]`). Only 1,000,000 codes, so wrong guesses are rate limited per IP (see `game-protocol`). A quiz only has a code **while open** (`quizzes.code` is nullable): `openRun` assigns one, `closeRun` (every session end: finished, stopped, closed) and `deleteQuiz` set it to `NULL`. The owner can regenerate it while open (`POST /quizzes/:id/code`, 409 when closed; `assignNewCode` retries on unique violations). Never key anything long-lived on the code; use the quiz id.
- App admins: `users.is_admin` (default false, the first one is granted by hand in SQL), exposed as `user.isAdmin`. A role can also open admin **sections** (`roles.admin_overview|users|quizzes|games|reports` booleans, `UserRole.admin`); `user.adminAreas` = every section + `'roles'` for a full admin, else the role's sections. `'roles'` (role CRUD, role assignment, the admin flag) is never grantable, so a role holder can't raise their own access, and only a full admin can ban a full admin. `/api/admin/*` goes through `requireAuth` + `requireAdmin` (loads `req.adminAreas`, 404 when empty), then per route `allow(...areas)` (404 otherwise): moderation accepts quizzes or reports, quiz close quizzes or games, `GET /users/:id` and `GET /quizzes/:id` (detail popups) any area. An admin cannot change their own admin flag. The front route guard (`meta.requiresAdmin` + per-page `meta.adminArea`, renders the not-found page at the same URL; `/admin` without the overview goes to the first allowed page of `ADMIN_PAGES` in `utils/Roles.ts`), the drawer (filtered by `adminAreas`) and the header "Admin" pill (`adminAreas.length`) are UX only.
- `requireAuth` reads the user row on every request (tokens are long-lived): unknown, deleted, or token issued before `users.tokens_valid_after` → 401, banned → 403 `This account has been banned`, and it sets `req.isAdmin`. Admins ban with `users.banned_at` + optional `ban_reason` (admin-only): login (password and OAuth) is refused, and `banUser` closes the user's open runs + `abortGame`. Quizzes and history are kept. No self-ban. The front `api()` logs out on that 403.
- Password accounts can **change their password** (`PUT /api/users/me/password` `{ currentPassword, newPassword }`, `changePassword` in `user.service.ts`; Profile → Settings → Account card, button only when `providers` has `password`, `PasswordModal`). Wrong current password = 400 (never 403: the front logs out on it). It sets `tokens_valid_after = now()`, so every other session is logged out, and answers `{ token }`, which the front swaps in (`changePassword` in `utils/Auth.ts`).
- Users can **download their data** (`GET /api/users/me/export`, Profile → Settings → Account card): one JSON with account, stats, owned quizzes as references only (title, createdAt; content goes through the quiz export) and played games with answers. No ids at all (user, quiz, player).
- Users can **delete their account** (`DELETE /api/users/me`, Profile → Settings → Account card, confirm modal): `deleteAccount` anonymises the row instead of deleting it: `email`/`password_hash` = NULL, `username` = `DELETED_USERNAME` (`'Deleted user'`), `user_identities` removed, `deleted_at` set. Quizzes, runs and players are kept; open runs are closed + `abortGame` (`closeOwnerRuns`, shared with `banUser`). `requireAuth` treats a deleted user as unknown (401).
- Each user has a `users.plan` (default `'free'`). A plan's limits/perks live only in `PLANS` (`server/src/features/user/plans.ts`) and reach the front as `user.limits` (added by `toUser` in `user.service.ts`). To add a perk: a field in `PlanLimits` (both `user.types.ts`) + a value per plan. To add a plan: extend the `Plan` type and `PLANS`. Never store a limit as its own user column.
- **Roles** (`roles`: unique name, icon = a system icon name, colour `#rrggbb`, one nullable `max_*` column per `PlanLimits` key (`LIMIT_COLUMNS` in `roles.ts`; NULL = plan value); `users.role_id` ON DELETE SET NULL, one role per user): admins create/edit/delete them in `/admin/roles` and assign one in `AdminUserModal`. A role's limits **override** the plan's, key by key (`mergeLimits` in `server/src/features/user/roles.ts`, applied by `toUser`), so every limit check keeps reading `user.limits`. `cleanRoleInput` validates (unknown limit keys dropped, values 1–10000, or `UNLIMITED` = -1 for no limit). A limit can be -1: compare through `limitCap` (-1 → `Infinity`, `roles.ts` server and `utils/Roles.ts` front), display through `formatLimit` (front, `∞`), and a no-limit `maxPlayers` reaches the host as `null` (no seat counter). Public shape `UserRole`: select it with `roleColumns(roleIdColumn)` (flat `"role.<field>"` subquery columns, works in `RETURNING`) and rebuild it with `readRole(row)`; is on `User.role`, `PublicQuiz.ownerRole`, `PublicProfile.role`, `AdminUser.role`. Users without a role show nothing. Anyone can list every role with `GET /api/users/roles` (`listRoleCatalog` → `RoleCatalog { plan: PLANS.free, roles }`, no holder counts) for the public `/roles` page. A new perk in `PlanLimits` also needs a `roles` column + `LIMIT_COLUMNS` entry, an entry in `ROLE_LIMITS` (`front/src/utils/Roles.ts`) + `roles.perk.*`/`roles.limit.*` keys.
- A quiz has at most `limits.maxQuestions` questions (free: 20). `parseQuizInput(body, limits)` (the author's `PlanLimits`, also passed to every kind's `parse(question, label, limits)`) enforces it on create/update/import; the front reads `auth.user.limits.maxQuestions` (editor add button, AI prompt count).
- A user owns at most `limits.maxQuizzes` non-deleted quizzes (free: 10; deleting one frees a slot). `createQuiz` enforces it (so create, import and duplicate all hit it); the dashboard shows `n / max` and hides New quiz + Duplicate at the limit.
- A game seats at most the **quiz owner's** `limits.maxPlayers` (free: 30), read per `join` in `game.server.ts` and enforced in `Game.addPlayer` (counts in-flight inserts, so parallel joins can't overshoot; 409 `This game is full`). Rejoins never count; a kick frees a seat.
- A question has a **type** (`QuestionType`: `choice` | `slider` | `pin` | `reorder`, `questions.type`, default `choice`; `parseQuizInput` defaults a missing type to `choice`, so old exports still import). Everything type-specific lives in one kind object per type in `QUESTION_KINDS` (`server/src/features/quiz/question.kinds.ts`, + `question.kinds.test.ts`): `parse` (validation), `insert`/`load` (storage), `judge` (a player's answer → `{ correct, answerId, value }`), `view` (question snapshot), `reveal`, `preview`. The quiz service and `Game` only call these. To add a type: extend `QuestionType` (both copies) + the `questions_type_check` list in `schema.sql`, an optional settings block on `QuestionInput`/`QuestionDraft` (+ its own table, like `question_sliders`), a kind, the texts in `getPlayerAnswers` (one `coalesce` branch), its answer column in the `getStats` "answered" filter (`user.service.ts`) and in `isGiven` (`QuizResultsView`), a branch in `Game.answer` if the judged value is not the raw one (`judged.pin ?? judged.order`), then the front kind (see `front-feature` "Question types").
- A **choice** question has 2 to 6 answers, one per palette colour and shape icon (`front/src/utils/Answers.ts`). A **slider** question has no answers (`answers: []`) but `slider: { min, max, step, correctMin, correctMax }` (`question_sliders`): a guess in `[correctMin, correctMax]` is right, equal bounds = one exact value. The correct range is hidden from players and from the library preview until the reveal. A **pin** question **requires a picture** (`parse` refuses `image: null`) and has `pin: { area }`, a polygon of 3 to 40 points (`question_pin_points`: position, `x`/`y` as 0–1 fractions of the picture's width/height, so any display size or ratio judges the same); a pin `{ x, y }` inside it (even-odd `isInArea`, server + `utils/Pin.ts`) is right. The area is hidden like the slider's range. Its picture is the one shown on players' phones. A **reorder** question has `reorder: { items }` (`question_reorder_items`: position, text), 2 to `limits.maxReorderItems` (free: 6, role-overridable, `max_reorder_items`) texts of ≤ 80 characters in the right order; each player gets their own shuffle (seeded by question id + player id, see `game-protocol`) and sends back the texts in order; right only when every text is in place (equal texts are interchangeable). The library preview gets them shuffled, admins in order.
- A question can have one **picture** (`questions.image` = hash of an `images` row, `QuestionInput.image: string | null`, optional on `QuestionDraft`; `parseQuizInput` defaults it to `null` so old exports still import). Images are `BYTEA` rows keyed by the first 32 hex of the SHA-256 of the stored bytes (same picture = same row, so copies, duplicates and exports just carry the hash). A picture picked in the editor stays in the browser (object URL in `question.image`) and is uploaded only when the quiz is saved (`uploadPendingImages`), so pictures of a quiz never saved never reach the server. The browser sends the original file (≤ `MAX_UPLOAD_BYTES` 2 MB, keep front and server equal); **the server does all the work** with `sharp` (`features/image/image.ts` `processImage` → `ImageInfo`, + `image.test.ts`): only JPEG/PNG/WebP/GIF are decoded (format read from the bytes, never SVG/TIFF/HTML, declared Content-Type ignored), ≤ 100 M decoded pixels (frames × frame area) and ≤ 500 frames, EXIF orientation applied, longest side resized to `MAX_IMAGE_SIDE` 1280, a **Kuzix logo watermark** (`features/image/watermark.svg`: the header logo, `shared/icons/logo.svg` + multicolour "Kuzix" then a white ".fr", in Fredoka 700, converted to paths with fontTools so the server needs no font, outlined in `#2a2238`; about 9% of the shorter side tall, at most 40% of the width, 90% opacity; rebuild it if the header logo changes) stamped bottom-right on every frame (one frame-sized SVG overlay `tile`d over the frame strip: a plain composite would mark only the last frame), then always stored as WebP (animated when the source was, so GIFs keep their animation), quality lowered until ≤ 400 KB (still) or 2 MB (animated). Re-encoding drops EXIF/GPS and anything hidden. The watermark is what keeps the server from being used as free image hosting: never add a path that stores uploaded bytes untouched. Rows from before 0.8.10 may still be unmarked JPEG/GIF (the `mime` check keeps them valid). The editor and board use plain `<img>`, so animations play there. Unused images (no question points at them) are deleted after a day on the next upload, and a user may hold at most 30 unused ones. Pictures show in the editor, the host board (hidden at reveal) and quiz previews, and on players' phones only for pin questions. Quiz exports carry the hash, so a file only re-imports on a server that has the picture.
- `player_answers` stores what the game judged: `answer_id` (choice), `value` (slider guess), `pin_x`/`pin_y` (pin; `RunAnswer.pin`), `item_order INTEGER[]` (reorder: positions in the right order, `{0,1,2…}` = right; `RunAnswer.order`) and `is_correct` (set when answering, so stats never re-judge). `RunAnswer` carries `answer`, `value`, `isCorrect`.
- A run has a **game mode** (`runs.mode`: `phones` or `aloud`, see `game-protocol` "Game modes"). `player_answers.answer_id` is nullable: NULL with `value` NULL = asked but not answered (aloud turns; phones mode saves no row for a skip). `RunAnswer.answer` is `number | null`; results (`QuizResultsView`) count an aloud player only over the questions they were asked (their rows), a phones player over every question. `SessionsTable` badges aloud sessions.
- Points are `difficulty × 200`, scaled from 100% down to 50% depending on answer time (`server/src/features/game/scoring.ts`).
- The creator cannot join their own quiz as a player (enforced on `join` in `gameServer.ts`); they host it instead.
- Guests play without an account. Their `players.token` lets them reconnect, or claim the score after logging in.
