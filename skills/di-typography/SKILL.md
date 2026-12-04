---
name: di-typography
description: Choose, pair, scale and set type like a senior designer with DESIGN INTELLIGENCE - font selection by personality, pairing, fluid modular scales, line length, leading, tracking, hierarchy, font loading and licensing - for web, app, print, motion and brand work. Use when choosing fonts, fixing hierarchy, when text looks bland or cramped, or when a design needs more character.
license: Proprietary (owner's private repository)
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

## Scale

- Modular ratio by context: product UI 1.2, marketing 1.25-1.333, editorial 1.333-1.5, display/poster 1.618+.
- Fluid sizes with `clamp(min, preferred vw, max)`; body never under 16 px on the web.
- Hierarchy needs leaps: h1 at 2.5-6x body on marketing pages. Small steps read as indecision.
- At most 4-5 sizes per screen. Use weight, colour and spacing for the rest.

## Set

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
