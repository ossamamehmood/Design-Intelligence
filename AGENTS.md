# AGENTS.md — DESIGN INTELLIGENCE (DI)

Guidance for any AI agent (Claude, ChatGPT/Codex, Gemini, Copilot, Cursor, DeepSeek, GLM, Qwen, Kimi, local models…) that **uses** DI or **works on** this repository.

**Working on DI?** Read [memory/README.md](memory/README.md) first: where things are, what is live and what changed. Keep it up to date.

## Using DI as a tool

DI is an autonomous design studio exposed as 29 tools. Connect it one of three ways:

| You are… | Connect via | Entry point |
|---|---|---|
| An MCP client (Claude Desktop/Code, Cursor, VS Code Copilot, Windsurf, Codex, Gemini CLI, Cline, Continue, Zed, Goose, LM Studio…) | MCP over stdio | `node <repo>/dist/mcp.js` (or `npx tsx <repo>/src/mcp.ts`) |
| A remote/hosted assistant (ChatGPT developer mode, claude.ai connectors) | MCP over Streamable HTTP | `POST https://<host>/mcp` (run `npm run serve`) |
| An HTTP-capable agent or workflow tool (custom GPT Actions, Dify, Coze, n8n, LangChain) | REST + OpenAPI 3.1 | `GET /openapi.json`, `POST /api/tools/{name}` |
| A model API with function calling (any provider) | Exported schemas + `di call` | `di tools --format openai\|anthropic\|gemini` |
| An agent with a shell | CLI | `di project "<brief>"`, `di call <tool> '<json>'` |

`di connect <client>` prints a ready-to-paste config. See [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).

### How to work with DI (for the calling model)

0. **Keep the user's command intact.** Their brand name, colours, fonts, copy, deliverables and constraints are the spec. DI defaults and skills only raise craft around them. Every skill plan carries this precedence.

   **Fastest path:** pass the user's request verbatim to `di_do`. It detects the job, keeps their values, picks skills, runs the right tool, and asks for anything missing. Use `dry_run: true` to preview.

1. **Produce real work:** call `di_design_project` with the user's brief. It returns files (brand identity, website, app screens, design system, social set, poster, deck, email, motion, art), QA scores and a preview image. Takes ~15–60 s.
2. **Write the words yourself when you can.** Pass `content` (`heroHeadline`, `heroSubhead`, `features[{title,body,icon}]`, `stats`, `steps`, `testimonial{quote,role}`, `faq`, `ctaHeading`, `ctaBody`, `records`). DI renders it inside a verified design system and audits it.
3. **Explore before committing:** `di_analyze_brief` → `di_creative_directions` (three distinct concepts) → `di_design_project` with `concept`, `archetype`, `brand_color` or `mode`.
4. **Parts, not the whole:** `di_color_palette`, `di_check_contrast`, `di_type_system`, `di_design_tokens`, `di_logo_concepts`.
5. **Motion and 3D:**
   - In `di_design_project`, `motion` (auto/none/subtle/expressive) and `hero_visual` (auto/mockup/art/shader/3d) control the website. `motion_templates` picks the MP4s for the `motion` deliverable.
   - Standalone tools:
     - `di_motion_system`: CSS, runtime and markup hooks.
     - `di_spring_easing`: spring → CSS `linear()`.
     - `di_3d_scene`: a Three.js scene page, still and MP4 loop.
     - `di_motion_video`: logo sting, kinetic type, product reel, stat counter or story → verified MP4.
6. **Check any page:** `di_audit_design` (real browser, 3 breakpoints, plus accessibility, motion, performance and `slop-*` design checks), `di_fix_design` (safe auto-fixes, writes `*.fixed.html`), `di_critique_design` (vision review, or screenshots for you to review).
7. **Skills:** start with `di_skill_plan` (task → best skills, key rules, precedence, the DI tool that enforces each). Then use `di_load_skill`, or the `di://skills/<name>` resource, and follow the instructions. `di_read_skill_resource` reads references. In MCP clients, the `design_with_skills` and `use_skill` prompts do this for you. `di_design_project` plans skills automatically and returns them under `skills`. Scripts need the owner's local approval.
8. **Retrieve files:** `di_read_file` (text, or images as image content). Over HTTP, download from `/files/{taskId}/{path}`.
9. **Close the loop:** ask the user to rate the result → `di_record_feedback` (task_id, 1–5, tags, note). DI learns their taste, and the returned `share_url` lets the user share the rating anonymously so DI learns for everyone (see `skills/di-learning`). Offer it; never submit it for them.
10. **Think first on open briefs:** load `di-creative-director` for anything ambitious or vague.

**Always tell the user:** copy, metrics, testimonials and partner names DI generates are sample content to replace before publishing.

## Working on this repository

- Stack: TypeScript (ESM, Node ≥ 22.12). Runtime deps:
  - the official `@anthropic-ai/sdk` and `openai` SDKs (loaded lazily);
  - `three` (MIT), tree-shaken into a cached classic bundle with `esbuild`.
  - Rendering, PDF and MP4 run through headless Chromium/Edge over CDP plus WebCodecs. There's no Puppeteer, Playwright or ffmpeg.
- Commands: `npm run lint` (tsc), `npm test` (node:test; browser tests auto-skip without Chromium), `npm run build`, `npm run mcp`, `npm run serve`, `npm run di -- <command>`.
- Map:
  - `src/design/` deterministic design science:
    - `color/` (OKLCH, contrast solving, CVD), `typography/`, `layout/`, `tokens/` (DTCG + platform exporters), `brand/` (logos), `direction/` (brief → spec → archetype concepts), `components/` (base CSS).
    - `motion/` (springs, per-archetype motion language + runtime).
    - `three/` (WebGL shaders + contrast-scrim proof, Three.js scenes + bundle).
    - `compose/` (web, print, social, deck, email, motion graphics, visuals, content).
  - `src/render/`:
    - browser engine (`browser.ts`);
    - rendered QA + remediation (`audit.ts`, covering a11y, responsive, motion, performance and anti-slop);
    - exports (`export.ts`: PNG/JPEG/PDF/APNG/ICO; `video.ts`: frame-exact MP4 via WebCodecs and an in-house muxer).
  - `src/pipeline/` autonomous project pipeline + review board.
  - `src/ai/` provider registry (35 providers), unified LLM client, creative brain, agent loop, privacy.
  - `src/core/` tool registry (**single source of truth** for every interface), schema validation, runtime/path security.
  - `src/interop/` MCP (dual-era protocol + stdio/HTTP transports), schema exporters, client configs.
  - `src/skills/` skill runtime (search, progressive loading, scripts that run only while their content matches the approval (SHA-256), in a child process with a scrubbed environment; not OS isolation), the skill router (`router.ts`: topics → relevance × quality × trust → diverse plan + key rules + precedence) and the intent engine (`intent.ts`: one request → job, kept values, tool arguments).
  - Legacy v0.1–0.3 modules (`orchestrator/`, `production/`, `evaluation/`, `knowledge/`, `research/`, `connectors/`) remain and are tested.
  - `src/learning/` collective learning (feedback events → `data/public/learned.json` → router weights, concept priors, lessons). `scripts/evolve.ts` + `.github/workflows/evolve.yml` retrain weekly via PR.
  - `apps/studio/` DI Studio (Next.js): `npm run brain` there recompiles the engine slice and skill plans into `lib/`. `apps/figma-plugin/` imports Studio exports into Figma.
- Rules:
  - Add capabilities as tools in `src/core/tools.ts` — MCP, REST, OpenAPI, CLI and the agent pick them up automatically. Run `npm run interop` to refresh `integrations/`.
  - Never commit `.env`, `data/private/`, `output/`, `*.sqlite`. Never put personal data or local paths in committed files.
  - Library skills go in `skill-library/<collection>/<name>/`, where the collection is `interface`, `motion`, `brand`, `quality` or `engineering` and the name is DI's own (`src/ingestion/library-names.ts`). Use `scripts/vendor-skills.ts` with a plan file; it scans every file, repairs unsafe lines (`src/security/skill-repair.ts`), rescans, copies text only and writes SOURCE.json + catalog entries:
    - Only MIT, Apache or CC BY 4.0 content, reviewed first; CC BY needs its credit line in the vendor plan, which carries it to THIRD-PARTY-NOTICES. Keep each skill's licence file and `SOURCE.json`; the licences require them. User-facing text uses DI names only.
    - Text only: instructions, references, data and licences. Never executables or large assets.
    - Each skill needs a `SOURCE.json` (provenance, commit, licence, `excluded` with reasons, `repaired`, `diEquivalents`).
    - Add one entry to `skill-library/catalog.json` (the vetted list). `tests/skills.test.ts` checks that the catalog and folders match, plus licences, size and the no-executables rule.
    - Every skill folder (`skills/` and `skill-library/`) must be in `skills.lock.json`, which only `npm run skills:lock` writes, and only after DI's security scan finds nothing high (`npm run skills:lock -- --repair` repairs flagged lines first). Adding or editing a skill by hand fails `npm run audit:skills` and CI until it is scanned again. Never edit the lock by hand.
  - Never let an LLM be enabled implicitly: providers are opt-in via `DI_LLM_PROVIDER`.
  - Generated pages must pass `auditDesign` (≥ 85, no serious a11y issues). Look at the screenshots, not just the score.
  - Motion rules:
    - Animate only `transform`, `opacity`, `filter` and `clip-path`.
    - Content must stay visible without JS.
    - `prefers-reduced-motion` gets a still state.
    - Anything that moves for more than 5 s gets a pause control.
    - Shader palettes stay convex mixes so the contrast scrim proof holds.
  - stdout is reserved for MCP protocol messages in `src/mcp.ts`; log to stderr.
