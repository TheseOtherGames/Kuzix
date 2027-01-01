---
name: run-app
description: Launch Kuzix locally (PostgreSQL, server, Vite front), verify a change end to end with a scripted game, and take screenshots. Use when asked to run, start, test or screenshot the app.
---

# Running Kuzix

## Normal dev run

```
npm run dev   # server on PORT of server/.env, default 3000 (tsx watch) + front :5173 (Vite, proxies /api and /ws to the same PORT)
```

Production-like run: `npm run build` (Vite → `front/dist`, minified with oxc + lightningcss, no sourcemaps; also emits `sitemap.xml`, `robots.txt`, `llms.txt` from `FRONT_URL` in `server/.env`), then `npm start`: the server serves `front/dist` on :3000 (`/assets` cached 1 year immutable, other GETs fall back to `index.html`, unknown `/api/*` stays a JSON 404). Set `FRONT_URL` and `SERVER_URL` to the server's public URL before building/running in production.

This needs `server/.env` (copy it from `server/.env.example`) with `POSTGRES_USER`/`POSTGRES_PASSWORD`/`POSTGRES_DB` (+ optional `POSTGRES_HOST`/`POSTGRES_PORT`; the server builds the connection URL from them, and the same vars create the DB in `docker-compose.yml`; a `DATABASE_URL` overrides them) and `JWT_SECRET`. Never print or commit `.env`. The schema is applied automatically on startup.

## Isolated test run (does not touch the user's DB or .env)

**First run `lsof -i :3000 -sTCP:LISTEN`.** The user often has `npm run dev` running; if :3000 is taken, the test server fails with `EADDRINUSE` and a script hitting :3000 silently talks to the user's dev server and DB. In that case start both the test server and Vite with the same spare port inline (`PORT=3055`): the Vite proxy (`front/vite.config.ts`) reads `PORT` from the environment, then `server/.env`, default 3000. The user's `.env` may set another port than 3000: check that one too (`grep ^PORT server/.env`).

Check :3000 again right before each scripted run, not only at the start of the session: the user may start `npm run dev` in between, and a script pointed at :3000 then writes to their dev database.

Navigating a DevTools-driven page away does **not** close its WebSockets unless the page closes them on `pagehide`: Chrome's back/forward cache freezes the page with sockets open. `GameSocket` handles this; keep it in mind when a test expects a disconnect.

`data-tip` tooltips sit in `@media (hover: hover)`, which headless Chrome never matches (even with `Emulation.setEmulatedMedia`): to check one, inject a test `<style>` that shows that element's `::before`.

Headless `--screenshot` hangs when combined with `--user-data-dir`. For logged-in pages, start Chrome with `--remote-debugging-port=9333` and drive it over the DevTools WebSocket from a Node script (`Page.navigate`, `Runtime.evaluate`, `Page.captureScreenshot`; enable `Emulation.setFocusEmulationEnabled` so `:focus` styles like tooltips render). Set `localStorage['kuzix-locale']` to `'fr'` to check the French UI.

To log in, set `localStorage['kuzix-token'] = '<jwt>'` (`Runtime.evaluate` on any app page) once with a scratchpad `--user-data-dir`, then reload and reuse that dir for the next shots. Loading `/auth/callback#token=<jwt>` directly no longer works: the callback only accepts a token when the same tab clicked a social login button (`startOAuth(redirect)` / `consumeOAuth()` in `utils/Auth.ts`, a `sessionStorage` entry holding the page to go back to).

The user's machine already listens on 5432, so use a throwaway container on another port:

```
podman run -d --rm --name kuzix-pg-test -e POSTGRES_USER=kuzix -e POSTGRES_PASSWORD=kuzix -e POSTGRES_DB=kuzix -p 55432:5432 docker.io/library/postgres:17-alpine
```

Start the server with variables set inline, which take priority over `.env`. Always pass `SMTP_HOST=` (empty): otherwise the `.env` mail settings apply, sign-up answers 202 without a token and emails go out. Start Vite on a spare port, with the same `PORT` so its proxy targets the test server.

```
DATABASE_URL=postgres://kuzix:kuzix@localhost:55432/kuzix JWT_SECRET=test SMTP_HOST= PORT=3000 timeout 300 npx tsx server/src/index.ts > <scratchpad>/server.log 2>&1 &
PORT=3000 timeout 300 npx vite --config front/vite.config.ts --port 5199 > <scratchpad>/vite.log 2>&1 &
```

## End-to-end game script

Node 24 has a global `WebSocket` and `fetch`, so a plain `.mjs` script in the scratchpad can play a whole game:

1. `POST /api/auth/register` to get a token.
2. `POST /api/quizzes` with a 2-question draft (`timeLimit` ≥ 5), then `POST /api/quizzes/:uid/open` (create answers `{ uid }`; every `/quizzes/:id` route takes the uid).
3. `GET /api/quizzes` to read the code.
4. Open a host socket: `{type:'host', quizUid, token}`.
5. Open two player sockets with `{type:'join', code, nickname, avatar}`.
6. Host sends `next`. Players send `{type:'answer', index}`. Assert on the latest `host-state`/`player-state`.
7. Test the timeout path by not answering and waiting `timeLimit` seconds.
8. Afterwards check `/users/me/claim`, `/users/me/history`, `/users/me/stats`, `/quizzes/:id/runs`.

## Screenshots

Playwright's Chromium is cached at `~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome`:

```
chrome --headless --no-sandbox --hide-scrollbars --window-size=400,850 --virtual-time-budget=4000 --screenshot=<scratchpad>/x.png http://localhost:5199/play/abc123
```

Use 1280×800 for desktop and 400×850 for mobile. Then look at the PNG with Read.

### Landing page screenshots (`front/public/screenshots/*.webp`)

Shots: `host`, `player`, `lobby`, `results`, `display` (board with the Remote control popup open), `remote` (phone remote, 400×850). Demo data: account `QuizMaster` (avatar `fox`), quiz "Space & Planets" (12 questions, Q1 "Which planet is known as the Red Planet?" Venus/Mars/Jupiter/Mercury, difficulty 2, 60 s; countdown 3, answers after each question), 8 players (Léa, Tom, Noah, Inès, Zoé, Max, Mia, Sam) joined as Node sockets with varied avatars and tag colours, `localStorage['kuzix-theme'] = 'dark'`, `kuzix-locale = 'en'`, `kuzix-decor-off = 'particles,scenery,titles,ground,mascot'` (no seasonal decor nor mascot: the shots must not date). Take the lobby, host, player, remote and display shots **in one game** so the join code is the same in all of them; retake them all together. Order: lobby → click Start → 5 of 8 answer → `host` (timer ~54) → `player`: close Sam's Node socket, set `sessionStorage['kuzix-player-<code>']` to Sam's `playerToken` in a second CDP tab (`PUT /json/new`) at 400×850 and open `/play/<code>` → `remote`: same tab to `/host/<uid>` (second host device = remote) → navigate it away, open the popup on the display, then send `pause { paused: false }` from a Node host socket (the popup pauses the game, the shot wants the question behind the blur and "1 remote connected": the Node socket counts as the one remote) → `display` → close it, rejoin Sam from Node, play Q2 and Q3 with every player → `results` (session in progress). `Page.bringToFront` before each capture.

**What each shot shows** (a change to any of these means retaking that shot): `lobby`: `JoinPanel` (Go to, code, QR, Share link, New code), roster chips + kick, seats taken (`maxPlayers` from `plans.ts`), setup chips (questions, reveal mode, countdown, settings), Start; `host`: `GameBar` (join code chip, question counter, settings, pause, players, remote, stop, theme, language), question card, `TimerRing` + difficulty pill (stars, level name, points from scoring), answered count, answer tiles; `player`: player bar (close, title, counter, points), timer, `AnswerPad` shapes; `remote`: remote bar, display status + Show here, question + answers, timer, answered count, bottom dock (code, pause, players, settings, stop); `display`: `RemoteModal` (text, QR, remotes count) over the board; `results`: site header (logo, nav, avatar), session picker + CSV buttons, stat cards, players table. Also retake when an avatar part used by the demo players, a theme colour, a font or the shared background changes visibly.

**Easter egg, keep it on every retake:** every QR code visible in a landing screenshot (lobby join QR, Remote control popup QR, any future one) points to a rickroll, `https://www.youtube.com/watch?v=dQw4w9WgXcQ`. Before capturing, generate the SVG with the root `qrcode` package, same options as `QrCode.vue` (`{ type: 'svg', errorCorrectionLevel: 'H', margin: 1 }`), and swap it in with `Runtime.evaluate`: `document.querySelectorAll('.qr > div').forEach((el) => { el.innerHTML = svg; })` (the logo overlay stays). Also set the lobby "Go to" host text (`.link.selectable` in `JoinPanel`) to `kuzix.fr`, the production domain, never `localhost`. Check the result decodes (e.g. `jsqr` + `pngjs` installed in a scratchpad folder, never in the repo), then convert with `magick <shot>.png -quality 82 <shot>.webp`.

## Cleanup

Do not `pkill -f` with a pattern that also matches your own shell command; it kills the shell. Kill by port instead:

```
kill $(lsof -ti :3000) $(lsof -ti :5199); podman stop kuzix-pg-test; rm -rf front/dist
```

## Production deploy

`.github/workflows/deploy.yml` (push to `main` or manual): `npm ci`, typecheck, tests, `npm run build` (with repo variables `FRONT_URL`, plus optional `UMAMI_URL` + `UMAMI_WEBSITE_ID` passed as `VITE_UMAMI_*`; `front/src/main.ts` injects the Umami `script.js` only when both are set), then rsync over SSH (secrets `REMOTE_HOST`, `REMOTE_PORT`, `REMOTE_USER`, `REMOTE_PATH`, `SSH_PRIVATE_KEY`) of `front/dist`, `server/` (never its `.env`), `package*.json`, `docker-compose.yml`, `scripts/` into `REMOTE_PATH` (not `deploy/`: copy `nginx.conf` and `kuzix.service` by hand when they change), then on the host `npm ci --omit=dev`, `docker compose --env-file server/.env up -d --wait db`, `systemctl --user restart kuzix`.

Host: nginx (`deploy/nginx.conf`) serves `front/dist` itself and proxies `/api` and `/ws` (upgrade) to Node :3000, run by the systemd user unit `deploy/kuzix.service` (needs `loginctl enable-linger`). PostgreSQL runs from `docker-compose.yml` (data in `./data`, bound to 127.0.0.1:`POSTGRES_PORT` (default 5432, start with `docker compose --env-file server/.env up -d db` so it is picked up), credentials `POSTGRES_*` from `server/.env`). `scripts/db-backup.sh` (cron; `BACKUP_DIR`, default `./backups`; `BACKUP_KEEP_DAYS`, default 14) writes `kuzix-<date>.sql.gz` via `pg_dump --clean --if-exists` inside the container; `scripts/db-restore.sh <file> [-y]` replays it in one transaction (stop the app first).
