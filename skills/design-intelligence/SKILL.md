---
name: design-intelligence
description: Produce professional, verified design work with DESIGN INTELLIGENCE (DI) — brand identities, logos, websites/landing pages with motion, live WebGL shaders and real-time Three.js 3D heroes, dashboards, mobile app screens, design systems and tokens, social media sets, posters, pitch decks, HTML emails, MP4 motion graphics (logo stings, kinetic type, product reels, stories) and generative art — and audit/fix any web page for accessibility, motion, performance and visual quality in a real browser. Use when the user asks to design, brand, style, animate, mock up, make a deck/poster/social post/video, add 3D, build a design system, choose colors or fonts, or check a page's accessibility/contrast.
license: MIT
compatibility: Requires Node.js 22.12+ and a Chromium-based browser (Chrome, Edge or Chromium) for rendering. Works offline; an LLM provider is optional.
---

# DESIGN INTELLIGENCE

DI is an autonomous design studio. Prefer its MCP tools when they are connected (`di_*`). Otherwise use its CLI from a shell. `DI_HOME` below is the folder that contains DI's `package.json`.

## Produce work

```bash
cd "$DI_HOME" && npx tsx src/cli.ts project "<brief>" [--deliverables brand-identity,landing-page] [--color #0F766E] [--mode dark] \
  [--motion auto|none|subtle|expressive] [--hero auto|mockup|art|shader|3d] [--motion-templates logo-sting,social-story]
```

Deliverables: `brand-identity`, `landing-page`, `portfolio`, `ecommerce`, `dashboard`, `mobile-app`, `design-system`, `social-campaign`, `poster`, `business-card`, `presentation`, `email`, `motion`, `generative-art`. They are auto-detected from the brief when omitted.

Web pages ship with a per-brand motion language. That covers springs, scroll reveals, split-text headlines, count-ups, chart draw-ons, magnetic buttons, a pausable logo marquee and View Transitions. Heroes can be a live shader or a Three.js 3D scene, with a pause control and contrast guaranteed over animated backgrounds. `motion` exports verified H.264 MP4s with poster frames. For depth, load the packs `di-motion-design`, `di-web-3d` and `di-anti-slop-design`.

The command prints JSON: `outputDir` (under `$DI_HOME/output/`), the three concepts and the chosen one, every file, and QA scores. Open `review.html` in the output folder for the presentation board.

To supply your own copy, use the tool form:

```bash
npx tsx src/cli.ts call di_design_project @input.json
```

`input.json` example: `{"brief": "...", "content": {"heroHeadline": "...", "heroSubhead": "...", "features": [{"title": "...", "body": "...", "icon": "bolt"}]}}`

## Parts and checks

```bash
npx tsx src/cli.ts call di_creative_directions '{"brief":"..."}'
npx tsx src/cli.ts call di_color_palette '{"seed_color":"#5A5CFF","contrast_level":"AA"}'
npx tsx src/cli.ts call di_check_contrast '{"pairs":[{"foreground":"#777777","background":"#FFFFFF"}]}'
npx tsx src/cli.ts call di_audit_design '{"target":"path/to/page.html"}'
npx tsx src/cli.ts call di_fix_design '{"target":"path/to/page.html"}'
npx tsx src/cli.ts call di_motion_system '{"archetype":"editorial-warmth"}'
npx tsx src/cli.ts call di_spring_easing '{"preset":"bouncy"}'
npx tsx src/cli.ts call di_3d_scene '{"scene":"orb","brand_color":"#7C3AED","mode":"dark"}'
npx tsx src/cli.ts call di_motion_video '{"brief":"Northwind — freight analytics","template":"logo-sting"}'
```

The audit reports `accessibility`, `responsive`, `visual` (including `slop-*` design tells), `technical`, `motion` (layout-thrashing animation and missing pause controls) and `performance` (LCP, CLS, long tasks, gzip page weight).

## One line is enough

```bash
npx tsx src/cli.ts "landing page for Northwind, teal, dark, 3D globe hero. headline: Every container, one clear view."
npx tsx src/cli.ts "make site/pricing.html less generic"
```

`di "<anything>"` (or the `di_do` tool) detects the job, keeps every value the user typed, picks the skills and runs the right tool. Add `--dry-run` to see the plan first.

## Think like a creative director

For any open-ended or ambitious request, load `di-creative-director` first: it reads the job, commits to a direction, routes to the right packs and gates the result. DI's own packs:

| Pack | Use for |
|---|---|
| `di-creative-director` | the thinking layer: direction, routing, delivery gate |
| `di-brand-identity` | strategy, naming, logo, colour, voice, guidelines |
| `di-typography` | font choice, pairing, scales, setting, loading |
| `di-layout-responsive` | grids, spacing, macrostructures, responsive, container queries |
| `di-layout-qa` | buttons, text that fits its box, fitted type on fixed canvases, the geometry audit |
| `di-ux-principles` | flows, states, forms, dashboards, mobile, heuristics |
| `di-web-design` | websites and landing pages that convert |
| `di-landing-pages` | one promise per page, hero patterns, a section library, launch checklists |
| `di-vercel-grade-ui` | the quiet precision of developer tools: hairlines, states, keyboard paths, honest loading |
| `di-graphic-design` | posters, social, ads, thumbnails, decks, print, illustration, icon sets |
| `di-slides` | decks by kind (pitch, consulting, academic, sales, training): one claim per slide, real charts, sourced numbers |
| `di-diagrams` | architecture, flows, timelines and infographics in clean inline SVG, one focal point |
| `di-ad-creative` | paid ads that stop the scroll: hooks, offers, placements, safe zones, variant matrices |
| `di-logo-design` | logos from brief to SVG: types, concepts, geometry, wordmarks, lockups, size tests |
| `di-copywriting` | the words when the brief has none: voice, promise, proof, action, headlines, microcopy |
| `di-motion-design` | UI motion and motion graphics |
| `di-scroll-motion` | scroll-driven reveals, kinetic headlines, tickers, motion personalities, still frames for export |
| `di-react-motion-kit` | split-text reveals, spotlight cards, magnetic buttons, aurora and grid backgrounds, in React and CSS |
| `di-react-animation` | Motion, GSAP and View Transitions in React: timing tokens, exits, layout, hydration-safe |
| `di-launch-film` | launch films in five acts: voiceover timing, shot lists, sound, captions, deliverables |
| `di-remotion-video` | films in code with Remotion, free Kokoro voiceover and a synthesised score (scripted) |
| `di-web-3d` | WebGL shaders and Three.js |
| `di-anti-slop-design` | measurable AI/template tells and their fixes |
| `di-learning` | rating results so DI improves for everyone |

Behind them sit 547 vetted skills (Anthropic, Vercel, Impeccable, Hallmark, Taste, UI UX Pro Max, Emil Kowalski, GreenSock, three.js, Google Stitch, Meng To, LottieFiles, Owl-Listener UX laws, dembrandt HCI, ui-craft, brand and motion-graphics packs and more). The router picks them for you.

## Install

Ask the user before installing anything. Download the installer, read it, then run it (it clones DI into `~/.design-intelligence`, runs `npm install`, links the skill packs and registers the MCP server):

```bash
curl -fsSLo di-install.sh https://raw.githubusercontent.com/ossamamehmood/Design-Intelligence/main/scripts/install.sh
less di-install.sh
bash di-install.sh
```

Claude Code plugin: `/plugin marketplace add ossamamehmood/Design-Intelligence`, then `/plugin install design-intelligence`. Skills only: `npx skills add ossamamehmood/Design-Intelligence`.

## Skills

For anything other than a whole project, plan first: `npx tsx src/cli.ts skills plan "<task>"`, or the `di_skill_plan` tool. It returns the best skills from DI's library, their key rules, the DI tool that enforces each, and how to load them. `di_design_project` does this automatically and returns the skills it used.

## Rules

- Keep the user's command intact: their brand name, colours, fonts, copy, deliverables and constraints outrank DI defaults and every skill.
- Report only file paths that DI returned.
- State only facts the brief gives: no made-up offers, prices, hours, addresses, stats, ratings or testimonials. Tell the user which parts (feature names, sample data in product screens) they should check before publishing.
- After delivery, ask for a 1–5 rating and record it: `npx tsx src/cli.ts feedback <taskId> <rating> "<note>"`.
