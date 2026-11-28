# Architecture — DESIGN INTELLIGENCE (DI) 0.5

```
                ┌──────────── Interfaces (all generated from src/core/tools.ts) ───────────┐
 Claude/ChatGPT │ MCP stdio · MCP Streamable HTTP · REST /api/tools · OpenAPI 3.1 · CLI      │
 Gemini/DeepSeek│ OpenAI / Anthropic / Gemini function schemas · DI agent loop (any provider) │
 GLM/Qwen/Kimi… └──────────────────────────────┬──────────────────────────────────────────────┘
                                               │ invokeTool(): schema validation, privacy redaction
               ┌───────────────────────────────▼───────────────────────────────┐
               │ Autonomous pipeline (src/pipeline/project.ts)                  │
               │ brief → spec → 3 concepts → design system → content →          │
               │ deliverables → render → audit → remediate → (vision critique)  │
               │ → exports → manifest + review board → learning                 │
               └──────┬───────────────┬──────────────────┬──────────────────────┘
      optional LLM    │               │                  │
  ┌───────────────────▼──┐  ┌─────────▼──────────┐  ┌────▼────────────────────────┐
  │ src/ai: creative brain│  │ src/design: engines │  │ src/render: headless Chromium│
  │ (strategy, art        │  │ color · type ·      │  │ via CDP — audit, remediate,  │
  │ direction, copy,      │  │ layout · tokens ·   │  │ PNG/JPEG/PDF/APNG/ICO export │
  │ vision critique)      │  │ archetypes · logos ·│  └──────────────────────────────┘
  │ 35 providers, 2 wires │  │ compose (web/print/ │
  └───────────────────────┘  │ social/deck/email/  │   ┌─────────────────────────────┐
                             │ motion/art)         │   │ src/skills: skill runtime    │
                             └─────────────────────┘   │ src/knowledge: DI brain      │
                                                       └─────────────────────────────┘
```

## 1. Design engines (`src/design/`) — deterministic, offline

- **Color** (`color/`): OKLCH conversions with chroma-reduction gamut mapping. It builds 11-step tonal scales anchored on the seed, tinted neutrals, and status colors tuned by search so they stay distinguishable under protan, deutan and tritan simulation (Machado 2009).
  - Every text and UI role in the light and dark themes is *solved*, not hoped for: `ensureContrast` moves OKLCH lightness until the WCAG target is met, preserving hue.
  - Accent selection prefers white text on a deeper accent, except for hue families where dark-on-bright is the convention (yellow, lime).
- **Typography** (`typography/`): 24 OFL Google Fonts pairings tagged by personality and industry, with an overuse penalty. Fluid modular scales are emitted as `clamp()` per context (product UI, marketing, editorial, display, document), with optical tracking and leading.
- **Layout** (`layout/`): a 4 px spacing scale, density, radius and shadow personalities, breakpoints, column grids and motion tokens.
- **Direction** (`direction/`): `analyzeBrief` extracts industry, audience (people only), tone, deliverables, color and font hints, mode, WCAG level and RTL. Thirteen archetypes are scored against the spec and learned preferences, and three deliberately distinct concepts are chosen.
- **System** (`system.ts`): turns a concept into one bundle of colors, type and foundations, emitted as CSS custom properties with both themes and `[data-theme]` overrides.
- **Tokens** (`tokens/`): DTCG 2025.10 JSON plus CSS, SCSS, Tailwind v4/v3, SwiftUI, Android XML and Jetpack Compose.
- **Brand** (`brand/logo.ts`): 12 parametric vector marks with concept rationales and wordmark lockups.
- **Compose** (`compose/`): a content model (`PageContent`) with industry copy banks. Section variants (5 hero, 4 feature layouts, stats, steps, testimonial, pricing, FAQ, CTA, footer) build pages: landing, portfolio, product, dashboard, app screens and style guide. Print/fixed formats cover guidelines (A4 landscape), business card (85×55 mm + 3 mm bleed), A3 poster, social sizes, a 16:9 deck, table email and the motion piece. Generative art and charts are seeded SVG.

## 2. Render & QA (`src/render/`)

- `browser.ts` is a zero-dependency CDP client with one browser process and many pages. It handles viewport and media emulation, key input, full-page screenshots, and `printToPDF`.
- `audit.ts` runs an in-page audit:
  - Contrast is computed on composited backgrounds and colors parsed through canvas, which handles `oklch()` and `color-mix()`.
  - It also checks target size, accessible names, images, headings, landmarks, labels and duplicate IDs.
  - Overflow is probed at 390, 820 and 1440 px, including grid-blowout detection.
  - It tests Tab focus visibility, reduced motion (`getAnimations`), runtime and network errors, and type, color and spacing consistency.
  - **Motion hygiene:** it flags layout-property keyframes and transitions, `transition: all`, and endless motion or live WebGL without a pause control (WCAG 2.2.2).
  - **Performance:** LCP, CLS and long tasks come from observers injected before page scripts and are read at first paint. Gzip weight is measured from what the DOM references.
  - **Anti-slop:** gradient and glass overuse, centred-everything, emoji icons, weak hierarchy, monotonous rhythm, mixed icon weights and placeholder copy.
  - **Scrim proof:** the contrast bound over animated backgrounds is re-derived from the live palette, grain and scrim opacity.
  - Captures call `settle()`, which waits for WebGL first frames, count-ups and finite animations, so screenshots show the final design.
- Issues carry fix hints, and `buildRemediation` converts them into an idempotent `<style id="di-qa-fixes">` patch plus HTML edits.
- `export.ts` produces:
  - PNG/JPEG at any size, scale or transparency, with print-media previews.
  - PDF using the CSS `@page` size.
  - APNG motion, captured by deterministic Web Animations seeking and assembled chunk by chunk with no pixel decoding.
  - ICO (PNG-in-ICO).
  - Review captures for vision models.
- `video.ts` exports frame-exact MP4.
  1. Each frame seeks every Web Animation and calls `window.__diRenderAt(t)` for WebGL/3D.
  2. The frame is captured as JPEG and encoded in the same tab with WebCodecs (H.264/AVCC; back-pressure on `dequeue`).
  3. An in-house faststart muxer writes the file: ftyp, moov, then mdat.
  4. A `<video>` element plays it back to verify duration and size.

## 2b. Motion & 3D (`src/design/motion/`, `src/design/three/`)

- `springs.ts`: analytic damped springs → CSS `linear()` (RDP-simplified), with settling time, overshoot and a bezier fallback.
- `motion-system.ts`: 13 archetype motion profiles × 4 intensities → CSS plus a ~6 KB runtime. It covers reveals, split text, count-up, chart draw, pointer physics, marquee, theme View Transitions and the site-wide pause control.
- `shaders.ts`: 7 GLSL ES 1.00 shaders over a shared prelude, and a classic-script runtime (WebGL2→1, caps, throttling, off-screen pausing, `__diPending` first-frame readiness, `__diRenderAt`). It also holds `scrimAlphaFor` and `worstContrastOverScrim`, which bound contrast per channel in encoded sRGB.
- `scenes.ts`: 6 Three.js presets and `ensureThreeBundle`, which runs an esbuild tree-shake into a cached IIFE (`window.DI3`) resolved from DI's own install. Its runtime lazy-loads near the viewport and handles DPR caps, pausing and failure fallbacks.

## 3. Pipeline (`src/pipeline/`)

`runDesignProject` orchestrates everything:
- **Hero plan:** `planHeroVisual` chooses the hero from the archetype, industry, brief keywords and overrides. If three.js can't be bundled, it falls back to a shader.
- **Assets:** it ships only the runtimes a page uses (`app.js`, `shader-bg.js`, `scene3d.js` + vendor bundle).
- **QA loop:** each page is rendered and audited in a loop (audit → remediate → re-audit, at most 2 iterations).
- **Exports:** PDFs, PNGs, icons, and MP4 motion graphics with posters.
- **Outputs:** `manifest.json`, `README.md`, `review.html` (videos with controls, never autoplay) and `review.png`, then a `project_specific` learning entry.

With an LLM brain it adds four steps: `refineSpec`, `artDirect`, `writeCopy` (anti-slop gate plus one rewrite), and `critique`. Critique patches are restricted to known classes and safe properties, and are reverted if QA regresses.

## 4. AI layer (`src/ai/`)

- `providers.ts` holds 35 providers across two wire protocols plus `custom`. LLM use is opt-in via `DI_LLM_PROVIDER`, and `auto` only considers keys that exist solely for inference.
- `llm.ts` is one client over the official Anthropic and OpenAI SDKs, loaded lazily. It handles tools, vision and robust JSON (`completeJson` with validate-and-retry), and discovers models via `/models` with a 7-day cache.
  - **Claude:** `claude-opus-5-5` by default, effort `high`, and server-side refusal fallbacks on supported first-party models. Assistant content is replayed verbatim, and tool results are grouped into one user turn.
  - **OpenAI-compatible:** `reasoning_content` is replayed for thinking-mode providers. JSON mode is used where supported, and the request is retried without it if the provider rejects it.
- `brain.ts` implements `CreativeBrain`. Outputs are validated against DI's vocabularies (industries, tones, deliverables, icons, CSS property allow-list).
- `agent.ts` is the provider-agnostic tool loop over the registry, with compact JSON tool results.
- `privacy.ts` redacts secret patterns, secret-named environment values and the home directory, and gates private context.

## 5. Interop (`src/core/`, `src/interop/`)

- `core/tools.ts` defines 28 tools: name, title, rich description, JSON Schema, MCP annotations, `localOnly` flag and handler. `core/invoke.ts` validates input, runs the handler, redacts the result and converts it per transport. `core/runtime.ts` provides lazy services and `safePath`, which confines access to the allowed roots and resolves symlinks.
- `interop/mcp.ts` is the dual-era MCP core:
  - Modern requests are stateless: `_meta` versioning, `server/discover`, `resultType`, `ttlMs`/`cacheScope`, and errors -32022, -32020 and -32602.
  - Legacy clients get `initialize`, `ping` and plain results.
  - It also serves tools, resources and templates, prompts and progress notifications.
- `interop/mcp-transports.ts` provides the two transports. stdio reserves stdout for protocol messages and handles batches and cancellation. Streamable HTTP is POST only (GET/DELETE return 405, notifications 202), validates Origin, checks header consistency, and streams progress over SSE.
- `interop/schemas.ts` exports the registry as OpenAI, Anthropic, Gemini and MCP schemas and as OpenAPI 3.1. `interop/clients.ts` generates configs for 20 clients.
- `server.ts` serves Studio, REST, OpenAPI, MCP and files on one port. It binds 127.0.0.1 by default, requires a token for non-loopback binds, confines files, and limits the body to 2 MB.

## 6. Knowledge & skills

- `knowledge/` is the dual-partition SQLite brain: public (`global`, `technical`) and private (`personal`, `previous_projects`, `client`, `project_specific`, `experimental`). It uses BM25-style retrieval, versioned entries and graph edges. `preferences.ts` turns ratings into an EMA over archetype, font pairing and hue weights, which steers future concepts.
- `skills/runtime.ts` provides full-text skill search (BM25 over ingested bodies plus name matching, weighted by a deterministic quality score), progressive loading (with provenance for vendored skills), and resource reads confined to the skill folder. It classifies executability honestly. Scripts run only after local approval, in a temp dir with a stripped environment and a 60 s timeout, and never for remote callers unless explicitly allowed.
- `skills/intent.ts` turns one free-text request into an action.
  - It scores the request against weighted rules after removing paths and URLs, and treats a deliverable as context unless the user asks for it.
  - It extracts values verbatim: colours (hex or named), dark/light, motion level, hero visual, labelled copy, target files, the video template, the 3D scene and AAA.
  - It builds the target tool's arguments and reports anything missing.
  - `di_do` validates and runs that tool through the same handler layer, with skill topics pinned per job.
- `skills/router.ts` turns a task into a skill plan.
  - Topic detection → per-topic search → relevance × quality × trust (DI 1.6, vetted 1.35, local 1.0).
  - Diversity: no more than two skills per pack, and each topic gets its best skill first.
  - Key-rule extraction comes from principle and checklist sections.
  - The DI check that enforces each topic is named.
  - The plan carries a fixed precedence (the user's command first) and a guidance block. Rules are injected only from DI and vetted packs.
  - It feeds `di_design_project` (brain prompts, manifest, review board), `di_skill_plan`, the MCP prompts `design_with_skills` / `use_skill`, skill resources and completions.

## 7. Legacy (v0.1–0.3)

The orchestrator, 25 specialists, 13 workflow templates, the regex evaluator, the research registry, the brand-systems database, the Figma connector and brain sync all remain, keep their CLI commands and API routes, and are still covered by the original tests.
