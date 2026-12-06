---
name: di-anti-slop-design
description: Make design work look authored, not AI-generated — the measurable tells of template/AI "slop" (gradient and glass overuse, centred-everything layouts, emoji icons, weak type hierarchy, monotonous section rhythm, mixed icon styles, placeholder and cliché copy, decorative motion) and the craft moves that replace them, checked automatically by DESIGN INTELLIGENCE's rendered audit. Use when the user says a design looks generic, templated, "AI-ish", bland or cheap, asks to make it feel premium/designed/intentional, or wants a design review or critique.
license: MIT
compatibility: Requires DI (Node.js 22.12+) and a Chromium-based browser for the rendered audit.
---

# DI anti-slop design

Slop is what you get when every decision is a default. DI measures it on the rendered page and the copy, then replaces each default with a decision.

## 1. Measure

```bash
npx tsx src/cli.ts call di_audit_design '{"target":"path/to/page.html"}'
```

Rules prefixed `slop-` come from the rendered page:

| Rule | Tell | Replace it with |
|---|---|---|
| `slop-gradient-overuse` | more than 6 gradient-filled elements | one focal gradient or shader; flat brand surfaces elsewhere |
| `slop-glass-overuse` | more than 3 frosted-glass surfaces | one glass layer where separation is needed |
| `slop-centered-everything` | over 70% of text blocks centred | left-aligned reading content, centring kept for short statements |
| `slop-emoji-icons` | emoji used as icons | one icon family, one stroke weight |
| `slop-weak-hierarchy` | h1 under 2× body, or h2 under 1.35× | a confident scale: h1 about 2.5–6× body |
| `slop-monotonous-rhythm` | 6+ sections sharing 1–2 patterns | varied density, alignment and surfaces (bento, alternating rows, a full-bleed band) |
| `slop-mixed-icon-styles` | more than 2 icon stroke widths | a single icon set |
| `slop-placeholder-copy` | lorem ipsum, "[your name]" | real or clearly marked sample copy |

Copy is checked for clichés during every project run: "elevate your", "unlock the power", "seamless experience", "next-level", "game-changing", "in today's fast-paced", "delve into", TODO/TBD.

## 2. The craft moves DI applies by default

- **Archetype-driven direction.** There are 13 creative archetypes, each with its own type pairing, colour logic, layout variants, decoration and motion language. Three concepts are generated and scored.
- **Specific copy.** Headlines name the offering and the audience. No made-up offers, prices, stats, ratings or testimonials: only facts the brief gives.
- **Real hierarchy and rhythm.** The fluid type scale runs on a 4 px spacing grid. Section patterns vary (bento, alternating rows, list, stats band, accent band).
- **Purposeful motion.** Motion only explains, directs or responds. It uses compositor-only properties, springs, and supports reduced motion and pausing.
- **Brand-true visuals.** Product mockups, generative art, shaders and 3D scenes are all built from the system's own tokens. No stock imagery.

## 3. Review checklist (for any design, DI-made or not)

1. Squint test: is there exactly one first read per screen?
2. Could a competitor use this page unchanged? If yes, the copy and visuals aren't specific enough.
3. Count the effects. Each gradient, shadow, glow, blur and animation needs a job.
4. Check alignment. Pick one dominant axis per section and break it once, on purpose.
5. Re-run `di_audit_design`. Visual and accessibility should be at 100, with no `slop-` rules left.

## 4. Tells the audit can't measure yet

Look for these by eye. Each one is a default wearing a costume.

- **Decoration with no meaning.** A coloured stripe down one side of a card, a pulsing dot, a glow on every button. Keep it only if it marks a real state (active, live, warning, new). Otherwise it goes.
- **Proof with no evidence.** A "Trusted by" row of logos nobody named, a testimonials section with no real quotes, the middle pricing plan with a "Most popular" badge by reflex. If the brief has no proof, leave the section out and show how the product works instead.
- **Navigation to nowhere.** Nav links to pages or sections that don't exist. Every item needs a real destination, or it doesn't belong in the nav.
- **Motion that never rests.** Endless pulses, shimmer, floating blobs. Motion marks a moment and then stops.
- **The model's favourite fonts.** Inter, Geist and Space Grotesk for sans, Fraunces and Instrument Serif for "premium" serif. Pick type for the brand's character and be able to say why in one sentence.
- **Cards as the default container.** Cards are for things that really sit above the page. Group the rest with space, rules or a shared background. A card inside a card is always wrong.
- **Swapping one generic look for another.** Fixing slop means the result looks more like *this* product, not like a different template. Never replace the brand's colour or typeface to "freshen it up".
- **The first idea.** Before you commit, ask: is this what most people would make first? If yes, move it. Start from the brief's own context (the place, the product, the people), not from the category's average.
- **Fake states.** "No data available" with a stock illustration, or a skeleton that looks nothing like the real content. Empty states are designed screens that say what to do next.

## 5. Final pass

Remove one accessory. Find the weakest decorative effect on the page and cut it. Hover, press and focus feedback are not accessories: restyle them, never remove them.

## Sources

Section 4 and 5 distil ideas from these vetted packs in `external-skills/`: miqdadbadjuber/anti-slop, erkamyaman/unslop-anything, mankidev/antialgorithm, h3nryprod01/design-taste, rob1-alt/ui-taste and juliobsz/skills (all MIT).
