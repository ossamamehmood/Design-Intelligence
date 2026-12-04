---
name: di-layout-responsive
description: Layout, grids, spacing and responsive design with DESIGN INTELLIGENCE - macrostructures, 12-column and asymmetric grids, 4/8 px spacing, fluid type and space, container queries, breakpoints, mobile-first composition, design tokens - so pages hold up from 320 px phones to 2560 px screens. Use when building or fixing a layout, making something responsive, when a page feels cramped, flat or repetitive, or when setting up a design system's foundations.
license: Proprietary (owner's private repository)
compatibility: DI tools optional. With DI: di_design_tokens, di_audit_design (overflow probes at 390/820/1440 px and grid-blowout detection).
---

# DI layout and responsive design

Layout is rhythm. Repeat enough to be learnable, vary enough to stay alive.

## Foundations

- Spacing: 4 px base, scale 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Section padding fluid: `clamp(64px, 10vw, 160px)`.
- Grid: 12 columns desktop, 8 tablet, 4 phone. Gutters 16-32 px. Max content width ~1200-1440 px; reading measure 65ch.
- Proximity beats lines: group with space before you reach for borders and cards.
- Radius and shadow are personality tokens: pick one family (sharp 0-4, soft 8-16, round 20+) and stick to it.

## Macrostructures (pick one per page, on purpose)

Bento grid, long editorial document, marquee hero + proof, stat-led, workbench (app-like), manifesto, split-screen sticky, horizontal chapters, image-first gallery. Vetted references: `hallmark` macrostructures, MengTo `agency-grid-layout-minimal`, `framed-grid-layout`, `split-layout-technical`.

## Section rhythm

- Alternate density: dense band, airy statement, visual, proof. Never six identical "icon + title + text" rows.
- Break the grid once per page on purpose (full-bleed image, oversized number, offset quote).
- Every viewport has one focal point.

## Responsive method

1. Design mobile first at 360-390 px: single column, thumb-reachable actions, 44 px targets.
2. Expand with content-driven breakpoints (where it breaks, not device names). Typical: 640, 768, 1024, 1280, 1536.
3. Prefer intrinsic layout: `grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr))`, `flex-wrap`, `clamp()`.
4. Components respond to their container: `container-type: inline-size` + `@container (min-width: 40rem)`.
5. Images: `aspect-ratio`, `object-fit`, `srcset/sizes`, art-direct crops with `<picture>` when the subject changes.
6. Never fixed heights on text containers. Use `min-height` and `svh/dvh` for full-screen heroes.
7. Large screens: cap line length, scale space not just width, consider a 2-column reading layout.

## Pitfalls to catch

Horizontal scroll at 320 px, `100vw` with scrollbars, long words or URLs overflowing (`overflow-wrap: anywhere`), grid blowout from `1fr` with wide children (`minmax(0, 1fr)`), sticky elements covering content on short screens, hover-only interactions on touch.

## Check

Resize from 320 to 1920 continuously. Nothing jumps, clips or overflows; reading order stays logical; the hero still has one focal point on every size.
