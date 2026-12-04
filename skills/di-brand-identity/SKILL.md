---
name: di-brand-identity
description: Build a brand identity as one coherent system with DESIGN INTELLIGENCE - positioning, naming, logo and wordmark, colour, typography, voice, imagery, applications and guidelines - that looks owned rather than templated. Use when the user asks for a brand, rebrand, logo, visual identity, brand kit, style guide, naming, tagline or brand voice, or says their brand feels generic.
license: Proprietary (owner's private repository)
compatibility: DI tools optional. With DI connected use di_analyze_brief, di_creative_directions, di_logo_concepts, di_color_palette, di_type_system, di_design_tokens, di_design_project (deliverable brand-identity).
---

# DI brand identity

A brand is a promise made recognisable. The identity is the shortest path from "who is this?" to "of course it's them".

## 1. Strategy in five lines (before any visual)

1. **Category and enemy:** what they are, and what they refuse to be.
2. **Audience:** a person with a job to get done, not a demographic.
3. **Truth:** one provable fact that competitors can't say.
4. **Personality:** three traits, each with its opposite you will NOT be ("confident, not loud").
5. **Line:** a positioning sentence: *For X who Y, Brand is the Z that W, unlike V.*

Use vetted skills `brand-strategy`, `brand-positioning`, `target-audience`, `competitor-branding` for depth.

## 2. Name and line (if asked)

- Generate across types: descriptive, invented, metaphor, compound, founder, acronym. Kill acronyms unless asked.
- Test: say it out loud, spell it after hearing it, check `.com`/handles, check it means nothing bad in major languages.
- Taglines: concrete verbs, no "solutions", "empower", "unlock", "seamless", "next-gen".

## 3. Logo

- Start from a concept, never from a shape. Concept sources: the truth, the name's meaning, the product's mechanic, a local or cultural cue.
- Deliver: primary lockup, horizontal + stacked, symbol only, wordmark only, favicon (16/32 px legible), mono black, mono white.
- Construction: optical, not mathematical. Overshoot round forms 1-3%, thin horizontals vs verticals, check at 16 px and on a billboard.
- Wordmark: start from a typeface, then customise 1-2 letters (ligature, cut, terminal). Kern by eye. Never stock fonts unmodified for flagship marks.
- Avoid: generic swooshes, abstract hexagon "tech" marks, lightbulbs, globes, gradient blobs, initials in circles, AI-sparkle icons.

DI: `di_logo_concepts` gives 12 parametric marks with rationale; pick, then refine.

## 4. Colour

- One ownable primary, chosen against the category (if the category is blue, earn blue or leave it).
- Build in OKLCH: an 11-step scale on the seed, tinted neutrals (2-4% of the brand hue), status colours that survive colour-blindness.
- Proportion rule: ~70% neutral, ~20% secondary, ~10% accent. The accent marks actions and moments, nothing else.
- Every text pair passes WCAG AA (4.5:1 body, 3:1 large and UI). DI's `di_color_palette` solves this.

## 5. Typography (see di-typography)

- One display face with a voice + one text face that disappears. A mono only if the brand is technical.
- Ban the defaults for flagship work unless the user asks: Inter-only, Poppins headlines, Montserrat everything. Strong alternatives: Fraunces, Instrument Serif, Söhne-like Geist, Space Grotesk, Manrope, Bricolage Grotesque, DM Serif Display, Syne, Unbounded, Newsreader, IBM Plex, General Sans, Satoshi, Clash Display, Cabinet Grotesk (check licences; Google/Fontshare are free).

## 6. Voice

Three rules with do/don't examples, e.g. *"Short sentences. We say 'fix', not 'remediate'."* Write the hero line, a button, an error message and an email subject in the voice to prove it.

## 7. System and applications

- Graphic device: one repeatable element derived from the logo or concept (a cut angle, a grid, a stroke, a crop rule).
- Imagery rules: subject, light, crop, colour treatment, what to never show.
- Apply to at least: website hero, social post, business card, deck title, app icon. A brand that only works on its own guidelines page isn't done.
- Guidelines: clear space, minimum size, misuse examples, colour values (HEX, RGB, OKLCH, CMYK), type scale, voice. DI exports a PDF guide and DTCG tokens.

## Gate

Cover the name: is it still recognisable from colour + type + device? Swap in a competitor's name: does it feel wrong? If both pass, ship.
