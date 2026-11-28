<p align="center">
  <img src="./assets/di-banner.svg" alt="DESIGN INTELLIGENCE (DI)" width="100%" />
</p>

# DESIGN INTELLIGENCE (DI)

**An autonomous design studio any AI can use.** Give it a brief; it researches, proposes three directions, builds a verified design system and produces real, finished files. Every page is rendered in a real browser, audited for accessibility and craft, and automatically fixed before you see it.

It works with Claude, ChatGPT, Gemini, Copilot, Cursor, Codex, DeepSeek, GLM, Qwen, Kimi, Mistral, Grok, Llama/Ollama and anything else that speaks MCP, HTTP or function calling. It also works with no AI at all: the deterministic engine sets a quality floor, and a model raises the ceiling.

```bash
npm install && npm run build
npx tsx src/cli.ts project "Pulse — an AI bookkeeping assistant for freelancers. Brand identity, landing page, social campaign and pitch deck. Trustworthy, modern."
```

About 25 seconds later, `output/<taskId>/` contains:

- **Brand identity:** a logo system (four concept marks, a color/mono/reversed suite, horizontal and stacked lockups), a brand-guidelines PDF, a business-card PDF with bleed, and a favicon/app-icon set (ICO + PNG + manifest).
- **Website:** the landing page plus a living style guide, each audited at 390, 820 and 1440 px. Pages ship with a per-brand motion language, and the hero can be a live WebGL shader or a real-time Three.js 3D scene.
- **Design tokens:** W3C DTCG 2025.10 JSON, CSS, SCSS, Tailwind v4 and v3, SwiftUI, Android XML (light and night) and Jetpack Compose.
- **Campaign assets:** a social set of seven platform-exact PNGs and a 16:9 pitch deck PDF.
- **`review.html`:** a client-ready board comparing the three directions, with every deliverable, its QA scores and next steps.

## What it designs

| Discipline | Deliverables |
|---|---|
| Brand & identity | Logo concepts, mark suite, lockups, guidelines PDF, business card, favicons/app icons |
| Web & product | Landing pages, portfolios, e-commerce product pages, dashboards (dark/light), mobile app screens, each with a per-brand motion language |
| Motion & 3D for the web | Springs compiled to CSS `linear()`, scroll reveals, split-text headlines, count-ups, chart draw-ons, magnetic CTAs, parallax, a pausable marquee, View Transitions; 7 live WebGL shader backgrounds; 6 real-time Three.js scenes (orb, glass knot, particles, globe, device, shapes) |
| Design systems | OKLCH color system (light + dark, contrast-solved, CVD-checked), fluid type scale, spacing/radius/motion tokens, component CSS, living style guide, multi-platform token export |
| Marketing & print | Social media sets (feed, portrait, story, link preview, banner), A3 poster PDF, 16:9 deck PDF, responsive HTML email |
| Motion graphics & art | Verified H.264 MP4s with poster frames: logo sting, kinetic type, product reel, stat counter and 9:16 story. Also brand loaders, a Lottie badge, and seeded generative art (SVG + PNG) |
| Quality | Rendered audit: WCAG (computed contrast, proven contrast over animated backgrounds, 2.5.8, names, structure, focus, pause controls, reduced motion), responsive overflow, motion hygiene, performance (LCP, CLS, long tasks, gzip weight) and visual anti-slop. Includes auto-remediation and an AI vision critique |

Directions come from 13 creative archetypes and 24 license-safe (SIL OFL) font pairings. DI scores them against the brief and against your own feedback (`di feedback <taskId> 5 "loved the type"`).

### Motion and 3D, built to production standards

- **Choreography per archetype.** Editorial brands get line-by-line headline reveals and parallax. Dark tech gets blur-up reveals, spotlight cards and magnetic buttons. Civic and data products stay calm.
- **Physics, not guesses.** Springs are solved analytically and compiled to CSS `linear()`, with a cubic-bezier fallback.
- **Fast by construction.**
  - Animations use only compositor-friendly properties.
  - three.js is tree-shaken into one ~140 KB-gzip classic script, lazy-loaded near the viewport.
  - Resolution is capped, and rendering pauses off-screen and in background tabs.
- **Accessible by construction.**
  - Everything works without JS.
  - `prefers-reduced-motion` gets still frames.
  - Every live visual or marquee has a pause control (WCAG 2.2.2), remembered across pages.
  - Text over an animated shader is **guaranteed** readable: the scrim opacity is solved from the shader's palette bound, and QA re-verifies it on the live page.
- **Video without ffmpeg.** Frames are captured deterministically and encoded with WebCodecs into a faststart MP4. DI then plays the file back to verify it.

## Use it from any AI

| | |
|---|---|
| **MCP** (stdio + Streamable HTTP, protocol 2026-07-28 and 2024–2025 versions) | Claude Desktop/Code/claude.ai, ChatGPT developer mode, Codex, Copilot, Cursor, Windsurf, Gemini CLI, Cline, Continue, Zed, Goose, LM Studio… |
| **REST + OpenAPI 3.1** | Custom GPT Actions, Dify, Coze, n8n, Zapier, LangChain |
| **Function-calling schemas** | OpenAI-compatible (most providers), Anthropic, Gemini — `di tools --format …` |
| **DI's own agent** | `di agent "<goal>"` driven by any of 35 providers (`DI_LLM_PROVIDER=deepseek`, `zai`, `qwen`, `moonshot`, `anthropic`, `openai`, `google`, `ollama`, `custom`…) |
| **Agent files** | `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, Copilot/Cursor rules, `llms.txt`, `skills/design-intelligence/SKILL.md` |

`di connect <client>` prints a ready-to-paste config. Full guide: **[docs/INTEGRATIONS.md](docs/INTEGRATIONS.md)**.

## Commands

```bash
di project "<brief>" [--deliverables a,b] [--color #hex] [--mode dark] [--archetype id] [--critique]
           [--motion auto|none|subtle|expressive] [--hero auto|mockup|art|shader|3d] [--motion-templates logo-sting,social-story]
di call di_3d_scene '{"scene":"globe","brand_color":"#0F766E","video":true}'   # standalone 3D scene + still + MP4
di call di_motion_video '{"brief":"…","template":"kinetic-type"}'              # any motion template → verified MP4
di agent "<goal>" --provider deepseek          # any LLM drives DI's tools
di call <tool> '<json>'                        # run any tool directly
di mcp | di serve                              # MCP stdio | Studio + REST + OpenAPI + MCP over HTTP
di tools --format openai|anthropic|gemini|mcp|openapi
di connect claude-desktop|cursor|vscode|codex|gemini-cli|chatgpt|…
di llm providers | di llm test --provider qwen
di skills search "<q>" | load <name> | doctor | approve <name>
di feedback <taskId> <1-5> "<note>"
di doctor
```

(`di` is `npx tsx src/cli.ts` in a checkout, or `node dist/cli.js` after `npm run build`.)

## Skills

DI ships its own skill packs in [`skills/`](skills): `design-intelligence`, `di-motion-design`, `di-web-3d` and `di-anti-slop-design`.

It also bundles 45 vetted third-party design skills in [`external-skills/`](external-skills):
- Anthropic's `frontend-design`
- Impeccable
- Hallmark
- Taste Skill
- Uizze's anti-UI-slop pack
- Emil Kowalski's 20 design-engineering and animation skills
- Vercel's Web Interface Guidelines
- jakubkrehel's `better-*` skills
- GreenSock's GSAP skills
- Google's Stitch skills

Each is pinned to an upstream commit, ships with its licence, and records in `SOURCE.json` what was left out (executable tooling and demo assets) and which DI tool to use instead.

DI also indexes your local agent-skill libraries (1,773 skills on this machine in total), ranks every skill with a deterministic quality score, and makes each one usable by any agent. Agents can full-text search them (`di_search_skills`), load a skill's complete SKILL.md progressively along with its resources (`di_load_skill`, `di_read_skill_resource`), and see each skill's honest executability:

- **native:** DI implements it directly.
- **instructional:** the agent follows the SKILL.md.
- **scripted:** scripts run only after you approve them locally, in a sandbox with no API keys.
- **external:** needs another app, such as Figma or Unity.

## Quality, privacy and honesty

- Nothing ships unrendered. QA measures what users actually see, then fixes it: hue-preserving contrast corrections, 44 px targets, grid blowouts, focus states, reduced motion. Anything it can't fix safely is reported as a human follow-up.
- Private by default:
  - The server binds to 127.0.0.1 and refuses to listen on a network address without a token.
  - Over HTTP, DI never returns private knowledge (your profile, past projects or client data), and file access is confined to the output folder.
  - Secrets and home-directory paths are redacted from everything sent to a model.
  - An LLM is used only when you opt in.
- DI generates copy, metrics and testimonials as sample content and labels them that way.
- Known limits are in [CAPABILITIES.md](CAPABILITIES.md): photography and raster illustration need an external image model, wordmark text must be outlined before trademark filing, print PDFs are RGB, MP4s are silent and need a Chromium-based browser with WebCodecs, and WebGL timings measured on software GPUs are indicative only.

## Documentation

[AGENTS.md](AGENTS.md) · [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [CAPABILITIES.md](CAPABILITIES.md) · [SECURITY.md](SECURITY.md) · [RESEARCH.md](RESEARCH.md) · [CHANGELOG.md](CHANGELOG.md)
