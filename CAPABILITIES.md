# Capability Matrix — DESIGN INTELLIGENCE 0.5

Status reflects what is implemented and covered by `npm test` on this machine (Node 26, Microsoft Edge headless). "Verified" means exercised end to end with rendered output inspected; it does not mean "better than every designer". No inflated metrics.

| Capability | Status | Evidence | Known limits |
|---|---|---|---|
| Brief understanding (industry, audience, tone, deliverables, WCAG level, RTL, color/font hints) | Verified | `tests/platform.test.ts` brief cases; LLM refinement optional | Heuristic without an LLM; unusual briefs benefit from `--llm` |
| Three distinct creative directions (13 archetypes, learned preferences) | Verified | concepts test; review boards | Archetypes are curated, not open-ended art direction |
| OKLCH color systems, light + dark, contrast-solved, CVD-checked | Verified | 7 seeds × AA/AAA all pass; CVD ΔE ≥ 0.06 | WCAG 2.x ratio only (APCA not used) |
| Fluid type systems, 24 OFL pairings | Verified | type tests | Fonts load from Google Fonts at view time (offline → system fallbacks) |
| Design tokens: DTCG 2025.10, CSS, SCSS, Tailwind v4/v3, SwiftUI, Android, Compose | Verified | DTCG shape test; files generated per project | Platform files are starting points, not drop-in theme libraries |
| Logo system (12 vector marks, suite, lockups) | Verified | logo sheets rendered | Geometric marks only; wordmark text must be outlined before trademark filing; no illustrative/mascot logos |
| Landing, portfolio, product, dashboard, app screens, style guide | Verified | rendered at 390/820/1440 px; QA 98–100 on test briefs | Static HTML/CSS/JS (no framework app scaffolding); sample copy |
| Brand guidelines PDF, business card PDF (bleed), A3 poster PDF, 16:9 deck PDF | Verified | PDFs + print-media previews | RGB PDFs; CMYK conversion/proofing at the printer |
| Social set (7 platform sizes, PNG), HTML email | Verified | PNG exports; email QA 100 | Email tested in Chromium only (not Outlook/Gmail renderers) |
| Web motion language per archetype: springs → CSS `linear()`, scroll reveals, split text, count-ups, chart draw-on, magnetic CTAs, parallax, pausable marquee, View Transitions | Verified | spring physics matches analytic overshoot; compositor-only keyframes for all 13 archetypes × 4 intensities; rendered pages QA 99 | Scroll-driven parallax needs `animation-timeline` support (Chromium today; static elsewhere) |
| Live WebGL shader backgrounds (7) with a computed contrast scrim | Verified | all 7 compile and draw; scrim bound checked against 16,000 sampled pixels incl. fade-in; QA re-derives it on the live page | Software-GPU machines render them slowly (they pause off-screen and in background tabs) |
| Real-time Three.js scenes (orb, knot, particles, globe, device, shapes), tree-shaken bundle ~140 KB gzip, lazy-loaded | Verified | stills + MP4 loops rendered and inspected (dark + light) | Scenes are art-directed presets, not arbitrary 3D modelling; no GLTF product models yet |
| Motion graphics → verified H.264 MP4 + poster (logo sting, kinetic type, product reel, stat counter, 9:16 story), loaders, Lottie badge | Verified | frame-exact export test (30/30 frames, playback verified); 5 templates rendered | Silent (no audio track); needs a Chromium-based browser with WebCodecs H.264 |
| Generative art sets (SVG + PNG) | Verified | rendered sets | Abstract/geometric only; no photography or figurative illustration |
| Rendered QA: computed contrast, 2.5.8 targets, names, structure, focus, pause controls (2.2.2), reduced motion, overflow, errors | Verified | defect fixture catches every planted issue; live-shader page without pause control is flagged | Automated checks don't replace usability testing or screen-reader sessions |
| Motion, performance and visual anti-slop audit (layout-thrashing animation, `transition: all`, LCP, CLS, long tasks, gzip weight vs budget, gradient/glass overuse, centred-everything, emoji icons, weak hierarchy, monotonous rhythm) | Verified | probes run on every audited page; DI pages pass | Lab metrics from a local file, not field data; TBT on a software GPU is reported as indicative only |
| Auto-remediation (contrast, targets, grid blowout, overflow, focus, motion, lang/viewport/alt) | Verified | remediation test improves score | Can't invent alt text or fix heading semantics; those are reported for a human |
| AI vision critique with QA-guarded patches | Implemented | adapter tests with mocks | Needs a vision-capable model and key; not exercised against a live model in CI |
| LLM creative brain (spec, art direction, copy) | Implemented | protocol tests (OpenAI + Anthropic wire formats) | Not exercised against live providers here (no keys on this machine) — run `di llm test` |
| Agent loop for any provider (35 built in + custom) | Verified (mocked) | OpenAI- and Anthropic-protocol agent tests incl. reasoning replay | Small local models may need simpler goals |
| MCP server (stdio + Streamable HTTP; 2026-07-28 + legacy) | Verified | in-process, stdio and HTTP probes; SSE progress | No `subscriptions/listen` (tools are static); no OAuth server (token URL or Bearer) |
| REST + OpenAPI 3.1 (27 operations) | Verified | HTTP probe | — |
| Skill runtime (search, load, resources, approval-gated scripts) + DI's own packs (motion, web 3D, anti-slop) + deterministic quality ranking | Verified | real library: 1,803 skills | Python/bash skills need those runtimes installed (Python not installed here) |
| One-line requests (`di_do`, `di "<anything>"`, MCP `design` prompt): intent → right tool, user values kept verbatim, skills pinned per job, missing essentials asked for | Verified | 18-request routing test; value-extraction test; end-to-end sentence → landing page (headline verbatim, teal, dark, 3D globe; QA 99/100) | Rule-based, not an LLM: very unusual phrasings fall back to designing a project (dry_run shows the plan first) |
| Skill router: task → topics → best skills by relevance × quality × trust (diverse), key rules, the DI check that enforces each, fixed precedence (the user's command wins); used by the pipeline, AI brain, `di_skill_plan`, MCP prompts (`design_with_skills`, `use_skill`), resources and completions | Verified | router tests with a planted unreviewed rule (never injected); real-library plans for landing, motion, audit, 3D and editorial briefs; all 1,791 clean skills load | Ranking is lexical (BM25 + metadata), not semantic embeddings; local skills' rules are suggested, not injected |
| 109 vetted third-party design skills from 13 sources (Anthropic, Impeccable, Hallmark, Taste, UI UX Pro Max, Uizze, Emil Kowalski, three.js, Addy Osmani, Vercel, Google Stitch, GreenSock, jakubkrehel, Corey Haines) | Verified | commit-pinned; licences shipped; DI security audit passes 109/109; catalog ↔ folder test; policy test forbids executables and large files | Text-only. Upstream scripts and demo assets (e.g. Hallmark's sloplint, Taste's gates and assets, Impeccable's engine) are not bundled; DI's audit/render tools replace them |
| Feedback learning | Implemented | preference weights + brain entries | Needs real ratings to matter |
| Figma portfolio ingestion | Partial (from 0.2) | mocked tests | Team listing needs a token with `projects:read` |
| A2A protocol | Not implemented | — | Spec moved to v1.0; MCP/HTTP cover execution |
| Raster image generation (photos, illustration) | Not implemented | — | Use an image model and pass the results in; DI ships vector art and UI mockups instead |

## What "replace a designer" honestly means here

For well-specified production work, DI produces complete, consistent, accessible systems and assets in under a minute. That covers identity starters, marketing sites, dashboards, social and print collateral, decks and tokens, verified at a level many hand-built projects skip.

It doesn't replace the parts of design that depend on people: discovery with real users, stakeholder negotiation, original illustration and photography, or taste calls on truly novel brands. Use it as a studio that delivers a strong first round in seconds, and steer it with feedback.
