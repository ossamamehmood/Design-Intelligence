<p align="center">
  <img src="./assets/di-banner.svg" alt="DESIGN INTELLIGENCE — the autonomous design studio any AI can use" width="100%" />
</p>

<p align="center">
  <b>Brief in. Finished, verified design out.</b><br />
  Brand identities, websites with motion and real-time 3D, apps, design systems, social, print, decks and video:<br />
  rendered in a real browser, audited, and fixed before you see them. It works with any AI, or none.
</p>

<p align="center">
  <img alt="version" src="https://img.shields.io/badge/version-2.0.0-5A5CFF?style=flat-square" />
  <img alt="node" src="https://img.shields.io/badge/node-%E2%89%A522.12-1F2937?style=flat-square" />
  <img alt="MCP" src="https://img.shields.io/badge/MCP-2026--07--28%20%2B%20legacy-1F2937?style=flat-square" />
  <img alt="tools" src="https://img.shields.io/badge/tools-28-1F2937?style=flat-square" />
  <img alt="skills" src="https://img.shields.io/badge/skills-661%20vetted-1F2937?style=flat-square" />
  <img alt="tests" src="https://img.shields.io/badge/tests-171%20passing-0F766E?style=flat-square" />
</p>

<p align="center">
  <a href="https://di-studio.vercel.app">Website</a> ·
  <a href="#the-launch-film">Film</a> ·
  <a href="#di-studio-the-web-app">DI Studio</a> ·
  <a href="#brand-pack">Brand</a> ·
  <a href="#type-one-thing">Type one thing</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#use-it-from-any-ai">Use it from any AI</a> ·
  <a href="#skills-the-intelligence-layer">Skills</a> ·
  <a href="#recipes">Recipes</a> ·
  <a href="#tools">Tools</a> ·
  <a href="#configuration">Configuration</a> ·
  <a href="SECURITY.md">Security</a>
</p>

<p align="center">
  <a href="https://di-studio.vercel.app/#film"><img src="./assets/di-film-highlight.webp" alt="Highlights from the Design Intelligence launch film. Click to watch the full 47 seconds with sound." width="100%" /></a>
  <br /><sub>47 seconds, voiced and scored. Made in code with DI's own skills. <a href="https://di-studio.vercel.app/#film">Watch it with sound</a> or grab the <a href="apps/studio/public/film/launch-film.mp4">MP4</a>.</sub>
</p>

---

## Why DI

- **Finished files, not suggestions.** You get the logo suite, the website, the PDF guidelines, the MP4 and the token package, ready to use.
- **Verified, not vibes.** Every page is rendered at 390, 820 and 1440 px. It's audited for accessibility (WCAG 2.2), layout, motion, performance and template clichés, then auto-fixed. You get the scores.
- **Type one thing.** Say what you want in plain words. DI works out the job, keeps every value you typed, picks the skills and runs the right tool.
- **Your command stays intact.** Your brand name, colours, fonts, copy and constraints come first. DI's defaults and skills raise the craft around them, never over them.
- **Smart skills.** A router picks the best of 1,803 indexed skills for each request. Bundled in the repo: DI's 23 packs plus 661 vetted skills from Anthropic, Impeccable, Hallmark, Taste, UI UX Pro Max, Uizze, Emil Kowalski, Vercel, Google Stitch, Open Design, GreenSock, three.js, Addy Osmani and others. Their guidance steers the work, and DI's own checks enforce it.
- **Any AI, or none.** Use it from Claude, ChatGPT, Gemini, Copilot, Cursor, Codex, DeepSeek, GLM, Qwen, Kimi, Mistral, Llama and others, over MCP, REST/OpenAPI or function calling. With no model at all, the deterministic engine still delivers.

## Quick start

**One line** (clones DI, installs it, links its skill packs into Claude Code, Codex, Gemini and generic agent folders, and registers the MCP server with Claude Code):

```bash
curl -fsSL https://raw.githubusercontent.com/ossamamehmood/Design-Intelligence/main/scripts/install.sh | bash
```

Prefer to read a script before it runs? `curl -fsSLo di-install.sh <same URL>`, open it, then `bash di-install.sh`. It only clones the repo, runs `npm install`, links skill folders and registers the MCP server.

Claude Code plugin: `/plugin marketplace add ossamamehmood/Design-Intelligence`, then `/plugin install design-intelligence`. Skills only, for any agent: `npx skills add ossamamehmood/Design-Intelligence`.

**Or by hand:**

**You need:** Node.js ≥ 22.12, plus Chrome, Edge or Chromium for rendering, PDF and MP4. A model API key is optional.

```bash
git clone https://github.com/ossamamehmood/Design-Intelligence.git && cd Design-Intelligence
npm install
npx tsx src/cli.ts doctor        # checks browser, skills and the MCP server
npx tsx src/cli.ts project "Pulse — an AI bookkeeping assistant for freelancers. Brand identity, landing page and pitch deck. Trustworthy, modern."
```

About 30 seconds later, open **`output/<taskId>/review.html`**. That's a client-ready board with three directions explored, every deliverable, QA scores, the skills that shaped the work, and next steps.

<details>
<summary><b>What's in the output folder</b></summary>

| Folder | Contents |
|---|---|
| `index.html`, `portfolio.html`, `product.html`, `dashboard.html`, `app-*.html` | Responsive pages with the brand's motion language and an optional live-shader or 3D hero, audited at 3 breakpoints |
| `brand/` | Four logo concepts, a colour/mono/reversed mark suite, lockups, a guidelines PDF, a business card with bleed, and favicons and app icons |
| `tokens/` | W3C DTCG 2025.10 JSON, CSS, SCSS, Tailwind v4/v3, SwiftUI, Android XML and Jetpack Compose |
| `social/`, `print/`, `deck/`, `email/` | Seven platform-exact social PNGs, an A3 poster PDF, a 16:9 deck PDF and a responsive HTML email |
| `motion/` | Verified H.264 MP4s (logo sting, kinetic type, product reel, stat counter, 9:16 story) with posters, brand loaders and a Lottie badge |
| `screens/`, `review.html`, `manifest.json` | Screenshots, the review board, and a machine-readable record of everything, including QA and applied skills |

</details>

## DI Studio: the web app

[`apps/studio`](apps/studio) is a Stitch / Figma AI style studio built on the same brain. Describe a landing page, app screen, dashboard, mobile flow, poster, social post, carousel, story, pitch deck, brand identity, logo set, email, design system or motion piece, and DI Studio:

- decides the direction and solves the tokens with DI's engine, then writes the design with **your best AI model** inside that system, guided by the skills DI's router picked for that format;
- takes **any key, free or paid** (Anthropic, OpenAI, Gemini, Grok, DeepSeek, Kimi, GLM, Qwen, Mistral, Groq, Cerebras, OpenRouter, Together, Fireworks, GitHub Models, Hugging Face, NVIDIA, SambaNova, Perplexity, or any OpenAI-compatible/local endpoint), detects the provider, ranks its models, and **rotates automatically** on rate limits, empty credit or outages;
- **designs like an agent, not a template filler**: the model invents the layout for each brief, working from a DESIGN.md reference DI matches to the direction (155 of them, from [awesome-design-md](https://github.com/VoltAgent/awesome-design-md), [weft](https://github.com/Donald-Edinam/weft) and [awesome-claude-design](https://github.com/rohitg00/awesome-claude-design), including remixes that cross two looks on purpose, see [`data/design-refs`](data/design-refs/NOTICE.md)) plus the skills for the format. Say "like Linear" or "Stripe style" in the brief and it follows that look for your own brand. You watch the page build live in the preview as the model writes it;
- **checks its own work**: once a design renders, DI audits it in the browser (text colliding or cut off, a crashing script, sideways scroll, dates or prices the brief never gave) and sends the model back to fix what broke, before you have to ask. A safety net makes sure nothing stays invisible if a model's script fails, and photos are generated from the model's own descriptions;
- keeps the theme panel live on every design: light/dark, accent, gradient fill, corners and fonts swap DI's tokens under the model's page without another model call. If every free model is busy, DI's own composer still lays out the brief so a job never ends empty;
- explores **3 directions in parallel**, then refines by chat, quick actions or inline text editing, with a live quality audit and one-click fixes;
- **select and change one part**: click any heading, card, photo or section and say what should change. Only that element is redesigned (in seconds, on free models) and the rest of the page stays exactly as it was. Select a photo to **remove its background** with free BiRefNet Spaces;
- exports to **Figma** (native layers, plus the plugin in [`apps/figma-plugin`](apps/figma-plugin)), **PowerPoint** (editable slides that also open in Keynote and Google Slides), Photoshop and Illustrator scripts, PNG/JPEG, PDF, SVG, HTML, **React**, and tokens (CSS, DTCG, Tailwind v4).

Keys stay in the user's browser and designs run in a sandbox that can't read them. Run it with `cd apps/studio && npm install && npm run dev`; deploy on Vercel with Root Directory `apps/studio`. See [apps/studio/README.md](apps/studio/README.md).

## The launch film

The film at the top was built the way the [`di-launch-film`](skills/di-launch-film) and [`di-remotion-video`](skills/di-remotion-video) skills teach, and the whole project lives in [`video/`](video):

1. **Voice first.** Eight lines in [`video/vo/script.json`](video/vo/script.json) go through Kokoro, a free open TTS model that runs on the CPU (`npm run voice`). Every cut is timed to the words in [`video/timeline.json`](video/timeline.json).
2. **Score in code.** [`video/audio/soundtrack.py`](video/audio/soundtrack.py) synthesises the music and sound design with numpy, ducks it under the voice and masters to -14 LUFS (`npm run audio`).
3. **Picture in React.** Seven scenes in [`video/src`](video/src) play out on one design canvas. A cold open of finished pages collapses into an empty canvas, a cursor opens into the DI mark, and a real brief is typed. Direction, grid and wireframe appear, then the real Kiln page renders and gets checked at 1440, 820 and 390 px. The theme flips to light for everything else DI makes, and the film closes back on the cursor. Every artboard is real DI output, and the film carries no dates, links or model names, so it stays accurate. `npm run render` writes a 1080p H.264 file.

Any AI can do the same through DI's skill tools:

```js
di_load_skill({ name: "di-remotion-video" })
di_run_skill_script({ name: "di-remotion-video", script: "voiceover.py" })
```

> Remotion is free for individuals and companies of up to 3 people. Larger companies need a [Remotion company licence](https://www.remotion.dev/license). The Kokoro voice model is Apache-2.0, and the soundtrack code is part of this repo under its own licence.

## Brand pack

Everything DI looks like is in [`assets/brand`](assets/brand) and on the live [brand page](https://di-studio.vercel.app/brand):

| Asset | Files |
|---|---|
| The mark | `di-mark.svg` (app tile), `di-mark-glyph.svg`, `di-mark-glyph-light.svg`, `di-mark-white.svg`, `di-mark-ink.svg`, `favicon.svg`, app icons at 180, 192 and 512 px |
| Wordmark and lockups | `di-wordmark-{dark,light}.svg`, `di-lockup-{dark,light}.svg`, `di-lockup-stacked-{dark,light}.svg` |
| Colour and type tokens, light and dark | `tokens.json`, `tokens.css` |
| Social card | `og.png` (1200 x 630) |

The mark is a square and a half circle with a gap between them. The square is design, the half circle is intelligence, together they read as a D, and the gap is the I: the text cursor where every brief begins. The site and the Studio run in light and dark. Neutrals do most of the work, indigo (`#7577FF` dark, `#4446E8` light) means you can click it, aqua means a check passed and magenta marks measurements. The aqua to indigo to magenta gradient (`#02FEDC`, `#5A5CFF`, `#F502FD`) only ever fills the half circle and one signature moment per view. Type is Host Grotesk for display and body, Geist Mono for labels and code. [`scripts/brand/build_brand.py`](scripts/brand/build_brand.py) regenerates the SVGs and tokens, and [`scripts/brand/render_png.mjs`](scripts/brand/render_png.mjs) renders the icons and the social card.

## Type one thing

You don't need to know DI's tools. Say what you want, and DI handles the rest:
1. Detects the job.
2. Keeps every value you typed (colours, headlines, files, dark/light, motion level, 3D or shader hero).
3. Picks the best skills for that job.
4. Runs the right tool, and asks for anything essential that's missing (like which page to fix) instead of guessing.

```bash
npx tsx src/cli.ts "landing page for Northwind, a freight platform. teal, dark, 3D globe hero. headline: Every container, one clear view."
npx tsx src/cli.ts "make site/pricing.html less generic"
npx tsx src/cli.ts "a 9:16 launch story video, brand color #E11D48"
npx tsx src/cli.ts "colour palette for a calm wellness app, sage"
npx tsx src/cli.ts do "font pairing for an editorial food magazine" --dry-run   # show the plan only
```

| You say… | DI does | With skills such as |
|---|---|---|
| "landing page / brand identity / app / deck for …" | `di_design_project`: full project, audited | DI web-3D · Taste · frontend-design · copywriting |
| "make page.html less generic / fix / polish" | `di_fix_design`: audit, then auto-fix | DI anti-slop · Impeccable · interface-review |
| "audit / check … for WCAG" | `di_audit_design`: rendered QA | accessibility · web-quality-audit · Vercel guidelines |
| "a story / reel / logo sting video" | `di_motion_video`: verified MP4 | DI motion · choreograph · better-motion |
| "a 3D orb / globe scene" | `di_3d_scene`: page, still, MP4 loop | DI web-3D · threejs-shaders · threejs-fundamentals |
| "palette / font pairing / tokens / logo" | `di_color_palette` · `di_type_system` · `di_design_tokens` · `di_logo_concepts` | better-colors · theme-factory · better-typography |
| "a bouncy spring / smoother animations" | `di_spring_easing` · `di_motion_system` | DI motion · review-animations · better-motion |
| "which skills for …" | `di_skill_plan` | the best skills, with key rules |

In any AI, use the `di_do` tool or the **design** MCP prompt with your words. On the first run above, DI kept the headline verbatim, the teal and the 3D globe, scored 99/100 in QA and finished in 18 seconds.

## How it works

```mermaid
flowchart LR
  A([Your request<br/>one line]) --> B[Understand<br/>job · values you typed · industry · tone]
  B --> C[Skill plan<br/>best skills + precedence]
  C --> D[3 directions<br/>13 archetypes]
  D --> E[Verified system<br/>OKLCH colour · type · motion]
  E --> F[Compose<br/>web · brand · print · video · 3D]
  F --> G[Render & audit<br/>390 · 820 · 1440 px]
  G -- issues --> H[Auto-fix]
  H --> G
  G --> I([Exports + review board])
  I -. your rating .-> J[(Taste model)]
  J -.-> D
```

The deterministic engine sets the quality floor. An optional LLM (any of 35 providers) raises the ceiling: it refines the strategy, art-directs and writes copy, and runs a vision critique whose patches are kept only if QA doesn't drop.

## What it designs

| Discipline | Deliverables |
|---|---|
| Brand & identity | Logo concepts, mark suite, lockups, a guidelines PDF, a business card, favicons and app icons |
| Web & product | Landing pages, portfolios, e-commerce product pages, dark/light dashboards and mobile app screens, each with a per-brand motion language |
| Motion & 3D for the web | Springs compiled to CSS `linear()`, scroll reveals, split-text headlines, count-ups, chart draw-ons, magnetic CTAs, parallax, View Transitions; 7 live WebGL shaders; 6 real-time Three.js scenes |
| Design systems | An OKLCH colour system (light and dark, contrast-solved, CVD-checked), a fluid type scale, spacing, radius and motion tokens, a living style guide, and exports for 7 platforms |
| Marketing & print | Social sets, an A3 poster PDF, a 16:9 deck PDF and a responsive HTML email |
| Motion graphics & art | Verified H.264 MP4s with posters, brand loaders, a Lottie badge, and seeded generative art |
| Quality | Rendered audits (WCAG, responsive, motion, performance, anti-slop) with auto-fix and an AI vision critique |

## Use it from any AI

| Your AI | How it connects | Set up with |
|---|---|---|
| Claude Code / Desktop, Cursor, VS Code Copilot, Windsurf, Codex, Gemini CLI, Cline, Continue, Zed, Goose, LM Studio, OpenCode | MCP over stdio | `di connect <client>` |
| ChatGPT (developer mode), claude.ai connectors | MCP over Streamable HTTP | `di serve` + an HTTPS tunnel + `DI_API_TOKEN` |
| Custom GPT Actions, Dify, Coze, n8n, Zapier, LangChain | REST + OpenAPI 3.1 (27 operations) | `https://<host>/openapi.json` |
| Any model with function calling | OpenAI, Anthropic and Gemini tool schemas | `di tools --format openai\|anthropic\|gemini` |
| DeepSeek, GLM, Qwen, Kimi, Mistral, Llama… driving DI | DI's own agent loop | `di agent "<goal>" --provider deepseek` |
| Anything with a shell | CLI, JSON out | `di call <tool> @input.json` |

<details>
<summary><b>Claude Code</b>: one command, available in every project</summary>

```bash
claude mcp add design-intelligence --scope user -- npx tsx <repo>/src/mcp.ts
# or, after `npm run build`:
claude mcp add design-intelligence --scope user -- node <repo>/dist/mcp.js
```

</details>

<details>
<summary><b>Claude Desktop, Cursor, VS Code, Windsurf</b>: JSON config</summary>

Run `di connect claude-desktop` (or `cursor`, `vscode`, `windsurf` …) to print the exact block with your paths:

```json
{
  "mcpServers": {
    "design-intelligence": { "command": "node", "args": ["<repo>/dist/mcp.js"] }
  }
}
```

</details>

<details>
<summary><b>ChatGPT</b>: remote MCP connector</summary>

1. Set a long random token: `DI_API_TOKEN=<40+ random characters>`.
2. Start DI with `npm run serve`. It listens on `127.0.0.1:4173`.
3. Expose it with a tunnel you trust, for example `cloudflared tunnel --url http://127.0.0.1:4173`.
4. Open ChatGPT → Settings → Apps & Connectors → Advanced → Developer mode → Create connector.
   - URL: `https://<tunnel-host>/t/<token>/mcp`
   - Authentication: none (the token is in the URL)

Anyone with that URL can use your DI while the tunnel runs. Keep the token secret and stop the tunnel when you're done. Private knowledge is never served over HTTP.

</details>

<details>
<summary><b>Let any LLM drive DI</b>: 35 providers, opt-in</summary>

```bash
DI_LLM_PROVIDER=deepseek DEEPSEEK_API_KEY=sk-... npx tsx src/cli.ts agent "Design a calm landing page for a sleep clinic"
npx tsx src/cli.ts llm providers   # anthropic, openai, google, deepseek, zai, qwen, moonshot, mistral, ollama, custom …
```

</details>

Inside any AI, ask naturally ("design a landing page for…", "audit this page", "animate our onboarding"), or pass your words to `di_do`. DI's MCP instructions tell the model to keep your request intact and to start with the right skills.

## Skills: the intelligence layer

DI connects 1,803 skills to its pipeline and makes every one usable from any AI. DI's 23 packs and 661 vetted skills ship inside the repo, so a fresh clone has them all.

| Tier | What it is | Trust |
|---|---|---|
| **DI packs** ([`skills/`](skills), 23) | `design-intelligence`, `di-creative-director`, `di-ad-creative`, `di-logo-design`, `di-copywriting`, `di-landing-pages`, `di-react-motion-kit`, `di-react-animation`, `di-vercel-grade-ui`, `di-launch-film`, `di-remotion-video`, `di-motion-design`, `di-anti-slop-design` and 10 more | Written for DI; their rules are injected into prompts |
| **Vetted packs** ([`external-skills/`](external-skills), 661, listed in [`catalog.json`](external-skills/catalog.json)) | See the table below | Reviewed, commit-pinned, licensed, text only; rules are injected |
| **Your library** (`~/.agents/skills`, `DI_SKILLS_DIR`) | Every skill on your machine | Security-scanned. Suggested by name only, never injected unreviewed |

<details>
<summary><b>The vetted skills, by source (highlights)</b></summary>

| Source | Skills | Licence |
|---|---|---|
| Anthropic | `frontend-design`, `canvas-design`, `algorithmic-art`, `theme-factory`, `webapp-testing` | Apache-2.0 |
| Impeccable (Paul Bakaus) | `impeccable` + 50 reference guides | Apache-2.0 |
| Hallmark · Taste Skill | `hallmark`, `design-taste-frontend` | MIT |
| UI UX Pro Max | `ui-ux-pro-max` (style/colour/UX data), `design`, `design-system`, `ui-styling`, `brand`, `slides`, `banner-design` | MIT (`ui-styling`: Apache-2.0) |
| Uizze | `anti-ui-slop`, `ui-design`, `image-to-ui`, `ui-radar`, `uizze-ui` | MIT / Apache-2.0 |
| Emil Kowalski | 20 design-engineering and animation skills (`emil-design-eng`, `animate`, `choreograph`, `review-animations`, `gestures`, …) | MIT |
| three.js (CloudAI-X) | 13: fundamentals, geometry, materials, lighting, textures, shaders, post-processing, animation, interaction, loaders, asset pipeline, performance, React Three Fiber | MIT |
| Addy Osmani: web quality | `accessibility`, `performance`, `core-web-vitals`, `best-practices`, `seo`, `web-quality-audit` | MIT |
| Vercel | `web-design-guidelines`, `react-view-transitions`, `composition-patterns`, `react-best-practices`, `react-native-skills`, `writing-guidelines` | MIT |
| Google Stitch | `design-md`, `taste-design`, `enhance-prompt`, `generate-design`, `code-to-design`, `shadcn-ui`, `react-components`, `react-vite-dashboard`, `extract-design-md`, `manage-design-system` | Apache-2.0 |
| GreenSock | 8 GSAP skills (core, timeline, ScrollTrigger, plugins, performance, React, frameworks, utils) | MIT |
| jakubkrehel | 14: `better-ui`, `-typography`, `-colors`, `-motion`, `-accessibility`, `-layout`, `-writing`, `-interface`, `interface-review`, `explain-interface`, `build-design`, `variant`, `break`, `state-machine` | MIT |
| Open Design (nexu-io) | `deck-swiss-international`, `brandkit`, `brand-extract`, `reference-design-contract`, `article-magazine`, `data-report`, `mockup-device-3d`, `frame-liquid-bg-hero`, `redesign-skill`, `soft-skill`, `brutalist-skill`, `imagegen-frontend-web`, `review-animations` | Apache-2.0 (Taste-family and `review-animations`: MIT, licences kept) |
| Corey Haines: conversion | `copywriting`, `copy-editing`, `cro`, `onboarding`, `paywalls`, `popups`, `pricing`, `signup`, `marketing-psychology`, `ad-creative`, `site-architecture`, `social` | MIT |

</details>

**How routing works.** For each request, DI:
1. Pins the topics for the job (a palette job gets colour specialists, a 3D job three.js and shader skills), and adds any topics your words mention: UI craft, anti-slop, motion, 3D, accessibility, typography, colour, brand, mobile, data, review, copy, or image-to-UI.
2. Ranks skills by relevance × quality × trust. Specialists whose names match the topic get a boost, and no more than two come from the same pack.
3. Extracts each skill's strongest rules.
4. Names the DI check that enforces each topic. For example, anti-slop maps to the `slop-*` visual lint, and motion to the motion system plus motion audit.

The plan steers the AI brain (art direction, copy, critique). It's recorded in `manifest.json`, the project README and the review board, and returned to your AI so it can load the skills.

**Precedence (always):**
1. Your explicit instructions: brief, brand name, colours, fonts, copy, deliverables, constraints.
2. Accessibility and legal requirements.
3. DI's verified design system.
4. Skill guidance, which raises craft only where it doesn't conflict with 1–3.

**Use skills anywhere:**

| Where | How |
|---|---|
| MCP prompts | `design` (one line → `di_do`), `design_with_skills` (plan → load → produce), `use_skill` (any skill with its full instructions attached; names autocomplete) |
| MCP resources | `di://skills/<name>` for any skill; DI and vetted packs are listed for browsing |
| Tools (MCP, REST, function calling) | `di_do` (plans skills for every job automatically), `di_skill_plan`, `di_search_skills`, `di_load_skill`, `di_read_skill_resource` |
| CLI | `di skills plan "<task>"`, `di skills search <q>`, `di skills load <name>` |
| Automatically | `di_design_project` routes every brief (turn off with `use_skills: false`) |

## Learns from every user, automatically

DI improves itself continuously, with GitHub as the only backend and no human in the loop:

1. **Observe.** DI Studio records anonymous signals: which of three directions a person picks (and which they pass over), what they export, when they keep refining, their 1-5 ratings with tags, and every AI model's success, failure type and speed. The CLI and MCP send ratings too when `DI_LEARN_ENDPOINT` points at a Studio. No brief text, names, paths or keys, ever.
2. **Store.** The Studio's `/api/learn` writes batches to the repo's `di-learning` branch (set `DI_LEARN_GITHUB_TOKEN` on Vercel). Issues labelled `di-feedback` are harvested as well.
3. **Retrain and evolve, every 2 hours.** The **DI evolve** workflow ([`.github/workflows/evolve.yml`](.github/workflows/evolve.yml)) aggregates everything into `learned.json`: Bayesian skill, direction, font and hue weights (bounded 0.75x-1.3x, capped per source), model reliability, lessons from recurring complaints, and a bandit over **prompt strategies**. With `DI_EVOLVE_API_KEY` set as a repo secret, it also *evolves* new strategies from the winners (an LLM proposes, strict guardrails validate, losers retire, seeds are never deleted). This is the evolutionary, archive-of-generations idea from self-improving agent frameworks, applied safely to prompts and weights instead of letting the system rewrite its own code.
4. **Verify and publish.** It runs the checks and commits straight to `di-learning`. No pull requests, and `main` isn't touched, so Vercel doesn't redeploy on every run.
5. **Live everywhere.** DI Studio reads the newest model every 10 minutes and Thompson-samples strategies, so traffic shifts to what people keep while new ideas still get tried. CLI, MCP and server installs refresh it in the background every 6 hours. A circuit breaker resets strategy statistics if satisfaction drops sharply. `DI_LEARNING=off` disables all of it.

## Recipes

<details open>
<summary><b>A landing page with a 3D hero, using your own copy</b></summary>

```bash
npx tsx src/cli.ts call di_design_project @brief.json
```

```json
{
  "brief": "Northwind — freight visibility for global shippers. Landing page. Precise, calm, premium.",
  "brand_color": "#0F766E",
  "hero_visual": "3d",
  "motion": "expressive",
  "content": { "heroHeadline": "Every container, one clear view.", "primaryCta": "Book a demo" }
}
```

Your headline, CTA and colour are used exactly as given. DI builds the system, the globe hero and the motion around them, then audits the result.

</details>

<details>
<summary><b>A brand identity</b></summary>

```bash
npx tsx src/cli.ts project "Fieldnote — a slow-living magazine about craft and food. Brand identity and editorial website." --deliverables brand-identity,landing-page
```

</details>

<details>
<summary><b>Audit and fix any page</b></summary>

```bash
npx tsx src/cli.ts call di_audit_design '{"target":"path/to/page.html"}'
npx tsx src/cli.ts call di_fix_design   '{"target":"path/to/page.html"}'   # writes page.fixed.html
```

The scores cover accessibility, responsive, visual (including `slop-*` tells), technical, motion and performance.

</details>

<details>
<summary><b>Motion graphics for social, and a 3D scene for your own site</b></summary>

```bash
npx tsx src/cli.ts call di_motion_video '{"brief":"Fieldnote — a slow-living magazine","template":"social-story"}'
npx tsx src/cli.ts call di_3d_scene '{"scene":"globe","brand_color":"#0F766E","mode":"dark","video":true}'
```

`di_3d_scene` returns an embed snippet and the files to copy: the three.js bundle and the scene script.

</details>

<details>
<summary><b>Pick and apply the right skills for any task</b></summary>

```bash
npx tsx src/cli.ts skills plan "Make our pricing page feel premium and less generic, with tasteful hover motion"
# → di-anti-slop-design, di-motion-design, emil-design-eng, animate, each with key rules and the DI check that enforces it
```

In an MCP client, run the **design_with_skills** prompt with your task, or **use_skill** with a skill such as `impeccable`.

</details>

## Quality you can check

| Category | What DI measures on the rendered page |
|---|---|
| Accessibility | Computed WCAG contrast (including proven contrast over animated backgrounds), 2.5.8 target sizes, names, headings, landmarks, labels, keyboard focus, pause controls (2.2.2), reduced motion |
| Responsive | Horizontal overflow and grid blowouts at 390, 820 and 1440 px |
| Visual | Type-scale and spacing consistency, plus anti-slop tells: gradient and glass overuse, centred-everything, emoji icons, weak hierarchy, monotonous rhythm, mixed icon styles, placeholder copy |
| Motion | Layout-thrashing animation, `transition: all`, endless motion without a pause control |
| Performance | LCP, CLS, long tasks and gzip page weight against budgets |
| Technical | Runtime and network errors, duplicate IDs, image dimensions |

Honest limits are listed in [CAPABILITIES.md](CAPABILITIES.md). For example, photography needs an external image model, PDFs are RGB, and MP4s are silent.

## Tools

<details>
<summary><b>All 28 tools</b> (the same registry feeds MCP, REST, OpenAPI, function calling, the CLI and the agent)</summary>

| Group | Tools |
|---|---|
| Front door | `di_do`: one request in your own words → the right job, skills and tool |
| Produce | `di_design_project`, `di_render_export`, `di_list_projects`, `di_read_file` |
| Direction & parts | `di_analyze_brief`, `di_creative_directions`, `di_color_palette`, `di_type_system`, `di_design_tokens`, `di_logo_concepts` |
| Motion, 3D & video | `di_motion_system`, `di_spring_easing`, `di_3d_scene`, `di_motion_video` |
| Quality | `di_audit_design`, `di_fix_design`, `di_critique_design`, `di_check_contrast` |
| Skills | `di_skill_plan`, `di_search_skills`, `di_load_skill`, `di_read_skill_resource`, `di_run_skill_script` (local only, approval-gated) |
| Knowledge & learning | `di_search_knowledge`, `di_brand_systems`, `di_record_feedback`, `di_capabilities` |

</details>

<details>
<summary><b>CLI reference</b></summary>

```text
"<anything you want>"  |  do "<request>" [--dry-run]   one line: DI picks the job, skills and tool
project "<brief>" [--deliverables a,b] [--brand Name] [--concept A|B|C] [--archetype id] [--color #hex]
                  [--mode light|dark] [--motion auto|none|subtle|expressive] [--hero auto|mockup|art|shader|3d]
                  [--motion-templates logo-sting,social-story] [--no-llm] [--critique]
agent "<goal>" [--provider id] [--model m]        any LLM drives DI's tools
call <tool> ['<json>' | @input.json]              run any tool, JSON out
skills plan "<task>" | search <q> | load <name> | sync | doctor | approve <name>
mcp | serve | connect <client> | tools --format … | interop export
llm providers | llm test --provider id | doctor | feedback <taskId> <1-5> "<note>"
```

`di` means `npx tsx src/cli.ts` in a checkout, or `node dist/cli.js` after `npm run build`.

</details>

## Configuration

Copy `.env.example` to `.env`. Everything is optional.

| Variable | Purpose |
|---|---|
| `DI_LLM_PROVIDER` + that provider's key | Enables the AI brain (opt-in). `di llm providers` lists the 35 providers |
| `DI_LLM_MODEL`, `DI_LLM_VISION_MODEL`, `DI_LLM_EFFORT` | Model overrides. Claude defaults to `claude-opus-5-5` at effort `high` |
| `DI_BROWSER_PATH` | Chromium-based browser for rendering (auto-detected) |
| `DI_SKILLS_DIR` | Your skill library (default `~/.agents/skills`) |
| `DI_API_TOKEN`, `DI_HOST`, `DI_PORT`, `DI_PUBLIC_URL` | HTTP server. A token is required for any non-localhost bind |
| `DI_ALLOWED_ORIGINS`, `DI_ALLOWED_ROOTS`, `DI_ALLOW_REMOTE_URLS` | Origins, folders and URLs agents may use |
| `DI_EXPOSE_PRIVATE`, `DI_LLM_SHARE_PRIVATE` | Private-knowledge sharing (off by default) |

## Security & privacy

- **Local by default.** The server binds to `127.0.0.1` and refuses network binds without a token.
- **No uninvited models.** LLMs are opt-in, and secrets and home paths are redacted from anything sent to them.
- **Your data stays home.** Private knowledge never leaves over HTTP, and remote callers can only reach the output folder.
- **Skills are guidance, not code.** Vetted packs ship text only. Third-party scripts run only after you approve them, in a sandbox without API keys. Rules from unreviewed local skills are never injected into prompts.

Details are in **[SECURITY.md](SECURITY.md)**.

## Project layout

```text
src/
  design/      colour · typography · layout · tokens · brand · direction · motion · three · compose
  render/      CDP browser engine · rendered audit + auto-fix · PNG/PDF/APNG/ICO export · MP4 (WebCodecs)
  pipeline/    autonomous project pipeline · review board
  skills/      skill runtime · skill router (plans, precedence)
  ai/          35 providers · LLM client · creative brain · agent loop · privacy
  core/        tool registry (single source of truth) · schema validation · runtime security
  interop/     MCP (dual-era, stdio + HTTP) · schema exporters · client configs
skills/            DI's own skill packs
video/             the launch film: Remotion scenes, voiceover script, soundtrack code
assets/brand/      logo suite, lockups, tokens, icons, social card
external-skills/   vetted third-party skills (SOURCE.json: commit, licence, exclusions)
integrations/      generated tool schemas + client configs
tests/             node:test suites (browser tests skip without Chromium)
```

## Development

```bash
npm run lint        # tsc --noEmit
npm test            # 58 tests: engines, pipeline, MCP, agent protocols, intent, skills, browser QA, MP4
npm run build       # dist/
npm run interop     # regenerate integrations/ after changing tools
```

- **Add a capability:** add it as a tool in `src/core/tools.ts`. MCP, REST, OpenAPI, the CLI and the agent pick it up automatically.
- **Add a third-party skill:**
  - MIT or Apache only, reviewed first, text only.
  - Put it in `external-skills/<owner>-<repo>/<id>/` with a `SOURCE.json`.
  - Add one entry to `external-skills/catalog.json`. `tests/skills.test.ts` checks that the catalog and folders match, plus licences and the no-executables rule.

See [AGENTS.md](AGENTS.md) for the full contributor and agent guide.

## Credits & licences

- **DESIGN INTELLIGENCE:** proprietary (private repository).
- **Bundled third-party skills:** 109 skills, each keeping its own licence and attribution in its folder.
  - Apache-2.0: Anthropic's skills, Impeccable (with NOTICE), Google Stitch, and UI UX Pro Max's `ui-styling`.
  - MIT: Hallmark, Taste Skill, UI UX Pro Max, Emil Kowalski, three.js skills (CloudAI-X), Addy Osmani's web-quality skills, Vercel, GreenSock, jakubkrehel and Corey Haines' conversion skills.
  - Uizze: MIT / Apache-2.0.
- **Libraries:** three.js (MIT), esbuild (MIT), `@anthropic-ai/sdk` and `openai` (Apache-2.0).
- **Fonts:** typefaces are SIL OFL pairings served by Google Fonts.

## Documentation

[AGENTS.md](AGENTS.md) · [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [CAPABILITIES.md](CAPABILITIES.md) · [SECURITY.md](SECURITY.md) · [RESEARCH.md](RESEARCH.md) · [CHANGELOG.md](CHANGELOG.md)
