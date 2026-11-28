# Capability Matrix — DESIGN INTELLIGENCE 0.4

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
| Motion title card → animated PNG + Lottie badge | Verified | APNG chunk-structure test | No MP4/WebM without ffmpeg/Remotion; APNG size grows with length |
| Generative art sets (SVG + PNG) | Verified | rendered sets | Abstract/geometric only; no photography or figurative illustration |
| Rendered QA: computed contrast, 2.5.8 targets, names, structure, focus, reduced motion, overflow, errors | Verified | defect fixture catches every planted issue | Automated checks don't replace usability testing or screen-reader sessions |
| Auto-remediation (contrast, targets, grid blowout, overflow, focus, motion, lang/viewport/alt) | Verified | remediation test improves score | Can't invent alt text or fix heading semantics; those are reported for a human |
| AI vision critique with QA-guarded patches | Implemented | adapter tests with mocks | Needs a vision-capable model and key; not exercised against a live model in CI |
| LLM creative brain (spec, art direction, copy) | Implemented | protocol tests (OpenAI + Anthropic wire formats) | Not exercised against live providers here (no keys on this machine) — run `di llm test` |
| Agent loop for any provider (35 built in + custom) | Verified (mocked) | OpenAI- and Anthropic-protocol agent tests incl. reasoning replay | Small local models may need simpler goals |
| MCP server (stdio + Streamable HTTP; 2026-07-28 + legacy) | Verified | in-process, stdio and HTTP probes; SSE progress | No `subscriptions/listen` (tools are static); no OAuth server (token URL or Bearer) |
| REST + OpenAPI 3.1 (21 operations) | Verified | HTTP probe | — |
| Skill runtime (search, load, resources, approval-gated scripts) | Verified | real library: 1,730 skills; 186 native, 1,424 instructional, 90 scripted, 30 external | Python/bash skills need those runtimes installed (Python not installed here) |
| Feedback learning | Implemented | preference weights + brain entries | Needs real ratings to matter |
| Figma portfolio ingestion | Partial (from 0.2) | mocked tests | Team listing needs a token with `projects:read` |
| A2A protocol | Not implemented | — | Spec moved to v1.0; MCP/HTTP cover execution |
| Raster image generation (photos, illustration) | Not implemented | — | Use an image model and pass the results in; DI ships vector art and UI mockups instead |

## What "replace a designer" honestly means here

For well-specified production work, DI produces complete, consistent, accessible systems and assets in under a minute. That covers identity starters, marketing sites, dashboards, social and print collateral, decks and tokens, verified at a level many hand-built projects skip.

It doesn't replace the parts of design that depend on people: discovery with real users, stakeholder negotiation, original illustration and photography, or taste calls on truly novel brands. Use it as a studio that delivers a strong first round in seconds, and steer it with feedback.
