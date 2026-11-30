---
name: avatar-art
description: How to draw new Kuzix avatar parts (base characters like animals, food, creatures, robots, and accessories like hats and glasses) as SVG files in front/src/shared/avatar-parts, in the app's colourful, playful style. Use when adding or changing an avatar base, hat, face accessory or avatar category.
---

# Avatar art (front/src/shared/avatar-parts)

## How avatars work

- Every part is a standalone SVG file: `front/src/shared/avatar-parts/<folder>/<id>.svg`. The folder is a base category (`animals`, `food`, `sea`, `plants`, `creatures`), `hats`, `faces` or `items`, and **the file name is the id**. Open any file directly to see it.
- `utils/Avatars.ts` loads them with `import.meta.glob(..., { query: '?raw', eager: true })`, strips the outer `<svg>` and composes base + face + hat. Options are listed alphabetically inside each folder.
- An avatar is one string stored as is in `users.avatar` / `players.avatar` and sent over the WebSocket: `"<base>.<hat>.<face>.<tag colour>.<name style>.<item>.<tag shape>"`. Empty slots are allowed and trailing ones are dropped by `formatAvatar`: `fox`, `fox.crown`, `fox..shades`, `fox...pink.glow`, `fox.....wand`. New segments always go at the end so older strings stay valid. The last two are the name tag look (`TAG_COLORS`, `NAME_STYLES` in `avatars.ts`, drawn by `NameTag.vue`); they ride in the avatar string on purpose so no column or protocol field is needed.
- The server only checks length (`cleanAvatar`: 1 to 64 characters). Keep ids short (bases ≤ 8 chars, hats/faces ≤ 7, colours/styles ≤ 7), lowercase, no dots.
- A new tag colour: add `{ id, bg, ink }` to `TAG_COLORS` (ink must reach 4.5:1 on bg) and `tag.color.<id>` in en/fr. A new name style or animation: add the id to `NAME_STYLES`, a `.style-<id>` rule in `NameTag.vue` and `tag.style.<id>` in en/fr. A new tag shape: add it to `TAG_SHAPES`, a `.design-<id>` rule and `tag.shape.<id>`. Animations must use `transform`/`filter`/`background-position` (not `rotate`, which the sticker shape owns) and stay subtle; the global `prefers-reduced-motion` rule stops them. A gradient with white text needs `shade: true`.
- `parseAvatar` ignores unknown hat/face ids and returns `null` for an unknown base; `AvatarIcon` then prints the raw string. That is how old emoji avatars still render. `LEGACY` in `avatars.ts` maps the old emojis that have an SVG equivalent.
- **Never rename or delete a file** without the user asking: its id is saved in the database and in game history. Add new ones instead. Moving a base between category folders is safe (the id is only the file name, ids must stay unique across folders), as done for `cactus` (food → plants).
- `AvatarIcon` injects the markup with `v-html`. It is safe only because the markup comes from these files, never from the stored string. Keep it that way.

## File format

```svg
<!-- Copyright (c) 2026 TheseOtherGames. All rights reserved. -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" data-eye-y="40" data-top="23">
	<g fill="#2a2238" stroke="#2a2238" stroke-width="6" stroke-linejoin="round">
		<circle cx="50" cy="57" r="30"/>
	</g>
	<g fill="#1fc96f">
		<circle cx="50" cy="57" r="30"/>
	</g>
	…
</svg>
```

- Root: exactly `xmlns` + `viewBox="0 0 100 100"`, plus for bases the optional anchors below. Tabs for indentation.
- Line 1 is always the copyright comment `<!-- Copyright (c) 2026 TheseOtherGames. All rights reserved. -->`. Nothing else outside the root, no `<?xml?>`, no comments with `<svg` in them (the loader takes the first `<svg …>` tag and the last `</svg>`).

## Canvas and anchors

Drawn on a round `--surface-2` background, so keep the main shape inside a circle of radius ~45 around (50, 52). Hats may poke out of the top a little (`overflow: visible`).

| Anchor | Default | Used by |
|---|---|---|
| Eye line (`data-eye-y`) | eyes at (39, 54) and (61, 54) | face accessories are drawn for this |
| Head top (`data-top`) | y = 27 | hats are drawn with their brim at y ≈ 30 |
| Mouth (`data-mouth-y`) | eye line + 10 (64) | face accessories marked `data-anchor="mouth"` (mustache, bubblegum, clown nose) are drawn for a mouth at y = 64 |

A base whose face is elsewhere sets `data-eye-y`, `data-top` and/or `data-mouth-y` (set it whenever the mouth is not ~10 below the eyes, e.g. a snout or a big jaw: pig 75, koala 74, dragon 74, burger 46); eye faces are shifted by `eyeY - 54`, mouth faces by `mouthY - 64` and hats by `top - 27` (vertical only, so keep the eyes ~22 apart and centred on x = 50). Examples: `animals/frog.svg` (`data-eye-y="40"`, eyes in the bumps), `food/mushroom.svg` (`data-eye-y="68"`, face on the stem, `data-top="20"`).

Draw order is base, face, hat, item.

**Items** (`items/`, the held tool/toy) have no anchor: they are drawn as is in the lower-right corner, inside x 62–98, y 40–98, usually tilted with a `rotate(…)` group, so they read as held beside the character. Keep them chunky (≥ 4px wide shapes) since there is no hand.

## Style rules

- **Ink outline** `#2a2238` on everything. For silhouettes, write the shapes twice: once inside `<g fill="#2a2238" stroke="#2a2238" stroke-width="6" stroke-linejoin="round">` and again inside `<g fill="<colour>">`. Overlapping shapes (ears + head, arms + body) then merge into one clean outline. The shapes themselves carry no `fill`.
- Lines (mouths, whiskers): `fill="none" stroke="#2a2238" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"`.
- Shared face kit, copy from an existing file so the family stays consistent:
	- eyes: ink dots `r="4.5"` + a white sparkle `r="1.6"` offset (+1.6, −1.6)
	- smile: `M44 64q6 6 12 0`
	- blush: `<ellipse rx="5" ry="3" fill="#ff6b9a" opacity=".55"/>` under each eye
	- shine: a white arc, `stroke-width="3"`, `opacity=".6"`
- **Colours**: saturated and flat, from the app palette: pink-red `#ff3d71`, blue `#3d8bff`, yellow `#ffb800`/`#ffd23f`, green `#1fc96f`, purple `#9b5cff`, orange `#ff7a2f`, plus soft tints for inner parts (`#ffc2dc`, `#ffd9c2`, `#9ff0e6`…). The art must look the same in both themes, so no CSS variables.
- No gradients, filters, `id`s, `<defs>`, `<style>` or text: the same SVG appears many times on one page and ids would collide. Fake depth with a lighter/darker flat shape and a shine.
- A new face accessory: decide its anchor. Glasses/masks/visors follow the eyes (default); anything around the mouth or chin gets `data-anchor="mouth"`. Keep mouth parts narrow (≤ 36 wide) so they fit slim faces (mushroom stem, cupcake). Always check a new face on **every** base, not a sample: `node facesheet.mjs <face>` style sheet with one cell per base.
- Make it cute: big round head, small features low on the face, blush, at most one or two details (spots, sprinkles, a tooth). Tiny sizes (chips at ~1.3rem) must still read, so avoid details under 2px.

## Adding a part

1. Create the file in the right folder. That is all the loader needs.
2. Add its name as `av.<id>` in `locales/en.ts` **and** `fr.ts` (shown under the option in `ProfileForm` and used as the step value). Keep names short (~12 characters) or they get truncated in the grid.
3. A new hat, face or item: add its id to a section in `PART_SECTIONS` (`views/components/profile/ProfileForm.vue`); unlisted parts fall into the last section of their step. A new section needs an icon, a colour and a `pf.sec.<id>` key in both locales.
3b. A new base category: create the folder, add it to `AvatarCategory` and `AVATAR_CATEGORIES` in `avatars.ts`, to `CATEGORY_ICONS` in `views/components/profile/ProfileForm.vue` (a system icon name, see the `system-icons` skill), and add an `av.<category>` key.
4. Check it on a contact sheet (every base with a hat and a face) rendered with the `run-app` Chrome:

```js
// <scratchpad>/sheet.mjs — node sheet.mjs > sheet.svg
import { readFileSync, readdirSync } from 'node:fs';
const dir = '<repo>/front/src/shared/avatar-parts';
const load = (folder) => readdirSync(`${dir}/${folder}`).map((file) => {
	const src = readFileSync(`${dir}/${folder}/${file}`, 'utf8');
	const root = src.match(/<svg[^>]*>/)[0];
	const num = (name, def) => Number(root.match(new RegExp(`${name}="([\\d.]+)"`))?.[1] ?? def);
	const eyeY = num('data-eye-y', 54);
	return { svg: src.slice(src.indexOf(root) + root.length, src.lastIndexOf('</svg>')), eyeY, top: num('data-top', 27), mouthY: num('data-mouth-y', eyeY + 10), mouth: root.includes('data-anchor="mouth"') };
});
const bases = ['animals', 'food', 'sea', 'plants', 'creatures'].flatMap(load), hats = load('hats'), faces = load('faces');
const cells = bases.flatMap((b, i) => [b.svg, b.svg
	+ ((f) => `<g transform="translate(0 ${f.mouth ? b.mouthY - 64 : b.eyeY - 54})">${f.svg}</g>`)(faces[i % faces.length])
	+ `<g transform="translate(0 ${b.top - 27})">${hats[i % hats.length].svg}</g>`]);
console.log(`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="${Math.ceil(cells.length / 6) * 120}" style="background:#10151f">`
	+ cells.map((c, i) => `<g transform="translate(${(i % 6) * 120 + 10} ${Math.floor(i / 6) * 120 + 10})"><circle cx="50" cy="50" r="50" fill="#1b2232"/>${c}</g>`).join('') + '</svg>');
```

```
chrome --headless --no-sandbox --hide-scrollbars --window-size=730,1300 --screenshot=<scratchpad>/sheet.png file://<scratchpad>/sheet.svg
```

Then look at the PNG with Read. Also check one small size (a `PlayerChip` in the host lobby) and a light-theme page.
5. `npm run typecheck`.
