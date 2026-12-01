---
name: changelog
description: How to version Kuzix and update CHANGELOG.md. Use after finishing ANY feature, fix or visible change in front/ or server/, before committing.
---

# Changelog & versioning

Version: `major.minor.fix` (e.g. `0.3.1`, `10.2.3`). Two files at the repo root: `CHANGELOG.md` (English, source of truth for the version: its first `##` heading) and `CHANGELOG.fr.md` (French translation, same versions and dates). The front reads both at build time (`front/src/utils/Changelog.ts` → `CURRENT_VERSION`, and `RELEASES`, a computed that follows the UI `locale`).

## After every feature

1. Bump the **fix** number by one (`0.3.1` → `0.3.2`). Never bump minor or major yourself: the user says when.
	- Minor bump → fix resets to 0 (`0.3.7` → `0.4.0`). Major bump → minor and fix reset (`0.9.2` → `1.0.0`).
2. Add a new section **at the top** (newest first) of **both** files, dated today (French line = translation of the English one):

	```md
	## 0.3.2 - 2026-11-13
	- [feat] Short sentence about the change
	- [fix] Another one
	```

	- Every line starts with a type code: `feat` (new thing), `fix` (bug fixed), `security`, `perf`, `style` (look / layout / icons), `refactor` (invisible rework). Same code in both files: the front translates it into a coloured badge (`changelog.type.<code>` i18n keys). Unknown or missing code shows as `feat`.
	- Inside a version, group lines by type in this order: feat, fix, security, perf, style, refactor.
	- Optional GitHub issue and/or GitHub accounts to credit, in one parenthesis at the very end: `- [fix] Short sentence (#42)`, `(#42, @alice)`, `(@alice @bob)`. The front shows a `#42` pill linking to `ISSUE_URL` and a heart `@alice` pill per account linking to `USER_URL` (`front/src/utils/Changelog.ts`). Same refs in both files.

	- One `- ` line per change, really short (under ~10 words), user-facing wording, no emojis, no file names.
	- Several changes in the same session can share one version.
3. Keep the format exact: `## <version> - <YYYY-MM-DD>` then `- [<type>] ` lines. Anything else is ignored by the parser.
4. Check the landing page (`HomeView`, `home.*` keys in both locales, see the `front-feature` skill "Home page"): if the change adds, removes or alters something it describes (a feature tile, a step, a plan line, a FAQ answer, a limit like "unlimited players" or "6-digit code"; a change to `server/src/features/user/plans.ts` or to the quiz rules (answers, time per question) means updating `LIMITS` in `home/HomePricing.vue`, which copies them), update the text in EN and FR. If it visibly changes the host board, player phone, waiting room, results screen or the remote screens, or any value they show (bar buttons, join code chip, plan seat count, scoring points, stat cards: the list is in `run-app` "What each shot shows"), retake that screenshot (`front/public/screenshots/`, `run-app` skill "Landing page screenshots", rickroll QR codes included; the in-game shots share one game, so retake them together). A big new feature gets its own tile in `FEATURES` + `home.feature.<id>.*` keys.
5. Check SEO (`front-feature` skill "SEO"): a public route or home section added, removed or renamed, or the pitch changed → update `meta.seo`, `PUBLIC_ROUTES`, llms.txt and the JSON-LD as needed.
6. Update the skills (`kuzix-conventions` skill "Keep the skills up to date"): every skill the change made wrong or incomplete, including this checklist.

## UI

The footer shows a `v<version>` pill (sparkles icon) that opens `ChangelogModal` (one tinted card per release, changes grouped into one section per type (the parser also sorts them), `#issue` and `@user` sticker pills, "Latest" badge on the top one). A pulsing dot shows until the visitor opens the changelog for the current version (`localStorage` key `kuzix-seen-version`), so a new version re-lights it automatically.
