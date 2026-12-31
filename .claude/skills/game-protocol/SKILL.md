---
name: game-protocol
description: How the Kuzix real-time game works (WebSocket messages, Game state machine, host/player snapshots, reconnection). Use when changing live gameplay, HostView, PlayView or anything in server/src/features/game.
---

# Real-time game

## Files

| File | Role |
|---|---|
| `server/src/features/game/game.server.ts` | WebSocket server at `/ws` (`MAX_PAYLOAD` 64 KB: room for a long reorder answer), message dispatch, `loadGame` |
| `server/src/features/game/game.ts` | `Game` class: state machine, scoring, snapshots, saving to the database. It is the **phones** mode and the base of every other mode (see "Game modes") |
| `server/src/features/game/aloud.game.ts` | `AloudGame extends Game`: the out loud mode (+ `aloud.game.test.ts`) |
| `server/src/features/game/game.registry.ts` | In-memory `games` map keyed by **quiz id** (codes change), `abortGame(quizId)`, `findPlayerByToken` |
| `server/src/features/game/game.types.ts`, `front/src/interfaces/Game/GameInterface.ts` | Message and snapshot types. Keep the two copies identical. |
| `front/src/utils/GameSocket.ts` | Client that reconnects and re-sends its greeting on every connect. It also closes on `pagehide` and reconnects on `pageshow` (persisted): otherwise the back/forward cache keeps a left page's socket open and the server never sees the host/player leave. |
| `front/src/views/pages/HostView.vue`, `PlayView.vue` | Creator screen and player screen |

## Game modes

`runs.mode` (`GameMode` in `quiz.types.ts` / `QuizInterface.ts`: `'phones' | 'aloud'`, CHECK in `schema.sql`) is chosen when opening (`POST /quizzes/:uid/open { mode }`, default `phones`; dashboard `OpenModeModal`). A run's `mode` is a `RunMode` = `GameMode | 'form'`: a form (`quizzes.kind = 'form'`) always opens a `form` run, which never becomes a game (`loadGame` returns null for it, so hosting a form is refused) and a quiz can't open one. `loadGame` builds the class from `GAME_MODES` in `game.server.ts` (`getOpenRun` gives `{ id, mode }`). Every mode shares the phases, countdown, pause, cancel-question, settings, host devices (display + remotes), persistence and results.

A mode subclass overrides the protected hooks of `Game`: `questionsCount` (questions played, in quiz order), `turnPlayer()` (who must answer; null = everyone), `points(elapsedMs)`, `everyoneAnswered()` (closes the question early; counts connected players only, and never true while they are all disconnected, so a network blip keeps the clock running), `closeQuestion()`; `saveAnswer(player, answerId | null, points)` writes one `player_answers` row. Its own host messages get a `case` in `handle()` guarded by `session.game instanceof <Mode>Game`. `HostState.mode` tells the front which UI to show.

To add a mode: extend `GameMode` (both copies + the CHECK), a `Game` subclass, its `GAME_MODES` entry, its messages, an `OpenModeModal` option + `mode.<id>`/`mode.<id>Text` keys, and decide how results count it (see below).

**Out loud (`aloud`)**: no phones, no join code (`openRun` assigns none, `POST /code` answers 409). The host adds players in the lobby (`add-player`, `AddPlayerForm` in `HostLobby`, random avatar, guest rows; max one player per question and the plan's `maxPlayers`), kick only in the lobby (turn order is fixed at the start, the 👥 popup is hidden). Turn `i` goes to the `i % n`-th player (join order); only full rounds are played (`questionsCount = floor(questions / players) × players`). `HostState.turnPlayerId` names that player (countdown, question, reveal): `CountdownScreen` "Your turn", `QuestionBoard` centre chip + "Answer out loud!" then Right/Wrong/No answer at reveal (only the given answer's tile stays, `AnswerGrid only`, whatever `revealMode` or `hideAnswers`; coloured right/wrong only when `revealMode === 'question'`; all tiles when nothing was said, none if hidden). The host taps the answer the player said on the display (answer tiles are live) or the remote (`RemoteControl` buttons) → `judge { index }`; "No answer" or the timer → `judge { index: null }` / timeout. ⚙ settings has a "Hide the answers on screen" switch (`settings.hideAnswers`, live like `revealMode`, `HostState.hideAnswers`, ignored outside aloud): during the question the display shows no answer tiles (at reveal only the given one, see below) and the question box sits lower (`.no-answers`) and the host judges from a remote, which always shows the texts; with no remote connected the display shows a warning in their place with a button opening `RemoteModal` (QuestionBoard `remote` event). Flat points `difficulty × 200` (no speed bonus). A turn without an answer is saved as a row with `answer_id` NULL, so results know the question was asked to that player.

## Socket security

- **Identity**: `host` and `join` resolve their JWT with `readActiveToken` (`auth.middleware.ts`: same checks as `requireAuth`: deleted, banned, revoked), never `verifyToken` alone. `join` treats a dead token as a guest. A password change calls `dropHosts(userId)`: the owner's host sockets close and must come back with a valid token.
- **One greeting per socket**: `host`, `join` and `rejoin` are all refused (409 `Already in a game`) once the socket has a session.
- `attachGameServer`: `ws.on('error')` must stay (without it one oversized frame crashes the whole process); `verifyClient` refuses a foreign `Origin` (`isAllowedOrigin`: hostname = the request's Host or `FRONT_URL`, no Origin = allowed, not a browser); every 30 s a heartbeat pings, and terminates sockets that missed the last pong or have no session yet; more than 300 messages between two heartbeats terminates the socket. A socket that closed while its `join` was in flight is detached afterwards.
- **Nothing before the reveal**: during `question`, `Game.shownScore` leaves the running question's points out of every score, rank and `ahead`, host side included. Use it, never `player.score`, in a snapshot. The REST side matches: player history, report and stats only cover finished runs.
- `Game.abort()` sets `phase = 'end'`, detaches and closes every socket, so nobody can keep driving a dead game (its `stop` would end the quiz's next run).
- Tests: `game.server.test.ts`.

## Messages

Client to server (`ClientMessage`):

| Message | Who | Effect |
|---|---|---|
| `host { quizUid, token }` | creator | Attach as host (`quizUid` = `quizzes.uid`, resolved by `findQuizIdByUid`; the registry stays keyed by the integer id). Requires owner JWT and an open run. Several devices of the owner can attach (see "Host devices"): the first becomes the **display**, later ones **remotes**. |
| `display` | host only | This device takes the display role; the previous display becomes a remote (`Game.showHere`). |
| `join { code, nickname, avatar, token? }` (avatar = `base.hat.face.colour.style.item.shape` string incl. the name tag look, see `avatar-art` skill) | player | Creates a `players` row. An optional JWT links it to the account. Rejected (403) when the JWT is the quiz owner's, and (409 `This game is full`) past the owner's plan `maxPlayers`. Deleted quizzes are not found. One `join` per socket (409 `Already in a game` once it has a session; messages of a socket are handled one at a time, so a burst can't slip past). Wrong codes are capped at 60/min per client IP, checked before and after the lookup so parallel sockets can't slip past (`codeGuesses` limiter in `game.server.ts`, shared with `GET /api/games/:code`; right codes never count, so a classroom behind one IP joins freely; the WS IP is the last `X-Forwarded-For` entry when the socket comes from loopback, and when nginx sends none the limit is skipped). Lookup = `findGameByCode(code, ip)`, also behind public `GET /api/games/:code` (204/404): `HomeView` calls it before navigating and toasts `play.unknownCode` on 404 (other failures navigate anyway); `PlayView` (no stored token, direct link) does the same check and redirects home with the toast. |
| `rejoin { playerToken }` | player | Reattach after a reload or network loss. |
| `next` | host only | lobby → question → reveal → … → end |
| `pause { paused }` | host only | Pause/resume. Mid-question it freezes the clock (`pausedRemainingMs`) and on resume shifts `questionStartedAt`, so answer times and points only count active time. |
| `settings { revealMode, countdown, hideAnswers, rankingEvery }` | host only | All fields always sent (the UI merges with the current state). Live override of `Game.revealMode`, `Game.countdownSeconds` and `Game.rankingEvery` for this game only (the quiz row stays frozen). Every snapshot/visibility rule reads `game.revealMode`, never `quiz.revealMode`. |
| `stop` | host only | `Game.stop()`: clears the timer, saves ranks + closes the run (`saveResults`, shared with `finish`), sends `closed` to everyone, drops the game from the registry. Use this rather than REST `/close` from the game board, so ranks are saved. |
| `cancel-question` | host only | Reveal phase only, once per question. Zeroes that question's points in memory (`player.score`, answer `points`) and in the DB (one CTE: `player_answers.points = 0`, `players.score -= old points`); answers are kept so stats still show who was right. Both snapshots expose `question.cancelled`; the host card shows a badge, players get a "question cancelled" screen. |
| `profile { nickname, avatar }` | player | Lobby only (409 after the start). Validated with `cleanUsername`/`cleanAvatar`, updates memory + `players` row, broadcasts. The join form asks only for a nickname (the avatar is the saved one; guests start with `randomBase()`: a random character, no accessories, classic name tag). The waiting room (`lobby` phase) *is* the look builder: "You're in" header + a card with `ProfileForm` on a `draft` and a `SaveBar`. `lookDirty` compares `draft` with `state.me`; incoming snapshots overwrite `draft` only when it is clean (or right after a save), Save sends `profile`, a refused save resets the saving state. While the host is away the fixed banner would cover the header, so the lobby gets `.under-banner` padding. Guests also update `guestProfile`. |
| `kick { playerId }` | host only | Not in `end`. Removes the player from `game.players`, sends them `kicked`, closes their socket, deletes their `player_answers` + `players` row (one CTE, via `persist`), then may close the question if everyone left has answered. `answer`/`profile` from a stale session are ignored (`players.has(id)` guard). No ban: they can rejoin with the code. UI: ✕ on lobby chips (`PlayerChip removable`) and the 👥 Players popup in the `GameBar` (not shown in the lobby), both behind a confirmation popup. |
| `answer { index }` | player | One answer per question. Ignored outside the `question` phase. `index` = a `Guess`: answer index (choice), guessed value (slider) `{ x, y }` (pin, 0–1 fractions of the picture) or `string[]` (reorder: the item texts in the order chosen; each text takes the first unused item with that text, so the judge never depends on a shuffle), judged by `QUESTION_KINDS[type].judge` (invalid = ignored). |
| `add-player { nickname, avatar }` | host, aloud only | Lobby only. Adds a guest player (409 past the question count or `maxPlayers`). |
| `judge { index \| null }` | host, aloud only | Question phase only: the turn player's spoken answer (null = no answer, closes the question). |

Server to client (`ServerMessage`): `host-state`, `player-state`, `closed` (the creator closed the quiz), `kicked` (the host removed this player: the client drops its token, stops reconnecting, goes home), `error { message }`.

## State model

Phases: `lobby → [countdown] → question → reveal → ([countdown] → question → reveal)* → end`.

`countdown` runs before each question when `game.countdownSeconds > 0` (quiz setting `quizzes.countdown`, 0–10, default 3; live-editable). `next()` increments the index and sets `countdownEndsAt`; the timer then calls `startQuestion()`. Snapshots carry `countdown: { index, remainingMs } | null` (both sides) and `countdownSeconds` (host). The host snapshot also carries `maxPlayers` (owner's plan seat count, set on `Game` when the host attaches and on every join; `null` until then), shown on the lobby. Pause freezes it like the question clock (`pausedRemainingMs`, timer restarted on resume). `next`/`answer` are ignored during it. Clients show `CountdownNumber` (counts locally from `remainingMs`, stops when `running` is false).

Host board (`HostView`) is built for a projector: `height: 100dvh`, no page scroll, viewport-scaled type; lobby = one card with three sections separated by dashed lines (join: link + share | code chip · players · start); question = question card / stage (`timer | centre | side`, symmetric side columns) / 2-column answer tiles. Centre shows answered progress during a question and `AnswerChart` at reveal; side shows top-5 + Next at reveal (no top-5 on the last question: the end podium follows). The side column is stretched to the stage row (never centred on its content, or a tall top 5 grows over the question card); its `Leaderboard` shrinks first, with rows sized from `vh`, and `flex-wrap` pushes rows that don't fit into a clipped second column so none is cut in half.

**Full-screen ranking** (`rankingEvery` > 0; quiz setting `quizzes.ranking_every`, 0-50, default 2, `MAX_RANKING_EVERY` in `quiz.service.ts`, edited in `GameSettingsFields` (quiz edit card and the host's live settings, hidden when `revealMode` is `end`), copied to `Game.rankingEvery` and live-editable like `countdown`): on the reveal of question `i` with `(i + 1) % rankingEvery === 0` (not the last question, only while `revealMode === 'question'`), the first `next` sets `Game.showingRanking` instead of advancing (phase stays `reveal`, players and remotes see nothing new); the next `next` moves on and clears it. `HostState.ranking` = `{ playerId, previousScore, previousRank }[]` (scores minus the points of the last question, ranks via `computeRanks`: the ranking before that question, never before the last N questions, which on the first ranking is everyone tied at 0 and nothing moves) while it is up, null otherwise or when scores are hidden (switching to `end` mid-ranking hides it). `HostView` renders `RankingScreen` (`components/host`) when it is non-null: top 10 rows start at their previous rank and score, then after 2 s (time to read it) the order switches (`Leaderboard` is a `TransitionGroup`, `.row-move` slides them for 1 s, climbers (`li:has(.move.up)`) on top; `.settled` drops the rows' slide-in animation, which a DOM move would otherwise replay from transparent) while scores count up over 1.5 s (rAF, ease-out; instant when the `motion` decor switch is off or reduced motion is on), and `Leaderboard`'s optional `moves` prop shows ▲ (up, success colour) / ▼ (down, danger) / = next to each score. `GameBar` holds the join code chip (link icon + code, between lobby and end, phones mode only since aloud has no code, so players who lost their seat can join again; a click opens the lobby's `JoinPanel` (link, code, QR, share, new code, shared with `HostLobby`) in a modal that pauses like the other popups), ⚙ settings and 👥 players (popups). While settings, players, join, remote or the kick confirmation is open, a running game is paused (a `watch` on `pausingPopupOpen`); it resumes when the last one closes, only if a popup caused the pause, never in the lobby. The bar also has, ⏸/▶ pause and ⏹ stop (confirmation modal). At reveal the side panel also has "Cancel question" (confirmation modal). On `closed` the host goes to the home page `/` (players too). End screen = podium of the first 3 sorted players (columns 2nd/1st/3rd; steps rise 3rd → 2nd → 1st via CSS `--delay`, the player pops in after their step, 1st bounces), then `Leaderboard` of players 4+ fades in at ~4.8s. Pure CSS, replays on every mount (reload shows it again). Under 860px it stacks and scrolls. Verify at 1920×1080 and 1366×768 (`scrollHeight === innerHeight`).

`paused` is a flag alongside the phase (both snapshots carry it). Pausing is refused in `lobby` (nothing to pause before the start) and `end`; the host's ⏸ button is hidden in the lobby, and opening ⚙ settings there doesn't pause. While paused: `answer` and `next` are ignored and the question can't auto-close. Both screens replace their whole content with a pause screen; the host gets a Resume button and a ⏸/▶ toggle in the `GameBar`. The host lobby shows the full join link and a Share button (`navigator.share`, clipboard fallback).

- A question closes when its timer fires or when every *connected* player has answered.
- `finish()` saves the ranks and ends the run, which closes the quiz. A finished game stays in the registry for 30 minutes so clients can still see the results.

The server sends **full snapshots**, never diffs. Any state change calls `broadcast()`, which sends `hostState()` to the host and `playerState(p)` to each player.

What each side can see:

- The host gets everything. The host screen decides what to show based on `revealMode`.
- Players never get question or answer texts; they read them on the creator's screen.
- When `revealMode === 'end'`, players get `score`/`rank` = `null` and `result` = `null` until the `end` phase. Enforce this on the server, not only in the UI.
- Timers are sent as `remainingMs`, never as timestamps, so client clock drift doesn't matter.
- `PlayerState.ahead` = the closest player with a strictly higher score (`{ nickname, avatar, gap }`), only when scores are visible (same rule as `me.score`); null when leading or hidden. PlayView shows it under the rank at each reveal and at the end ("Just ahead of you: <NameTag> · N points ahead", or "You are in the lead!" at rank 1).

## Host devices (display + remotes)

`Game.display` (one socket, shows the board) + `Game.remotes` (a set): every one of them is a host, checked with `game.isHost(ws)` (all host-only messages accept any of them). `attachHost` makes the socket the display if none is connected, otherwise a remote; no socket is ever kicked out. A dropped display leaves `display = null` (no auto-promotion): remotes see "No screen is showing the game" and can tap "Show here" (`display` message). `game.hostConnected` (display or any remote) feeds `PlayerState.hostConnected` and the admin games list; `closed` goes to every host socket. `HostState` is built per socket: `isDisplay`, `displayConnected`, `remotesCount`.

Front: `HostView` renders `RemoteControl` (`components/host`, phone-sized: display status + "Show here", lobby code + Start, countdown, question text with answers/timer/answered count, reveal with counts + Next/Cancel question, pause/resume, top 5 at the end) when `!state.isDisplay`. The remote's `GameBar` keeps only back, title, theme and language (a phone bar has no room for more); the game controls sit in a bottom dock in `RemoteControl` (labelled buttons: join code (opens the join modal), pause/resume, players, settings, stop; same conditions as the bar, hidden at the end; events handled by `HostView`). The display keeps them in its `GameBar`, plus a phone-icon button opening `RemoteModal` (QR of the current `/host/<uid>` URL + connected remotes count); it pauses like the other popups. To use a phone: scan, log in with the same account (or Dashboard → Host).

## Player screen notes

"Host disconnected" is a floating card (`.banner`, fixed under the bar so content doesn't jump) with a pinging 📡 icon, title and message; it slides in/out.

## Client error handling (PlayView)

`greetingPending` is true from sending `join`/`rejoin` until the first snapshot. An `error` while it is false is a refused action (late profile change…): toast it and **keep the seat and token**. An error while it is true means no seat: if it was a `rejoin` and we already had a state (server restarted, in-memory game lost), drop the token and silently `join` again with the last nickname/avatar; otherwise reset to the join form. Before this, a restart left players detached on a stale waiting room (they never saw the host's pause). The lost seat stays as an orphan 0-point `players` row of that run.

To test it: join from the browser, kill and restart the test server (`tsx` like `watch` does), reconnect a host, pause, and check the player screen and `host-state.players`. In DevTools `Runtime.evaluate`, wrap snippets in an IIFE: a second top-level `const` in the same page throws and silently skips the snippet.

## Question types in snapshots

Both `question` snapshots carry `type`; the type-specific parts come from the kind (`view`, `reveal` in `quiz/question.kinds.ts`). Choice: `answers` (host) / `answersCount` (player), reveal `correct` + `counts`. Slider: `answers: []`, `answersCount: 0`, `slider: { min, max, step }` on both sides; reveal `correct: []`, `counts: []`, `slider: { correctMin, correctMax, guesses }`. Pin: `answers: []`, the player snapshot gets `question.image` (only type with `phoneImage: true` on its kind; null otherwise); reveal `correct: []`, `counts: []`, `pin: { area, pins }`. Reorder: `answers: []`, `items` (the texts, shuffled) on both sides, so players can read them; the shuffle is `shuffledPositions(question, seed)`, seeded by question id + viewer (`view(question, player.id)` in `playerState`, 0 for the host), so each player gets their own stable order (neighbours can't copy) and never the right one; reveal `correct: []`, `counts: []`, `reorder: { items (right order), orders }` (each order = positions in `items`, right when the texts match). `judge` takes `unknown` and each kind validates the shape; the stored `index` is the judged pin or order (`judged.pin ?? judged.order`, extra fields the client sent are dropped). `reveal` gets every stored index as one entry (never `flatMap` them: a reorder index is an array). `GamePlayer.answers` entries keep `{ index, points, correct }` (`correct` feeds `PlayerState.result`); `myAnswer` is the index, the guess, the pin or the order (front only tests it for null). Aloud `judge { index }` takes the same values. Front: the screens render the type's components from `utils/QuestionKinds.ts` (see `front-feature` "Question types"); `PlayView.answer(value)` sends it as `index`.

## Persistence

- `Game.setCode(code)` updates the live game's code and broadcasts (called by the regenerate endpoint). `saveResults` calls `closeRun` and sets the game's code to `null`. Players already in keep playing (they rejoin by token); joining with the old code fails with "No open quiz with this code".

- All game DB writes after the player insert go through `Game.persist()`, a per-game promise chain, so they run in order (a cancel can never overtake the answer it cancels). `saveResults()` awaits that chain before writing ranks.

- Answers are written as they come in: `player_answers` plus the player's `score`, in one statement.
- Ranks are written at `finish`.
- Live game state lives only in memory. A server restart sends the game back to its lobby, but the run stays open in the database.

## When adding a feature

1. Add the message to `ClientMessage`/`ServerMessage` in **both** `game.ts` files.
2. Handle it in `handle()`. Check the caller's role: `session.player` for players, `session.game.host === ws` for the host.
3. Change state in `Game`, then call `broadcast()` (or `sendHost`/`sendPlayer` for one-off updates).
4. If you add a snapshot field, decide what players are allowed to see.
5. Verify with a two-player script (see the `run-app` skill).
