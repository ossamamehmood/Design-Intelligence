# Security & Privacy: DESIGN INTELLIGENCE (DI)

DI runs on your machine, renders untrusted-looking content in a real browser, talks to optional AI models, and loads third-party skills. This page covers what protects you in each of those areas and how to use DI safely.

**Contents:**
- [Quick checklist](#quick-checklist)
- [Data separation](#data-separation)
- [Credentials and models](#credentials-and-models)
- [Network exposure](#network-exposure)
- [Skills](#skills)
- [Rendering and media](#rendering-and-media)
- [AI critique patches](#ai-critique-patches)
- [Supply chain](#supply-chain)
- [Reporting](#reporting)

## Quick checklist

| Do | Why |
|---|---|
| Keep keys in `.env` (gitignored), never in code or briefs | DI redacts secrets from outbound text, but the safest secret is one that never leaves |
| Leave `DI_LLM_PROVIDER` empty until you want an AI model | Keys in the environment do nothing until you opt in |
| Set a 40+ character `DI_API_TOKEN` before any non-localhost bind or tunnel | DI refuses network binds without one |
| Stop tunnels when you're done | Anyone with the tunnel URL and token can use your DI |
| Read a third-party skill before `di skills approve` | Approval lets those exact scripts run as you: a separate process with no API keys in its environment and a temp folder, but not OS isolation (it can read your files and use the network). A script that changes afterwards is refused until you approve it again. |
| Replace sample copy, metrics and testimonials before publishing | DI generates them as clearly labelled samples |

## Data separation

- **Never committed:** `data/private/`, `data/clients/`, `.env`, `*.sqlite`, `output/` and `.cache/` are gitignored.
- **Public knowledge:** global and technical knowledge lives in `data/public/`.
- **Private data:** your profile, previous projects, Figma tracker, feedback, preference weights, skill approvals and the model cache live in `data/private/`.
- **Portable paths:** the committed skill registry stores repo skills as `@di/…` and other skills as `~/…`, so it never contains your username or absolute paths.

## Credentials and models

- **Where keys come from:** `.env` or the environment (see `.env.example`). They are never hard-coded.
- **LLM use is opt-in.** A key does nothing until `DI_LLM_PROVIDER` is set. `auto` only considers keys that exist solely for inference, so `GITHUB_TOKEN` and `HF_TOKEN` are never used.
- **Outbound redaction.** Before any text goes to a model provider or back to an external agent, DI removes:
  - key and token patterns (Anthropic, OpenAI, GitHub, Figma, AWS, Google, Slack, Hugging Face, private keys, bearer tokens);
  - the values of secret-named environment variables;
  - your home-directory path.
- **Private knowledge:**
  - It reaches a model only when the model runs locally, or when you set `DI_LLM_SHARE_PRIVATE=1`.
  - It's returned to agents only for local callers with `DI_EXPOSE_PRIVATE=1`.
  - It's never served over HTTP.

## Network exposure

- **Binding.** `di serve` binds `127.0.0.1` by default and refuses any other address unless `DI_API_TOKEN` is set. The token is compared in constant time. Send it as `Authorization: Bearer …`, or as a `/t/<token>/` path prefix for clients that can't send headers.
- **MCP over HTTP.** It rejects foreign `Origin` headers (403) unless they're listed in `DI_ALLOWED_ORIGINS`, and checks that the protocol, method and name headers match the body. It doesn't mint or trust session IDs.
- **Files.** Remote callers can reach only DI's output folder, and paths are resolved through `realpath` so symlinks can't escape. Local callers may also use the DI folder, a working directory inside your home folder, and `DI_ALLOWED_ROOTS`.
- **Remote URLs.** Audits are limited to localhost unless `DI_ALLOW_REMOTE_URLS=1`.
- **DI Studio outbound requests.** A reference URL or a custom model endpoint that a visitor types is fetched only if every DNS answer is a public address, and every redirect hop is checked again (`apps/studio/lib/netGuard.ts`). Cloud metadata, loopback, private and link-local ranges are refused, so the server can't be used for SSRF. Self-hosters who want Ollama or LM Studio on their own machine set `DI_ALLOW_PRIVATE_PROVIDERS=1`.
- **DI Studio photos (`/api/photo`).** The route takes only a photo URL DI built itself, reads the prompt, size and seed out of it, and calls only the fixed hosts of the image sources in `apps/studio/lib/images/sources` (Pexels, Pollinations, Cloudflare, Together, and the free image Spaces listed in `lib/images/gradio.ts` or `DI_IMAGE_SPACES` on Hugging Face), with the site's own key where one is set. A Pexels or Space answer that points to another host is refused: a picture is only ever fetched from the Space that made it. When the server can't paint a photo, the visitor's browser asks the same Spaces directly, with no key, sending only the photo's description. Browsers that say the request came from another site get 403, each visitor gets 20 photos a minute, and results are cached on the CDN so a repeat costs nothing. Use a Hugging Face token scoped to inference only.
- **DI Studio region edits and cut-outs.** `/api/region` takes one element of the visitor's own design (40 KB at most) and returns one element: external scripts, stylesheets and meta tags are stripped from the answer, photos only get DI-built image URLs, and the result runs in the same sandboxed preview as every design. `/api/cutout` accepts only a PNG, JPEG or WebP data URL of up to 6 MB from DI's own pages, calls only the fixed BiRefNet Spaces in `CUTOUT_SPACES`, fetches the result only from the Space that made it, and allows 6 cut-outs a minute per visitor. In the browser lane the picture goes straight from the visitor to Hugging Face with no key.
- **Requests and served files.** Request bodies are capped at 2 MB. Served deliverables carry `nosniff` and a restrictive CSP.

## Skills

Skills are instructions that AI agents follow, so DI treats them as untrusted until proven otherwise.

### Trust tiers

| Tier | Source | What DI does |
|---|---|---|
| DI packs | `skills/` in this repository | Written for DI, reviewed with the code |
| DI skill library | `skill-library/` (864 skills in five collections, listed in `catalog.json`) | Scanned, repaired where needed and reviewed before inclusion; MIT, Apache-2.0 or CC BY 4.0 only; pinned to a commit; text only |
| Local library | `~/.agents/skills`, `DI_SKILLS_DIR` | Security-scanned on indexing; never trusted automatically |

### Vendoring policy (enforced by `tests/skills.test.ts`)

- `skill-library/catalog.json` and the vendored folders must match exactly. Nothing uncatalogued ships, and nothing catalogued goes missing.
- Only instructions, references, data and licence/NOTICE files are vendored. No scripts, binaries, fonts or images, and no single file over 500 KB. Package manifests, lockfiles, tsconfig files and CI configs are stripped too: without the code beside them they only pull in dependency alerts.
- **Scan, then repair.** Every file is scanned before it is added (`src/security/skill-scan.ts`). When a skill is useful but a few lines are unsafe, DI rewrites them instead of dropping the skill (`src/security/skill-repair.ts`): hidden Unicode and code-running YAML tags are stripped, "don't tell the user" becomes "tell the user", pipe-to-shell installs become "install it from its official package manager", rule overrides and permission bypasses are removed, then the file is scanned again. A skill that still isn't clean after repair is refused. Repairs are recorded in the skill's `SOURCE.json`.
- Skills that can't be made safe are blocked by name in `scripts/vendor-skills.ts` so they are never imported again, and skills that only work with one paid service are left out.
- Every library skill has a `SOURCE.json` with its provenance, commit, licence, every excluded path with the reason, any repairs, and the DI tool that replaces anything excluded. Launchers that download and run native binaries are never included.
- Updating a skill means downloading it into a fresh folder, scanning and reviewing it again (injection phrases, secret access, network and exec instructions), and re-vendoring it.

### Scanning and loading

- **Scanning:** every indexed skill is scanned for remote shell pipes, `Invoke-Expression`, dynamic eval and base64-to-shell, plus DI's prompt-safety rules (`src/security/skill-scan.ts`): instructions to override rules or hide things from the user, credential paths, exfiltration and drop sites, destructive commands, permission bypass, and hidden Unicode (zero-width and bidi controls), and YAML tags that some loaders turn into running code (`!!js`, `!!python/object`). `npm run audit:skills` runs the same scan over every vendored skill, DI pack and DESIGN.md reference; CI fails on any high finding. A line judged safe after reading goes in the scanner's `REVIEWED` list with the reason.
- **Flagged skills:** they can't be loaded through the tool or MCP layer. They're never planned, listed as MCP resources or autocompleted. Search results still show them, marked "review", so you know they exist.
- **Provenance on load:** loading a vendored skill returns its provenance, so an agent knows what was excluded and what to use instead.

### One-line requests (`di_do`)

- The intent engine is deterministic and offline. It never executes text from the request; it only chooses which DI tool to call and with which validated arguments.
- File paths and URLs in a request still go through the normal confinement rules: remote callers can reach only the output folder, and remote URLs need `DI_ALLOW_REMOTE_URLS=1`.
- `di_do` never overwrites your files. Fixes are written to `*.fixed.html`.

### Skill router and precedence

- Every plan carries a fixed precedence: the user's explicit instructions, then accessibility and legal requirements, then DI's verified design system, then skill guidance. Skills can't override what the user asked for.
- Only rules from DI and vetted packs are injected into model prompts. Local skills are suggested by name ("unreviewed — load and judge"), so text from an unreviewed skill never enters a prompt automatically.
- Meta skills (routers, skill tooling) are never planned.

### Scripts

- Scripts run only after a person approves the skill locally with `di skills approve <name>`. Agents can't approve themselves.
- Approval pins the list of scripts, so a script added later needs re-approval.
- Approved scripts run in a fresh temp directory with a minimal environment (no API keys or tokens), a 60 s timeout and capped output.
- Remote callers can't run scripts unless `DI_ALLOW_REMOTE_SKILL_EXEC=1`.

### MCP surface

Skill prompts (`use_skill`, `design_with_skills`), resources (`di://skills/<name>`) and completions are read-only. They return instructions; they never execute anything.

## Rendering and media

- **Browser.** Rendering uses your local Chromium-based browser in headless mode with a fresh temporary profile, removed after use, and no extensions.
- **Runtimes.** Page runtimes (motion, shaders, 3D) are classic scripts written by DI. The three.js bundle is built locally from the pinned npm package; nothing is fetched from a CDN.
- **MP4 export.** It runs entirely in the browser (WebCodecs) and in DI's own muxer. Files are verified by playback; nothing is uploaded.
- **Accessibility as a safety property.** Live visuals pause off-screen, in background tabs and on request, and render a still frame under reduced motion.

## AI critique patches

Vision-model CSS suggestions are kept only when all of these hold:

- They target classes that exist on the page.
- They use allow-listed properties only.
- They contain no `url()`, `!important`, braces or markup.
- Re-auditing doesn't lower the QA score.

## Supply chain

- **Pinned dependencies:** `@anthropic-ai/sdk`, `openai`, `three` and `esbuild` are pinned to exact versions. Model SDKs are loaded lazily, only when you enable a provider.
- **No ffmpeg, Puppeteer or Playwright.** The browser engine is a small CDP client in this repo.
- **Vendored third-party skills:** they're pinned to commits and contain no executable code (see [Skills](#skills)).
- **Audits in CI:** the `Checks` workflow runs type checks, tests, the skill scan and `npm audit` for the core, the Studio and the video project on every pull request, with read-only permissions and no secrets. Dependabot watches only those three projects. The video project overrides Remotion's pinned `ws` to a patched release.
- **Installer:** `scripts/install.sh` only clones the repo, runs `npm install`, links skill folders and registers the MCP server. Agents are told to download it and show it to the user before running it, never to pipe it into a shell.

## Reporting

This is a private repository. Report vulnerabilities directly to the owner, and don't open public issues for security problems. Include steps to reproduce, the affected version (`di doctor` prints it) and whether any credentials may have been exposed. If a key may have leaked, rotate it first.
