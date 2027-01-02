<p align="center">
  <a href="https://di-studio.vercel.app">
    <picture>
      <source media="(prefers-color-scheme: light)" srcset="./assets/di-banner-light.svg" />
      <img src="./assets/di-banner-dark.svg" alt="Design Intelligence. Brief in. Finished design out. Free models, no API keys, works inside any AI." width="100%" />
    </picture>
  </a>
</p>

<h3 align="center">An AI design studio that picks a direction, builds the design, then checks it in a real browser before you see it.</h3>

<p align="center">
  Landing pages, apps, brands, decks, social posts and video. It runs on free models with no API keys,<br />
  on its own or inside Claude, ChatGPT, Cursor and any other AI.
</p>

<p align="center">
  <a href="https://di-studio.vercel.app/studio"><b>Open the Studio</b></a> &nbsp;·&nbsp;
  <a href="https://di-studio.vercel.app/connect">Use it in any AI</a> &nbsp;·&nbsp;
  <a href="https://di-studio.vercel.app/skills">Skill builder</a> &nbsp;·&nbsp;
  <a href="https://di-studio.vercel.app/api/openapi.json">API</a> &nbsp;·&nbsp;
  <a href="#quick-start">Install</a> &nbsp;·&nbsp;
  <a href="CHANGELOG.md">Changelog</a>
</p>

<p align="center">
  <img alt="version 3.9.0" src="https://img.shields.io/badge/version-3.9.0-5A5CFF?style=flat-square" />
  <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-1F2937?style=flat-square" /></a>
  <img alt="free models, no keys" src="https://img.shields.io/badge/models-free%2C%20no%20keys-0F766E?style=flat-square" />
  <img alt="skills" src="https://img.shields.io/badge/skills-905%20vetted-1F2937?style=flat-square" />
  <img alt="MCP" src="https://img.shields.io/badge/MCP-29%20tools-1F2937?style=flat-square" />
  <img alt="tests" src="https://img.shields.io/badge/tests-305%20passing-0F766E?style=flat-square" />
  <img alt="node" src="https://img.shields.io/badge/node-%E2%89%A522.12-1F2937?style=flat-square" />
</p>

<p align="center">
  <a href="https://m8ven.ai/mcp/ossamamehmood-design-intelligence-69dgd8?s=readme">
    <img src="https://m8ven.ai/badge/mcp/ossamamehmood-design-intelligence-69dgd8?v=6e5d06512deaf36f1cffa2041f7be2f7" alt="M8ven Score" />
  </a>
</p>

<p align="center">
  <a href="https://di-studio.vercel.app/#film"><img src="./assets/di-film-highlight.webp" alt="Highlights from the Design Intelligence launch film. Click to watch all 47 seconds with sound." width="100%" /></a>
  <br /><sub>47 seconds, voiced and scored, made in code with DI's own skills. <a href="https://di-studio.vercel.app/#film">Watch it with sound</a>.</sub>
</p>

---

## What's new in 3.8

- **3.9.0: more no-key models.** FLM joins the free pool for short designs. It is a community service, ranks below the established ones and can be switched off. The model measurement no longer marks models broken when it runs out of its own daily allowance.
- **3.8.1: more free models stay available.** One model refusing a request no longer switches off its whole provider, and models that were never called are no longer recorded as broken. 11 more design skills.
- **3.8.0: refine that edits, one connector link, `.di` files.** Refining changes the page you have instead of making a new one. `https://di-studio.vercel.app/mcp` works in Claude, ChatGPT and other MCP apps. The Studio's right panel is simpler, designs save as `.di` files, and the learning loop scores more fairly.

## Earlier in 3.6 and 3.7

- **3.7.0: pause control and real titles.** Looping pages get a hidden-until-focused pause button (and start paused for reduced-motion users), long pages get a real h1 that looks identical, and the landing shows the live sites DI built.
- **3.6.2: every word readable.** Text on posts, stories, thumbnails and posters is raised to a size you can read on a phone, pale text is darkened or lightened until it reads against its background, and colours are read correctly in any CSS format.
- **3.6.1: the strongest free models write your design.** The fastest free models were often the weakest, and they won the race to write a design by finishing first. They now only step in when no stronger model is free. On 30 test briefs the average score went from 67.6 to 74.3.
- **Decks keep every slide in view.** When a model scripts its deck into a sideways slider, DI stacks the slides again, so the preview, the critic and every export see all of them.
- **Slides fit their frame.** Copy that runs past a slide's bottom or right edge is fitted inside it, and a row wider than the slide wraps instead of running off.
- **Wide frames use their width.** DI spots a slide, thumbnail, link preview or first screen that leaves one side empty, and its automatic fix fills it with the design's own visual.
- **Headlines keep their words whole, and posters use their canvas.** No more "THEMSELV / ES", and a small headline lost in a big empty band grows to fill it.

<details>
<summary><b>Earlier releases</b></summary>

- **3.5:** your brief picks the skills it needs, a craft pass on every design, three new tells, fixes from an outside security audit and a branded scrollbar.
- **3.4:** a questions section on the landing page and a logo strip that keeps moving.
- **3.3:** the first GitHub release, a self-checking [status page](https://di-studio.vercel.app/status), live numbers, and missing design tokens filled in.
- **3.2:** 300 designs on the [Work wall](https://di-studio.vercel.app/work), finished decks, one footer everywhere and 13 new vetted skills.
- **3.1:** the Canvas for whole campaigns, a wireframe view, encrypted review links with pinned comments, publish to a live URL, export to a new GitHub repo, spoken briefs, and designs that show up inside the chat.
- **3.0:** pictures rebuilt as editable designs, 25 languages with proper right to left, infographics, App Store screenshots, flyers and business cards, print-ready PDFs with bleed, and Place in a scene.
- **2.9:** reels and promos from any design, with music and a voice-over on free open models, mixed to -14 LUFS, and a reel critic (`plan_reel` in MCP).
- **2.8:** Animate this, a motion critic with Fix motion, motion exports (MP4, HyperFrames, Lottie, a logo kit), and icons from a sentence.
- **2.7:** 30 named styles in 6 families, 17 new font pairings, brand kits from your website or DESIGN.md, one-click accessibility fixes, a one-focal-point check, an HTML export with fonts inside, and di-bench.
- **2.6:** thumbnails, link previews, covers and ad sets, quick sizes in one click, 17 named AI tells that DI checks and fixes in a designer's order, 864 vetted skills, a desktop bundle and one work wall on the landing page.
- **2.5:** a 3D gallery of DI's work on the landing page, 32 pieces on the Work wall, and headings that no longer lose the tails of their g's.
- **2.4:** one skill library in DI's own words (five collections), unsafe skill lines repaired instead of dropped, Terms and Privacy pages, and full search and social metadata.
- **2.3:** stays up when free models fail (circuit breakers, a second round, automatic retries, [`/api/health`](https://di-studio.vercel.app/api/health)), learns from its best work, and every one of the 54 exports is tested in a real browser on every change.
- **2.2:** the [skill builder](https://di-studio.vercel.app/skills), a lock file so no skill ships unscanned, and caught invented web addresses.
- **2.1:** the [remote MCP server](https://di-studio.vercel.app/connect) for any AI app with nothing to install, a build screen instead of code, and harder self-checks.
- **2.0:** select and change any part of a design, one-click background removal, and PowerPoint export.

Everything is in the [changelog](CHANGELOG.md).

</details>

## Made with DI

Five briefs, five pages, one try each. These came straight out of DI on free models and haven't been touched. Click one to scroll the live page.

<table>
  <tr>
    <td width="33%"><a href="https://di-studio.vercel.app/showcase/kinetica.html"><img src="apps/studio/public/showcase/kinetica.webp" alt="Kinetica, an AI personal trainer: a dark page with a huge condensed headline and a black and white training photo" /></a><br /><b>Kinetica</b> · AI personal trainer<br /><sub>Bold kinetic · 36 s</sub></td>
    <td width="33%"><a href="https://di-studio.vercel.app/showcase/corvid.html"><img src="apps/studio/public/showcase/corvid.webp" alt="Corvid Labs, an AI security analyst: a dark green page with a live alert feed beside the headline" /></a><br /><b>Corvid Labs</b> · AI security<br /><sub>Dark tech luxe · 92 s</sub></td>
    <td width="33%"><a href="https://di-studio.vercel.app/showcase/monolith.html"><img src="apps/studio/public/showcase/monolith.webp" alt="Monolith, a brutalist architecture studio: a giant serif headline on warm concrete grey" /></a><br /><b>Monolith</b> · architecture studio<br /><sub>Editorial brutalism · 85 s</sub></td>
  </tr>
  <tr>
    <td width="33%"><a href="https://di-studio.vercel.app/showcase/kelpie.html"><img src="apps/studio/public/showcase/kelpie.webp" alt="Kelpie, seaweed packaging: a clean light page with a teal accent and an underwater photo" /></a><br /><b>Kelpie</b> · ocean packaging<br /><sub>Swiss precision · 121 s</sub></td>
    <td width="33%"><a href="https://di-studio.vercel.app/showcase/quarry.html"><img src="apps/studio/public/showcase/quarry.webp" alt="Quarry, an open-source design system: a precise blue and white page with a data table preview" /></a><br /><b>Quarry</b> · design system<br /><sub>Data-dense pro · 118 s</sub></td>
    <td width="33%" align="center"><a href="https://di-studio.vercel.app/studio"><b>Your brief here →</b></a><br /><sub>Free, no sign-up, no key.</sub></td>
  </tr>
</table>

## Why DI

- **It decides before it types.** DI reads the brief, scores 13 design directions against it and commits to one, then solves colour, type and spacing before a model writes a line. That's why the pages above don't all look the same.
- **It checks its own work.** Every page renders in a real browser at 390, 820 and 1440 px. Contrast, overflow, tap targets, broken scripts and template clichés get caught and fixed before you see them.
- **Your words stay yours.** Brand name, colours, fonts, copy and constraints come first. Skills raise the craft around them, never over them.
- **Free by default.** A pool of free models races on every job and the best answer wins. Add your own key any time for priority, but you never need one.
- **Finished files.** Figma layers, PowerPoint, Photoshop and Illustrator scripts, PNG, PDF, SVG, HTML, React, MP4 and design tokens.
- **Works inside your AI.** Claude, ChatGPT, Cursor, Codex, Gemini and others use DI's skills and tools over MCP, REST or function calling.

## DI Studio

[`apps/studio`](apps/studio) is the web app, live at **[di-studio.vercel.app/studio](https://di-studio.vercel.app/studio)**. Pick a format (landing page, app screen, dashboard, mobile flow, poster, social post, carousel, story or Shorts cover, video thumbnail, link preview, podcast or album cover, ad set, pitch deck, brand identity, logo set, email, design system or motion piece), write a brief and press **Design it**.

| | |
|---|---|
| **Agents, not templates** | A model writes each page from a DESIGN.md reference DI matches to the direction (155 vendored, see [`data/design-refs`](data/design-refs/NOTICE.md)), plus the skills for that format. You watch it build live. Say "like Linear" and it follows that look for your brand. |
| **Free models, raced** | Two or three free models write at once on different providers. A judge ranks them and a busy model gets swapped mid-flight. Bring any key (Anthropic, OpenAI, Gemini, DeepSeek, Groq, OpenRouter and many more) and DI ranks and rotates it for you. |
| **Self-checking** | After each design renders, DI audits it in the browser and sends the model back to fix text that collides or gets cut, crashing scripts, sideways scroll and facts the brief never gave. |
| **Edit any part** | Refine by chat, quick actions or inline text editing. **Select & change** redesigns just the part you click. Photos come from free image models, with one-click background removal. |
| **Styles and brand kits** | 30 named styles in 6 families, picked from your brief or the style picker. Import your brand from your website or files once and design in it every time. |
| **Theme in one click** | Light or dark, solid or gradient colour, corners and fonts swap under any design instantly, with no model call. |
| **Export anywhere** | Figma (native layers, plus the plugin in [`apps/figma-plugin`](apps/figma-plugin)), PowerPoint, Photoshop and Illustrator scripts, PNG, JPEG, PDF, SVG, HTML, React and tokens (CSS, DTCG, Tailwind v4). |

Keys stay in your browser, and designs run in a sandbox that can't read them. Run it locally with `cd apps/studio && npm install && npm run dev`, or deploy on Vercel with Root Directory `apps/studio`. More in [apps/studio/README.md](apps/studio/README.md).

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
npx tsx src/cli.ts project "Pulse, an AI bookkeeping assistant for freelancers. Brand identity, landing page and pitch deck. Trustworthy, modern."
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

## Use it from any AI

The quickest way: DI's hosted MCP server. Paste the URL into your AI app's connector or MCP settings, no key and no install.

```
https://di-studio.vercel.app/mcp
```

```bash
claude mcp add --transport http design-intelligence https://di-studio.vercel.app/mcp
```

It offers `design`, `refine_design`, `image_to_design`, `list_formats` and `design_rules`, runs on DI's free models under the same daily allowance as the Studio, and returns a self-contained HTML file plus a Studio link to edit and export it. In apps that show MCP Apps (Claude, ChatGPT and others), the design appears right in the chat, with buttons for another version, a download and Open in DI Studio. Per-app steps (Claude, ChatGPT, Cursor, VS Code, Gemini CLI, Windsurf, Codex, stdio-only apps) are on [/connect](https://di-studio.vercel.app/connect). Prefer plain HTTP? `POST /api/v1/design` ([OpenAPI](https://di-studio.vercel.app/api/openapi.json)).

To run the full toolset (29 tools) on your own machine:

| Your AI | How it connects | Set up with |
|---|---|---|
| Claude Code / Desktop, Cursor, VS Code Copilot, Windsurf, Codex, Gemini CLI, Cline, Continue, Zed, Goose, LM Studio, OpenCode | MCP over stdio | `di connect <client>` |
| ChatGPT (developer mode), claude.ai connectors | MCP over Streamable HTTP | `di serve` + an HTTPS tunnel + `DI_API_TOKEN` |
| Custom GPT Actions, Dify, Coze, n8n, Zapier, LangChain | REST + OpenAPI 3.1 (28 operations) | `https://<host>/openapi.json` |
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

## Free models, no keys

DI never asks you for a key. Out of the box it uses:

| Job | Free source |
|---|---|
| Writing pages | A keyless pool (Kilo Gateway, BlockRun, OVHcloud, Pollinations, FLM, ch.at and others) with task-aware routing, hedged requests and a learned ranking per format. `/api/free?roles=1` shows who does which job. |
| Photos | Free Hugging Face image Spaces (Z-Image Turbo, FLUX.1 Schnell, SD 3.5 Turbo, SDXL Lightning, Qwen Image), from the server and then from the visitor's browser, without watermarks. |
| Background removal | Free BiRefNet Spaces (MIT). |
| Critique | A free vision model scores each design and suggests fixes. |

A workflow measures every free model on real briefs twice a day, and a model that starts failing is rested on its own. The [status page](https://di-studio.vercel.app/status) shows which models are working right now, which providers are resting after an outage, and when each was last tested. It updates itself: nobody edits it. Add your own key for priority whenever you like.

The live sites on the landing page look after themselves too: [`live-shots.yml`](.github/workflows/live-shots.yml) re-captures each one daily and only publishes a new screenshot when the page changed. Releases are automatic as well: when `package.json` gets a new version on `main`, [`release.yml`](.github/workflows/release.yml) tags it and publishes the GitHub release from that version's changelog section.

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
| "landing page / brand identity / app / deck for …" | `di_design_project`: full project, audited | DI web-3D · frontend-taste · frontend-design · copywriting |
| "make page.html less generic / fix / polish" | `di_fix_design`: audit, then auto-fix | DI anti-slop · interface-polish · interface-review |
| "audit / check … for WCAG" | `di_audit_design`: rendered QA | accessibility · web-quality-audit · web-design-guidelines |
| "a story / reel / logo sting video" | `di_motion_video`: verified MP4 | DI motion · choreograph · better-motion |
| "a 3D orb / globe scene" | `di_3d_scene`: page, still, MP4 loop | DI web-3D · threejs-shaders · threejs-fundamentals |
| "palette / font pairing / tokens / logo" | `di_color_palette` · `di_type_system` · `di_design_tokens` · `di_logo_concepts` | better-colors · theme-factory · better-typography |
| "a bouncy spring / smoother animations" | `di_spring_easing` · `di_motion_system` | DI motion · review-animations · better-motion |
| "which skills for …" | `di_skill_plan` | the best skills, with key rules |

In any AI, use the `di_do` tool or the **design** MCP prompt with your words. On the first run above, DI kept the headline verbatim, the teal and the 3D globe, scored 99/100 in QA and finished in 18 seconds.

## Skills: the intelligence layer

DI's 25 packs and 905 vetted skills ship inside the repo, so a fresh clone has them all, and DI can use the skills already on your machine too. Every one is usable from any AI.

| Tier | What it is | Trust |
|---|---|---|
| **DI packs** ([`skills/`](skills), 25) | `design-intelligence`, `di-creative-director`, `di-ad-creative`, `di-logo-design`, `di-copywriting`, `di-landing-pages`, `di-react-motion-kit`, `di-react-animation`, `di-precision-ui`, `di-launch-film`, `di-remotion-video`, `di-motion-design`, `di-anti-slop-design`, `di-slides`, `di-diagrams` and 10 more | Written for DI; their rules are injected into prompts |
| **DI skill library** ([`skill-library/`](skill-library), 905, listed in [`catalog.json`](skill-library/catalog.json)) | Five collections, below | Scanned, repaired where needed, reviewed, commit-pinned, text only; rules are injected |
| **Your library** (`~/.agents/skills`, `DI_SKILLS_DIR`) | Every skill on your machine | Security-scanned. Suggested by name only, never injected unreviewed |

| Collection | Skills | What's in it |
|---|---|---|
| [`interface`](skill-library/interface) | 363 | UI craft, layout, UX research and flows, forms, onboarding, dashboards, design systems, image-to-UI, interface polish and review |
| [`motion`](skill-library/motion) | 251 | Animation and choreography, GSAP, scroll and pointer motion, kinetic type, three.js and WebGL, shaders, site teardowns, Blender-to-web 3D and award-level site craft |
| [`brand`](skill-library/brand) | 138 | Brand strategy and identity, art direction, logos, colour, decks, posters, editorial and generative art |
| [`quality`](skill-library/quality) | 102 | Accessibility, Core Web Vitals, performance, design QA, typography audits and site judging |
| [`engineering`](skill-library/engineering) | 32 | React and React Native patterns, view transitions, SEO and best practices |

**Safe by construction.** Every file is scanned before it's added (`src/security/skill-scan.ts`). If a good skill has a few unsafe lines, DI repairs them (`src/security/skill-repair.ts`), scans again and records the repair in the skill's `SOURCE.json`. Anything that can't be made clean stays out. Every folder is then hashed into `skills.lock.json`, and CI fails on any skill added or edited without a scan.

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
5. **Live everywhere.** DI Studio reads the newest model every 10 minutes and Thompson-samples strategies, so traffic shifts to what people keep while new ideas still get tried. CLI, MCP and server installs refresh it in the background every 6 hours. The landing page's free-model count and the status page read the same branch, so the numbers move without a deploy. A circuit breaker resets strategy statistics if satisfaction drops sharply. `DI_LEARNING=off` disables all of it.

## Recipes

<details open>
<summary><b>A landing page with a 3D hero, using your own copy</b></summary>

```bash
npx tsx src/cli.ts call di_design_project @brief.json
```

```json
{
  "brief": "Northwind: freight visibility for global shippers. Landing page. Precise, calm, premium.",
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
npx tsx src/cli.ts project "Fieldnote, a slow-living magazine about craft and food. Brand identity and editorial website." --deliverables brand-identity,landing-page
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
npx tsx src/cli.ts call di_motion_video '{"brief":"Fieldnote, a slow-living magazine","template":"social-story"}'
npx tsx src/cli.ts call di_3d_scene '{"scene":"globe","brand_color":"#0F766E","mode":"dark","video":true}'
```

`di_3d_scene` returns an embed snippet and the files to copy: the three.js bundle and the scene script.

</details>

<details>
<summary><b>Pick and apply the right skills for any task</b></summary>

```bash
npx tsx src/cli.ts skills plan "Make our pricing page feel premium and less generic, with tasteful hover motion"
# → di-anti-slop-design, di-motion-design, design-engineering-polish, animate, each with key rules and the DI check that enforces it
```

In an MCP client, run the **design_with_skills** prompt with your task, or **use_skill** with a skill such as `interface-polish`.

</details>

## Quality you can check

| Category | What DI measures on the rendered page |
|---|---|
| Accessibility | Computed WCAG contrast (including proven contrast over animated backgrounds), 2.5.8 target sizes, names, headings, landmarks, labels, keyboard focus, pause controls (2.2.2), reduced motion |
| Responsive | Horizontal overflow and grid blowouts at 390, 820 and 1440 px |
| Visual | One focal point per screen, type levels, a headline set in a default sans, type-scale and spacing consistency, plus anti-slop tells: gradient and glass overuse, centred-everything, emoji icons, weak hierarchy, monotonous rhythm, mixed icon styles, placeholder copy, italic accent words in every heading, vague proof ("trusted by leading teams") |
| Motion | Layout-thrashing animation (width, height, margins), `transition: all` (rewritten automatically), endless motion without a pause control, reduced motion respected |
| Performance | LCP, CLS, long tasks and gzip page weight against budgets |
| Technical | Runtime and network errors, duplicate IDs, image dimensions |

Honest limits are listed in [CAPABILITIES.md](CAPABILITIES.md). For example, the CLI needs an image model for photography (the Studio uses free Hugging Face models), PDFs are RGB, and the CLI's MP4s are silent.

## Tools

<details>
<summary><b>All 29 tools</b> (the same registry feeds MCP, REST, OpenAPI, function calling, the CLI and the agent)</summary>

| Group | Tools |
|---|---|
| Front door | `di_do`: one request in your own words → the right job, skills and tool |
| Produce | `di_design_project`, `di_render_export`, `di_list_projects`, `di_read_file` |
| Direction & parts | `di_analyze_brief`, `di_creative_directions`, `di_color_palette`, `di_type_system`, `di_design_tokens`, `di_logo_concepts` |
| Motion, 3D & video | `di_motion_system`, `di_spring_easing`, `di_3d_scene`, `di_motion_video` |
| Quality | `di_audit_design`, `di_fix_design`, `di_critique_design`, `di_check_contrast` |
| Skills | `di_skill_plan`, `di_search_skills`, `di_load_skill`, `di_read_skill_resource`, `di_check_skill`, `di_run_skill_script` (local only, approval-gated) |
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

## The launch film

The launch film was built the way the [`di-launch-film`](skills/di-launch-film) and [`di-remotion-video`](skills/di-remotion-video) skills teach, and the whole project lives in [`video/`](video):

1. **Voice first.** Eight lines in [`video/vo/script.json`](video/vo/script.json) go through Kokoro, a free open TTS model that runs on the CPU (`npm run voice`). Every cut is timed to the words in [`video/timeline.json`](video/timeline.json).
2. **Score in code.** [`video/audio/soundtrack.py`](video/audio/soundtrack.py) synthesises the music and sound design with numpy, ducks it under the voice and masters to -14 LUFS (`npm run audio`).
3. **Picture in React.** Seven scenes in [`video/src`](video/src) play out on one design canvas. A cold open of finished pages collapses into an empty canvas, a cursor opens into the DI mark, and a real brief is typed. Direction, grid and wireframe appear, then the real Kiln page renders and gets checked at 1440, 820 and 390 px. The theme flips to light for everything else DI makes, and the film closes back on the cursor. Every artboard is real DI output, and the film carries no dates, links or model names, so it stays accurate. `npm run render` writes a 1080p H.264 file and the poster, and `./finish.sh` turns them into the web cut and the README loop.

Want to change the film? [`video/README.md`](video/README.md) maps every file and walks through the common edits: copy, timing, voice, length, poster.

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

## Security & privacy

- **Local by default.** The server binds to `127.0.0.1` and refuses network binds without a token.
- **No uninvited models.** LLMs are opt-in, and secrets and home paths are redacted from anything sent to them.
- **Your data stays home.** Private knowledge never leaves over HTTP, and remote callers can only reach the output folder.
- **Skills are guidance, not code.** The skill library ships text only, scanned and repaired before it's added. Skill scripts run only after you approve them, and only while each file is exactly what you approved; they run without your API keys, but as your user, so read them first. Rules from unreviewed local skills are never injected into prompts.
- **The hosted Studio.** Designs, history and keys stay in your browser. DI keeps anonymous design data (never your brief, words, name or IP) and uses it to improve its designs, skills and agents. The [Privacy Policy](https://di-studio.vercel.app/privacy) lists every field, and the [Terms of Service](https://di-studio.vercel.app/terms) cover use of the hosted service.

Details are in **[SECURITY.md](SECURITY.md)**. Report a vulnerability through a [private advisory](https://github.com/ossamamehmood/Design-Intelligence/security/advisories/new).

## Project layout

<details>
<summary><b>Where everything lives</b></summary>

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
skill-library/     the DI skill library: interface · motion · brand · quality · engineering
integrations/      generated tool schemas + client configs
tests/             node:test suites (browser tests skip without Chromium)
```

</details>

## Development

```bash
npm run lint        # tsc --noEmit
npm test            # 80 tests: engines, pipeline, MCP, agent protocols, intent, skills, browser QA, MP4
cd apps/studio && npm test   # 215 Studio tests: routing, free models, region edits, cutouts, skills, exports, print, languages, sharing, campaigns
npm run build       # dist/
npm run interop     # regenerate integrations/ after changing tools
```

- **Add a capability:** add it as a tool in `src/core/tools.ts`. MCP, REST, OpenAPI, the CLI and the agent pick it up automatically.
- **Add a library skill:**
  - MIT, Apache or CC BY 4.0 only (CC BY credit goes in THIRD-PARTY-NOTICES), text only, reviewed first.
  - Run `scripts/vendor-skills.ts` with a plan file. It gives the skill a DI name, puts it in `skill-library/<collection>/<name>/`, scans every file, repairs unsafe lines, scans again, and writes `SOURCE.json` and the `catalog.json` entry.
  - `npm run skills:lock` locks it (add `-- --repair` to fix flagged lines in skills you edited). `tests/skills.test.ts` checks the catalog, folders, licences and the no-executables rule.

See [AGENTS.md](AGENTS.md) for the full contributor and agent guide.

## Licence

- **Design Intelligence** is released under the [MIT licence](LICENSE). Use it, change it and ship it, commercial work included.
- **DI skill library:** 905 vetted skills, all under MIT, Apache-2.0 or CC BY 4.0. Each skill folder keeps its licence file and a `SOURCE.json`, and [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) holds the notices those licences require.
- **Design references:** 155 DESIGN.md references under MIT, listed in [`data/design-refs/NOTICE.md`](data/design-refs/NOTICE.md).
- **The hosted service** at di-studio.vercel.app is covered by the [Terms of Service](https://di-studio.vercel.app/terms) and the [Privacy Policy](https://di-studio.vercel.app/privacy).

## Documentation

| | |
|---|---|
| Use DI | [Studio](https://di-studio.vercel.app/studio) · [Connect any AI](https://di-studio.vercel.app/connect) · [Skill builder](https://di-studio.vercel.app/skills) · [Brand](https://di-studio.vercel.app/brand) · [Status](https://di-studio.vercel.app/status) |
| Build with DI | [AGENTS.md](AGENTS.md) · [Integrations](docs/INTEGRATIONS.md) · [Architecture](ARCHITECTURE.md) · [Capabilities and limits](CAPABILITIES.md) · [OpenAPI](https://di-studio.vercel.app/api/openapi.json) · [llms.txt](https://di-studio.vercel.app/llms.txt) · [Studio README](apps/studio/README.md) |
| Policies | [Terms of Service](https://di-studio.vercel.app/terms) · [Privacy Policy](https://di-studio.vercel.app/privacy) · [Security](SECURITY.md) · [Licence](LICENSE) · [Third-party notices](THIRD-PARTY-NOTICES.md) |
| History | [Changelog](CHANGELOG.md) |
