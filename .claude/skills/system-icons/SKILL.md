---
name: system-icons
description: How to draw Kuzix system/UI icons (buttons, tabs, toasts, banners, medals, settings…) as SVG files in front/src/shared/icons, in the same sticker style as the avatars. Use when adding or changing a UI icon or replacing an emoji in the interface.
---

# System icons (front/src/shared/icons)

UI icons are SVG files, not emojis, so they look the same on every OS and match the avatar art.

## Using an icon

```vue
<script setup lang="ts">
import AppIcon from '@/views/components/utils/image/AppIcon.vue';
</script>

<BaseButton><AppIcon name="trash" /> {{ t('q.delete') }}</BaseButton>
<span class="big-avatar"><AppIcon :name="won ? 'trophy' : 'star'" /></span>
```

- `views/components/utils/image/AppIcon.vue` loads every file in `shared/icons` (`import.meta.glob`, `?raw`), strips the outer `<svg>` and renders it with `v-html`, so a new file is picked up with no registration. Safe only because the markup comes from these files; never pass user data as `name`.
- Sized `1.2em` and `aria-hidden`: it is decoration next to text, so the label (or the button's `aria-label`) must carry the meaning. Change the size with `font-size` on the wrapper.
- An unknown name renders nothing and logs a warning in dev. `name` is a plain string, so check new names exist: every `name="…"` / `'…'` must have a file in `shared/icons`.
- Tables of icons (`THEME_ICONS`, `MEDALS`, `CATEGORY_ICONS`, tab/step lists, `LOCALES[].flag`) hold icon **names**, rendered with `<AppIcon :name="…" />`.
- In CSS (pseudo-elements), use the file as a background: `background: url('../icons/sparkles.svg') center / contain no-repeat` with a set `width`/`height` (see `NameTag.vue`).
- **No emojis in the UI or in i18n strings**: put the icon in the template before `{{ t(...) }}`, so both languages share it. A native `<select>`/`<option>` cannot hold SVG; show the text only there.
- Answer shapes are icons too: `ANSWER_ICONS` in `answers.ts` (`shape-triangle`, `shape-diamond`, `shape-circle`, `shape-square`, `shape-star`, `shape-hexagon`, in `ANSWER_COLORS` order). They are drawn as die-cut stickers (ink outline, white border, colour) so they read on their own colour tile; keep that look for any new shape. The drifting background shapes in `global.css` are a separate blurred SVG.
- Plain typographic glyphs stay text: difficulty stars, `✕` close buttons, `→` arrows, CSS `✓` ticks.
- Inside buttons, icons are enlarged by the button, not by `AppIcon`: `BaseButton` (`:slotted(.app-icon)` 1.45em with a negative block margin so the height stays), `PillButton` (1.3em), the `.round` top-bar buttons in `AppHeader`/`GameBar` (1.35em) and the dashboard `.tool` buttons (1.15rem). A new button component with icons gets a similar rule; check that rows of buttons still fit.

## Where

- One file per icon: `front/src/shared/icons/<id>.svg`. **The file name is the id**: short, lowercase, kebab-case, named after what it shows, not where it is used (`trash`, not `delete-quiz`), so one icon serves every place with that meaning.
- Reuse an existing icon before drawing a new one: `ls front/src/shared/icons`.
- The avatar bodies used as category icons (`fox`, `donut`, `puffer`, `cactus`, `monster`) are copies of the avatar files. Other icons are drawn at icon size: a hat or item scaled up from `avatar-parts` gets an outline that is too thick.
- Avatar parts stay in `shared/avatar-parts` (see the `avatar-art` skill). Don't mix the two folders.

## File format

```svg
<!-- Copyright (c) 2026 TheseOtherGames. All rights reserved. -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
	<g fill="#2a2238" stroke="#2a2238" stroke-width="6" stroke-linejoin="round">
		<circle cx="50" cy="50" r="30"/>
	</g>
	<g fill="#3d8bff">
		<circle cx="50" cy="50" r="30"/>
	</g>
	…
</svg>
```

- Line 1 is always the copyright comment `<!-- Copyright (c) 2026 TheseOtherGames. All rights reserved. -->`, the same as every avatar part. Nothing else outside the root: no `<?xml?>`, no other comments.
- Root: exactly `xmlns` + `viewBox="0 0 100 100"`. Tabs for indentation.
- Keep the drawing inside 8–92 on both axes (the outline adds 3px), centred, with the visual weight around (50, 50).

## Style (same as the avatars)

- **Ink outline** `#2a2238` on everything. Write each silhouette twice: once in `<g fill="#2a2238" stroke="#2a2238" stroke-width="6" stroke-linejoin="round">`, then again in `<g fill="<colour>">`. Overlapping shapes then merge into one clean outline.
- Open strokes (handles, arcs, arrows): draw the path with the ink colour at `stroke-width` = colour width + 6, then again in colour on top (see `trophy.svg`, `refresh.svg`).
- Inner details (lines, small rings): `stroke="#2a2238"` with `stroke-width` 3–5 and `stroke-linecap="round"`.
- **Shine**: one white arc or stroke, `stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"`, upper left.
- **Colours**: flat and saturated, from the app palette only: pink-red `#ff3d71`, blue `#3d8bff`, yellow `#ffb800`/`#ffd23f`, green `#1fc96f`, purple `#9b5cff`, orange `#ff7a2f`, plus soft tints (`#ff7a9c`, `#ffc2dc`, `#9ff0e6`…) and white. One main colour, one or two accents. Pick by meaning: danger/delete = pink-red, success = green, info/settings = blue, reward/rank = yellow/orange. Check the buttons the icon sits on: an icon the same colour as its button disappears (`play` is yellow because it sits on green "Host" buttons).
- The icon must read on both themes (dark `#252e40`, light `#f7eedf`) and on coloured buttons, so no CSS variables and no `currentColor`: the ink outline gives the contrast.
- No gradients, filters, `id`s, `<defs>`, `<style>`, `<text>` or `<use>`: the same icon appears many times on one page and ids would collide.
- Must read at **24px**: chunky shapes, at most 2–3 details, nothing under ~4 units wide. Prefer one bold silhouette over a scene.

## Checking an icon

Render it big and small on both theme backgrounds, then look at the PNG with the Read tool:

```bash
cd front/src/shared/icons; S=<scratchpad>
for f in gear trash trophy; do  # put the new icon next to two existing ones
	magick -background none -density 300 $f.svg -resize 200x200 $S/$f.png
	magick -background none -density 300 $f.svg -resize 24x24 $S/$f-s.png
done
cd $S; magick \( gear.png trash.png trophy.png -background '#252e40' -alpha remove +append \) \
	\( gear-s.png trash-s.png trophy-s.png -background '#f7eedf' -alpha remove +append -filter point -resize 400% -gravity center -extent 600x120 \) \
	-background '#f7eedf' -append preview.png
```

Compare a new icon against two existing ones in the same sheet so the line weight and size stay consistent.
