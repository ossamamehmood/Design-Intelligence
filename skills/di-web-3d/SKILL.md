---
name: di-web-3d
description: Add real-time 3D and WebGL to websites with DESIGN INTELLIGENCE — art-directed Three.js scenes (iridescent orb, glass knot, particle field, network globe, floating device, clay shapes) and dependency-free animated shader backgrounds (gradient mesh, aurora, flow field, halftone, topographic, grain, waves), driven by the brand palette, performance-budgeted, accessible, with contrast mathematically guaranteed over animated backgrounds. Use when the user asks for 3D, three.js, WebGL, shaders, an immersive hero, an animated or gradient-mesh background, a product in 3D, or "make the site feel premium/futuristic".
license: Proprietary (owner's private repository)
compatibility: Requires DI (Node.js 22.12+, bundled three.js 0.187 + esbuild). Output runs offline from file:// or any static host; WebGL1/WebGL2 with graceful fallback.
---

# DI web 3D

3D earns its place when it shows the product, the idea (global, data, precision) or the brand's material. It should never just fill space. DI's default heroes are a UI mockup or generative art; ask for 3D on purpose.

## 1. Generate

```bash
# Whole site with a 3D hero (auto-chosen scene for the brand + industry)
npx tsx src/cli.ts project "<brief>" --hero 3d
# Live shader instead (lighter: ~10 KB, no three.js)
npx tsx src/cli.ts project "<brief>" --hero shader
# Just the scene, as a standalone page + still preview (+ optional MP4 loop)
npx tsx src/cli.ts call di_3d_scene '{"scene":"globe","brand_color":"#0F766E","mode":"dark","video":true}'
```

Briefs that mention "3D", "three.js", "WebGL" or "immersive" get a 3D hero automatically, and "shader" or "gradient mesh" gets a shader.

| Scene | Best for |
|---|---|
| `orb` | luxury, AI, wellness, calm premium |
| `knot` | premium tech, product launches |
| `particles` | AI, data, developer tools (dark) |
| `globe` | logistics, travel, global networks, fintech |
| `device` | apps and SaaS: a floating phone with a live brand UI |
| `shapes` | playful consumer, kids, creative, retro |

## 2. Performance budget (built in)

- three.js is tree-shaken into one classic script (~140 KB gzip), cached per version, copied into the deliverable and **lazy-loaded when the scene nears the viewport**.
- Device pixel ratio is capped at 1.75 for 3D and 1.5 for shaders, and shaders render at 0.5–1× resolution at 24–30 fps.
- Rendering pauses off-screen, in background tabs and when the user presses pause. It renders a single still frame under reduced motion.
- QA reports LCP, CLS, long tasks and gzip JS weight against budget (JS ≤ 300 KB gzip). Software-GPU timings are reported, never failed.

## 3. Accessibility (built in)

- Canvases are decorative (`aria-hidden`) with a text alternative, and the page never depends on them.
- **Text over an animated background is guaranteed readable.** Every shader output is a convex mix of the palette in linear light plus bounded grain. DI solves the scrim opacity so that every text colour meets its WCAG target over any pixel the shader can produce, including while it fades in. QA re-derives that bound from the live page (`scrimVerifiedTexts`) and fails any element that misses.
- A visible pause control appears whenever a live visual is on screen (WCAG 2.2.2), and the setting is remembered site-wide.
- Without WebGL, the hero keeps its static art or gradient and nothing breaks.

## 4. Art-direction rules

1. Use one 3D moment per page, in the hero or on a product reveal. Don't scatter 3D everywhere.
2. Use brand colours only, so the scene feels like part of the system and not stock 3D.
3. Keep the motion slow (cycles of 8 s or longer) and the parallax subtle (≤ 24 px). Pointer response should be eased, never 1:1.
4. Behind text, use a shader plus a scrim, never a busy 3D scene.
5. Verify with `di_audit_design`: motion and performance at 100, no `pause-control` and no `color-contrast` issues.
