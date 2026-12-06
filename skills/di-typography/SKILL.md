---
name: di-typography
description: Choose, pair, scale and set type like a senior designer with DESIGN INTELLIGENCE - font selection by personality, pairing, fluid modular scales, line length, leading, tracking, hierarchy, font loading and licensing - for web, app, print, motion and brand work. Use when choosing fonts, fixing hierarchy, when text looks bland or cramped, or when a design needs more character.
license: MIT
compatibility: DI tools optional. With DI: di_type_system (24 tagged pairings, fluid clamp() scales), di_design_tokens.
---

# DI typography

Type is 90% of most interfaces. Get it right and the design is half done.

## Choose

- Pick the display face for **voice** (what it says), the text face for **reading** (how long it holds attention).
- Personality map (free sources: Google Fonts, Fontshare):
  - Editorial, literary: Fraunces, Newsreader, Instrument Serif, Playfair Display, DM Serif Display, Cormorant
  - Precise, product: Geist, Inter Tight, Manrope, Figtree, IBM Plex Sans, General Sans
  - Characterful grotesk: Space Grotesk, Bricolage Grotesque, Satoshi, Cabinet Grotesk, Clash Grotesk
  - Loud, display: Syne, Unbounded, Clash Display, Anton, Archivo Black, Big Shoulders
  - Technical: JetBrains Mono, Geist Mono, IBM Plex Mono, Space Mono
  - Warm, friendly: Nunito, Outfit, Plus Jakarta Sans, Lexend
- Pairing rule: contrast in one axis (serif vs sans, or width, or weight), agreement in others (x-height, era, mood). Never two display faces.
- Overuse penalty: don't reach for Inter, Roboto, Poppins, Montserrat or Open Sans for a flagship brand unless asked.
- Reflex defaults: AI models reach for Inter, Geist and Space Grotesk, and for Fraunces or Instrument Serif whenever a brief says "premium". Those faces are fine when chosen; write one sentence on why this brand needs them. "It feels premium" is not a reason.
- Three families at most (display, body, optional mono). Never two sans faces that are similar but not identical.

## Scale

- Modular ratio by context: product UI 1.2, marketing 1.25-1.333, editorial 1.333-1.5, display/poster 1.618+.
- Fluid sizes with `clamp(min, preferred vw, max)`; body never under 16 px on the web.
- Hierarchy needs leaps: h1 at 2.5-6x body on marketing pages. Small steps read as indecision.
- At most 4-5 sizes per screen. Use weight, colour and spacing for the rest.

## Set

- Body text first. It's most of the reading, so settle it before headings: on the web, 15-25 px, line spacing 120-145%, and a measure that holds up at every breakpoint.
- Paragraphs: first-line indents or space between paragraphs, never both. Don't centre running text. Justify only where the language's hyphenation makes the spacing even.
- Headings: the smallest distinction that works. More space above a heading than below, so it belongs to what follows. No underlines, and never a heading alone at the bottom of a column or slide.
- Emphasis: one signal at a time (italic or bold, not both), shorter than a sentence. Underline means link and nothing else.

- Line length: 45-75 characters (`max-width: 65ch`).
- Leading: body 1.5-1.7, headings 1.0-1.2, display 0.9-1.05.
- Tracking: tighten large display (-0.01 to -0.04em), loosen all-caps labels (+0.04 to +0.12em), never track lowercase body.
- Use real typographic characters: curly quotes, en/em dashes in copy where the language uses them, proper ellipsis, non-breaking spaces between number and unit.
- `text-wrap: balance` on headings, `text-wrap: pretty` on paragraphs. Avoid widows in hero lines.
- Numerals: `font-variant-numeric: tabular-nums` in tables, prices and counters.

## Load

- Two families, four files max. `font-display: swap`, preload the hero weight, subset where possible, variable fonts when they cut requests.
- Match fallback metrics (`size-adjust`, `ascent-override`) to stop layout shift.

## Check

Squint: three clear levels only. Read the page in 5 seconds: does the order of reading match the order of importance? Zoom to 200%: nothing clips or overlaps.

## Type in motion

- Pick the unit by length: characters for a word or two, words for a line, lines for a paragraph. Per-character reveals on long copy feel busy.
- Stagger lines 60-100 ms apart, words 40-70 ms, characters 20-40 ms, and keep the whole reveal near 800 ms.
- Enter with a strong ease-out (for example `cubic-bezier(0.16, 1, 0.3, 1)`). A blur-in (12 px to 0 with opacity) reads as a focus pull; keep it short.
- Check the start, middle and end frames: no clipped descenders, masks that fully hide the baseline, no flash of fallback font, and line breaks that match the final layout.

## Sources

The body text, paragraph, heading and emphasis rules follow danium/practicaltypography (MIT), a working summary of Butterick's Practical Typography. Type in motion draws on iart-ai/kinetic-typography-skills (MIT). Both are vendored in `external-skills/`.
