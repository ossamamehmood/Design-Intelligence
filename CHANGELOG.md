# Changelog

## 0.4.0 — 2026-11-28 — "Any AI, real deliverables"

### Design engines
- OKLCH color engine with gamut mapping, seed-anchored tonal scales, contrast-*solved* light/dark semantic themes, CVD-tuned status colors (Machado 2009 simulation), and chart palettes.
- Typography engine: 24 SIL OFL pairings with overuse penalty; fluid `clamp()` modular scales per context.
- Layout and motion foundations.
- 13 creative-direction archetypes; brief analysis (industry, people-only audience, tone, deliverables, WCAG level, RTL); three distinct concepts scored with learned preferences.
- Token export: W3C DTCG 2025.10 JSON plus CSS, SCSS, Tailwind v4/v3, SwiftUI, Android XML (light/night) and Jetpack Compose.
- Parametric vector logo system (12 marks, suite, lockups).

### Production
- Composition engine: landing, portfolio, product, dashboard, mobile app screens, living style guide, brand guidelines PDF, business card with bleed, A3 poster, social set in 7 sizes, 16:9 deck, HTML email, motion title card (APNG + Lottie), generative art.
- Exports: zero-dependency CDP browser engine producing PNG/JPEG, PDF via CSS `@page`, APNG assembled without decoding, PNG-in-ICO favicons and a PWA manifest.
- Rendered QA (computed contrast, 2.5.8, names, structure, focus, reduced motion, overflow at 3 breakpoints, grid-blowout detection, runtime errors, consistency) with automatic remediation.
- Autonomous pipeline with review board, manifest, learning entry and optional QA-guarded AI vision critique.

### Universal AI interop
- One tool registry (22 tools) exposed as:
  - MCP over stdio and Streamable HTTP, dual-era (2026-07-28 stateless + 2024-11-05…2025-11-25)
  - REST plus OpenAPI 3.1
  - OpenAI, Anthropic and Gemini function schemas
  - the CLI and a provider-agnostic agent loop
- 35 LLM providers (Anthropic, OpenAI, Gemini, DeepSeek, GLM, Qwen, Kimi, MiniMax, Mistral, xAI, Groq, OpenRouter, Ollama, LM Studio, vLLM… plus `custom`) through the official Anthropic and OpenAI SDKs. LLM use is opt-in.
- Creative brain (strategy, art direction, copy with an anti-slop rewrite pass, vision critique).
- `di connect` configs for 20 clients; `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, Copilot and Cursor rules, `llms.txt`, and DI as an Agent Skill.

### Skills, security, fixes
- Skill runtime: full-text search, progressive loading, confined resource reads, honest executability classification, approval-gated sandboxed scripts.
- Security:
  - The server binds localhost by default and requires a token for network binds.
  - File access is confined (realpath-checked).
  - Secrets and home paths are redacted from outbound text.
  - Private knowledge never goes over HTTP.
  - `/api/search` no longer leaks private domains.
- Fixes:
  - The anti-slop gate now checks visible text only, so `<input placeholder>` is no longer flagged.
  - DI resolves its data folder independently of the working directory, so MCP clients can launch it from anywhere.
  - `.env` values now reach every module.
- 17 new tests (23 total).

## 0.3.0 — 2026-11-28
- Added Permanent Research & Source Intelligence Engine (`src/research/source-registry.ts`) tracking 44+ vetted design, motion, 3D, token, accessibility, and QA projects with SHA-256 incremental change detection.
- Added Global Brand & Design Systems Intelligence Database (`src/research/brand-systems.ts`) covering Apple HIG, Material Design 3, Fluent 2, IBM Carbon, Shopify Polaris, Stripe, Linear, Vercel Geist, Airbnb, Atlassian, Figma, Notion, GOV.UK, GitHub Primer, Raycast, and Spotify.
- Added Honest Capability Matrix & Readiness Dashboard (`src/capabilities/capability-matrix.ts`) + `di matrix` CLI + `/api/matrix` Studio UI.
- Added `google-labs-code/stitch-skills` (`extract-design-md`, `manage-design-system`) to external vetted MIT/Apache-2.0 imports.
- Upgraded `SkillDiscoveryEngine` to inspect `references/`, `resources/`, `examples/`, and `templates/` directories.
- Built `motion-engine.ts` (Emil Kowalski / GSAP easing & Bodymovin Lottie JSON generation), upgraded `multi-discipline.ts` across all 13 workflows (Brand Identity, SaaS Workspace, Motion, Social, UX Audit & Remediation, Generative Canvas 2D, Reference Design), and added `autonomous-runner.ts` self-healing quality loop.
- Upgraded `browser-renderer.ts` to capture both Desktop (`1280x800`) and Mobile (`390x844`) live `msedge.exe` screenshots and DOM checks.
- Created DI visual identity (`assets/di-logo.svg`, `assets/di-banner.svg`) and comprehensive documentation (`README.md`, `ARCHITECTURE.md`, `CAPABILITIES.md`).

## 0.2.0 — 2026-11-28
- Unified 835 active local skills + 14 MIT external skills + UI/UX Pro Max CSVs + Knowledge Graph edges + Anti-AI-Slop detector + Figma deep ingestion.

## 0.1.0 — 2026-11-28
- Initial DESIGN INTELLIGENCE (DI) platform, SQLite dual-partition knowledge engine, 25 specialists, production, and WCAG 2.2 evaluation.
