---
name: di-layout-qa
description: Pixel-level layout quality and responsive QA with DESIGN INTELLIGENCE - button anatomy (label centred, never wrapping, icon on the text's centre line, equal heights in a row), text that always fits its box at every breakpoint, type fitted to fixed canvases (posts, stories, posters, slides), spacing and alignment to the grid, overflow and overlap guards, and an automated layout audit across responsive widths. Use when the user says text is breaking out, buttons look off, spacing or alignment is wrong, a slide or post overflows, or asks for a pixel-perfect, polished or production-ready layout.
license: Proprietary (owner's private repository)
compatibility: CSS only. With DI Studio, `npm run layout` renders every format and runs the geometry checks below automatically.
---

# DI layout QA

A layout is finished when nothing depends on the copy being short. Real names are long, translations grow 30%, and models write more than you asked for. Design for the worst string, then check it with geometry, not eyes.

## 1. Buttons

- Always set buttons as `inline-flex` with `align-items: center`, `justify-content: center` and `gap` for the icon. Never centre with padding tricks or `line-height` hacks.
- Always give a button label `white-space: nowrap` and keep it under about 24 characters. If the copy is longer, shorten the copy; never let a button wrap to two lines.
- Always set a min height (44px touch target) and let padding set the width. Buttons side by side share one height: put them in a flex row with `align-items: center` and the same size class.
- An icon sits on the text's centre line, at about 1em, with `flex: none` so it never squashes. Arrow icons go after the label, never before.
- Never let a button label be clipped by `overflow: hidden` on its own box; check that the text box fits inside the padding box.

## 2. Text always fits its box

- Always add `min-width: 0` to flex and grid children that hold text, or long words push the track wider than its column.
- Always allow `overflow-wrap: anywhere` (or `break-word`) on headlines and cards that receive model or user copy, so URLs, handles and long brand names break instead of spilling.
- Never set a fixed height on a box that holds variable text. Use `min-height` and let it grow.
- Clamp only secondary copy (card blurbs) with `line-clamp`, never headlines, prices, legal text or anything the reader needs in full.
- Headings on the web scale with `clamp(min, fluid, max)`, and the minimum must still fit the longest word at 320px.

## 3. Fixed canvases: fit the type to the space

Posts, stories, posters and slides have no scroll, so text cannot grow downward forever.

- Always fit display type to its column width and a height budget (DI's `fitType(text, width, height, { gw, lh, max, min, maxLines })`). Start from the largest size and step down until the estimated lines fit.
- Uppercase and wide display faces need a wider glyph estimate (about 0.7 em per character against about 0.56 for sentence case).
- Never let decorative numerals, rings or marks share space with the footer or the copy. Put them in a corner the text never reaches, behind the content (`z-index`), with `aria-hidden`.
- Always keep a footer zone: the space between the last text line and the footer chrome is at least the canvas padding divided by two.

## 4. Alignment

- Left edges align across sections: headings, body and buttons start on the same grid line. Centre alignment is for short, symmetric blocks only.
- Cards in a row are the same height, with their actions pinned to the bottom (`margin-top: auto`).
- Numbers that compare align on the decimal: `font-variant-numeric: tabular-nums` and right alignment in tables.

## 5. The geometry audit

DI Studio's `npm run layout` renders landing pages at 1440, 1024, 768 and 390px and every graphic at its real canvas size, freezes motion, then reports:

| Check | Meaning |
|---|---|
| clipped-text, overflow | text cut off or spilling out of its box |
| off-page | content wider than the page at that width |
| overlap | sibling blocks covering each other |
| button-wraps, button-clipped | a label on two lines, or cut off |
| button-off-centre-x / -y | label not centred within 3px |
| button-icon-misaligned | icon off the text's centre line |
| buttons-uneven, buttons-misaligned | buttons in one row with different heights or centres |
| off-canvas text | text past the edge of a post or slide |

- Always run the audit after changing a section, a format or a direction, and fix the cause in the template, not the single page.
- When a check misfires, prove it with a deliberately broken fixture before changing the check.
