---
name: di-anti-slop-design
description: Make design work look authored, not AI-generated — the measurable tells of template/AI "slop" (gradient and glass overuse, centred-everything layouts, emoji icons, weak type hierarchy, monotonous section rhythm, mixed icon styles, placeholder and cliché copy, decorative motion) and the craft moves that replace them, checked automatically by DESIGN INTELLIGENCE's rendered audit. Use when the user says a design looks generic, templated, "AI-ish", bland or cheap, asks to make it feel premium/designed/intentional, or wants a design review or critique.
license: Proprietary (owner's private repository)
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
- **Specific copy.** Headlines name the offering and the audience. Stats and testimonials are marked as samples to replace.
- **Real hierarchy and rhythm.** The fluid type scale runs on a 4 px spacing grid. Section patterns vary (bento, alternating rows, list, stats band, accent band).
- **Purposeful motion.** Motion only explains, directs or responds. It uses compositor-only properties, springs, and supports reduced motion and pausing.
- **Brand-true visuals.** Product mockups, generative art, shaders and 3D scenes are all built from the system's own tokens. No stock imagery.

## 3. Review checklist (for any design, DI-made or not)

1. Squint test: is there exactly one first read per screen?
2. Could a competitor use this page unchanged? If yes, the copy and visuals aren't specific enough.
3. Count the effects. Each gradient, shadow, glow, blur and animation needs a job.
4. Check alignment. Pick one dominant axis per section and break it once, on purpose.
5. Re-run `di_audit_design`. Visual and accessibility should be at 100, with no `slop-` rules left.
