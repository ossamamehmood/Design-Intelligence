# DI Studio

The web studio for Design Intelligence: describe anything, get a finished, on-brand design. Bring any AI key, free or paid.

- **Landing page** at `/`, **studio** at `/studio`.
- **14 formats:** landing page, web app screen, dashboard, mobile app, poster, social post, carousel, story, pitch deck, brand identity, logo concepts, email, design system, motion piece.
- **DI's brain on the server:** the deterministic engine (brief → 3 directions → contrast-solved tokens) and the skills DI's router picked for each format are compiled into `lib/engine/engine.mjs` and `lib/brain.json`. The model writes the design inside DI's system; it doesn't invent one.
- **Any key:** paste a key and DI detects the provider, verifies it, discovers its models and ranks them for design work. With several keys it writes with the strongest and rotates on rate limits, empty credit, bad keys or outages, inside one request. 19 providers plus any OpenAI-compatible or local endpoint (Ollama, LM Studio).
- **Explore 3 directions** in parallel, spread across your keys, then refine by chat, quick actions or inline text editing.
- **30 styles in 6 families**, routed from the brief or picked in the studio (`lib/styles.ts`), and **brand kits** read from a website or the brand's own DESIGN.md, tokens or CSS (`/api/brand-kit`), kept in the browser.
- **Quality audit** in the preview: one focal point, type levels, the Inter budget, contrast, hierarchy, overflow, placeholder copy, clichés, emoji icons, gradient/glass overuse, monotonous rhythm, missing alt text and pause controls. One click sends the issues back for a fix.
- **Exports:** Figma (native SVG paste, or the DI Figma plugin in `apps/figma-plugin`), PNG/JPEG (every slide), PDF (page per slide), SVG, HTML, React (`.tsx`), tokens (CSS, DTCG JSON, Tailwind v4).
- **Self-learning:** the Studio records anonymous picks, exports, refines, ratings and model outcomes (`/api/learn`), the `DI evolve` workflow retrains and evolves every 2 hours, and the Studio reads the new model and prompt strategies live from the `di-learning` branch (no redeploy). Users can switch it off in the studio.

## Security

- Keys are stored only in the user's browser (localStorage) and sent with each request to `/api/generate`, which forwards them to the provider and never stores or logs them.
- Generated designs run in an iframe sandboxed **without** same-origin access, so model-written code can't read keys or the app. The app talks to it only through a postMessage bridge (`lib/client/bridge.ts`).

## Run locally

```bash
cd apps/studio
npm install
npm run dev            # http://localhost:3000
```

After changing DI's skills, engine or learned model, rebuild the brain (needs the repo root's dependencies: `npm install` at the root first):

```bash
npm run brain
```

## Deploy to Vercel

1. Import the GitHub repo in Vercel.
2. Set **Root Directory** to `apps/studio` (framework: Next.js, detected automatically).
3. Environment variables:
   - `DI_LEARN_GITHUB_TOKEN` (recommended): a fine-grained GitHub token with **Contents: Read and write** on this repository only. It lets `/api/learn` store anonymous learning events on the `di-learning` branch. Without it the Studio works but doesn't learn.
   - `DI_LEARN_SALT` (recommended): any random string; it makes the anonymous per-source ids unguessable.
   - `NEXT_PUBLIC_SITE_URL` (optional): your domain, for Open Graph links.

**Free models, no setup.** The Studio designs out of the box with no key, no sign-up and no environment variables. It uses free models that need no key at all:

| Provider | What it gives | Limits we measured |
|---|---|---|
| Kilo Gateway | NVIDIA Nemotron 3.5 Super VL and Lightning, ERNIE 5.5, Particle and other `:free` models | About 200 requests an hour per IP; some models get busy upstream |
| OVHcloud AI Endpoints | Qwen 3.5, DeepSeek V4, GPT-OSS and more, hosted in the EU | About 2 requests a minute per model |
| Pollinations | A fast GPT model | 1,500 tokens per reply, one request every 15 s (long pages take several calls) |
| BlockRun | Poolside Laguna, NVIDIA Nemotron Bolt, MiniMax M3.1 Flash and more | Busy at peak times |
| VLM Run Gateway | Open models such as Qwen and Gemma | 10 a minute, 100 a day per IP |
| FLM (community) | Whichever model the server picks | No published terms |
| GrexLabs (community) | Models marked `:free` | About 100 a day per IP; no published privacy detail |
| ch.at | One small model | Last resort |

How DI uses them:

- **Picks per job.** Each request is scored for the job (a social post is short, a landing page or deck is long, a refine has to fit the whole design in context): measured quality, whether the model can finish in time, speed, how many continuation calls it would need, and what DI has learned about that model on that kind of job.
- **Switches on trouble.** Rate limits (it reads "retry in N seconds" and waits that long), quota errors, a model that goes silent, one that only thinks and never writes, and replies that fail the quality check all move to the next model. A model that stops mid-design hands its partial work to the next one, which finishes it instead of starting over.
- **Spreads the work.** The three directions of an "Explore 3 directions" run go to different providers, and each provider is paced so one visitor never trips its limit.
- **Checks the result.** Every design gets a server-side craft score, an in-browser audit (contrast, hierarchy, overflow, AI-slop tells), and a visual critique from a free vision model, with a one-click "Apply the critic's fix".
- **Keeps measuring.** `npm run test:models` (in `apps/studio`, with the Studio running) makes every free model design real pages, renders and judges them, and with `--write lib/free-models.json` stores quality, speed and failures. The "DI measure free models" workflow does this daily and publishes the results to the `di-learning` branch, which the Studio reads every 10 minutes. Critic scores from real use also flow into learning, so models that make better work rise on their own.

Visitors' own keys (Anthropic, OpenAI, Gemini, Groq and more) always go first when added, and the free pool backs them up. You can also add free-tier keys you own to widen the pool:

| Variable | Free key from | Notes |
|---|---|---|
| `GEMINI_API_KEY` | aistudio.google.com/apikey | Flash and Pro models |
| `GROQ_API_KEY` | console.groq.com/keys | Very fast; Kimi K2, GPT-OSS 120B, Llama |
| `CEREBRAS_API_KEY` | cloud.cerebras.ai | Very fast; Qwen3 Coder, GPT-OSS |
| `OPENROUTER_API_KEY` | openrouter.ai/keys | Only `:free` models are used |
| `NVIDIA_API_KEY` | build.nvidia.com | Kimi K2, Qwen3 Coder, DeepSeek |
| `KILO_API_KEY` | app.kilo.ai | Higher limits on the same Kilo models |
| `GITHUB_MODELS_TOKEN` | github.com/settings/tokens (Models: read) | GPT-4.1 and others, short outputs |
| `MISTRAL_API_KEY`, `SAMBANOVA_API_KEY`, `HF_TOKEN`, `POLLINATIONS_API_KEY` | each provider's console | Extra capacity |
| `DI_FREE_CUSTOM` | your own server | `https://host/v1|key|model-a,model-b; ...` (Ollama, vLLM) |
| `DI_FREE_DAILY_LIMIT` | | Designs per visitor per day on the pool (default 60) |
| `DI_FREE_KEYLESS=off` | | Turns off the keyless providers |
| `DI_FREE_DISABLE` | | Comma-separated provider ids to leave out |
| `DI_CRITIQUE_DAILY_LIMIT` | | Visual critiques per visitor per day (default 80) |

**Photos without a watermark, free.** Pictures in designs are painted by free image Spaces on Hugging Face (Z-Image Turbo, FLUX.1 Schnell, Stable Diffusion 3.5 Turbo, SDXL Lightning, Qwen Image), the same Gradio apps that also serve as MCP servers. DI reads each Space's published API and fills its inputs in by name, so a new Space is just its name. They are tried three ways, and only if all three miss does a photo fall back to keyless Pollinations with its watermark:

1. On the server with `HF_TOKEN` (the token's free GPU minutes), cached on the CDN for a year.
2. On the server with no key (the server's anonymous allowance).
3. From the visitor's own browser, on the visitor's own free allowance. No key, nothing through DI's server, and capacity that grows with every visitor.

A caller that runs out of free GPU time rests for a while, so DI stops asking and moves on at once. `DI_IMAGE_SPACES` adds Spaces (`owner/name` or `owner/name:endpoint`, comma-separated), ahead of the built-in ones.

Optional free keys add more sources ahead of the Spaces:

| Variable | Free key from | What it gives |
|---|---|---|
| `PEXELS_API_KEY` | pexels.com/api | Real stock photos, searched by subject (200 an hour). Pexels asks apps that use its API to link back to Pexels |
| `POLLINATIONS_API_KEY` | enter.pollinations.ai | Z-Image Turbo, FLUX.2 Klein and FLUX.1 Schnell, no watermark. `POLLINATIONS_IMAGE_MODELS` changes the order |
| `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN` | dash.cloudflare.com (token with Workers AI) | FLUX.1 Schnell in the free daily Workers AI allowance |
| `TOGETHER_API_KEY` | api.together.ai | The free FLUX.1 Schnell endpoint (`TOGETHER_IMAGE_MODEL` if Together renames it) |

`HF_TOKEN` also adds Hugging Face text and vision models, which spend its small monthly credits.

**Select and change one part.** Press *Select & change*, click any heading, card, photo or whole section in the preview (*Wider* takes the block around it), and say what should change. Only that element goes to the models, with the page's own CSS, through `/api/region`: two free models write it at once and the first good answer is spliced back in place, so the rest of the page stays byte for byte the same and a change lands in seconds instead of a full rewrite. A photo whose description the model keeps keeps its picture; a new description gets a new one.

**Remove a photo's background.** Select a photo and press *Remove background*. Free BiRefNet Spaces on Hugging Face (MIT) cut out the subject, first on the server with `HF_TOKEN` (`/api/cutout`, 6 a minute per visitor), then from the visitor's own browser with no key. The cut-out is stored in the design as a small transparent WebP and kept out of model prompts (`lib/assets.ts` swaps it for a short token and puts it back after every refine).

**PowerPoint export.** *Export → PowerPoint (.pptx)* builds each page (each slide of a deck or carousel) from DI's exact layers: shapes with fills, corners, strokes and shadows, photos, icons, and editable text boxes in the design's fonts with the same line breaks. It opens in PowerPoint, Keynote and Google Slides.

**Which model does which job.** `/api/free?roles=1` shows the models on each job right now, best first: design (per format), refine, vision (the critic and reference images) and photo, plus every free tier the site hasn't switched on yet with where to get its key. Keys never appear in it. Adding a model is one entry; see [Adding models](#adding-models).

Check the pool any time: `/api/free?kind=landing` shows how DI ranks free models for a job, `/api/free?all=1` lists every free model (never keys), `/api/free?probe=1` pings every key, and `/api/free?probe=design` runs a real design through the pool and reports which model delivered. Respect each provider's terms for free tiers. For evolved strategies, add the repo secret `DI_EVOLVE_API_KEY` (any Anthropic or OpenAI-compatible key; optional `DI_EVOLVE_BASE_URL`, `DI_EVOLVE_MODEL`) in GitHub, not Vercel. `/api/generate` streams for up to 300 seconds (`maxDuration`), which Vercel supports with Fluid compute.

## Adding models

Everything is a registry, so a new free model or provider is one entry, and DI ranks, paces and rests it like the rest.

- **A text provider** (OpenAI-compatible, Anthropic or Gemini wire): one entry in `lib/providers.ts` with its `baseUrl`, `defaults`, `maxOut` and the `env` variables for its key. Set `keyless: true` and a `freeOnly` filter if it answers without a key. Its free models are then discovered live from its catalogue, measured by the daily workflow and ranked per format.
- **A vision model**: one line in `VISION` in `lib/vision.ts`. Free models in keyless catalogues that accept images join on their own.
- **A free image Space**: its name in `SPACES` in `lib/images/gradio.ts` (or `DI_IMAGE_SPACES`). DI reads the Space's API and fills the prompt, seed and size in by name.
- **A background-removal Space**: its name and endpoint in `CUTOUT_SPACES` in `lib/images/gradio.ts`. The picture goes into its image input as a data URL; the last file it returns is the cut-out.
- **An image source**: a file in `lib/images/sources/` that exports an `ImageSource` (`id`, the `env` it needs, `free`, `keyUrl`, and `run()`, which returns the picture or throws `Busy` when out of quota), plus one line in `SOURCES` in `lib/images/index.ts`. Paid services such as Higgsfield fit the same shape if you ever want one; DI only ships free ones.

## Tests

- `npm test`: the real `/api/generate` route against a local mock provider that fails on demand (rate limits, quota, silence, cut-off replies, dropped connections, think-only models, junk output). No network.
- `npm run bench -- --base http://localhost:3100 --against http://localhost:3200`: di-bench, 30 fixed briefs across 12 formats and 6 style families, run on two builds side by side with real fonts loaded. `--save-baseline` stores a release's scores; the gate fails a drop of more than 8 points in any format or 4 overall.
- `npm run fonts`: rebuilds `lib/fonts.json` from the type pairings (Google's design MCP for classification and mood, Chromium for width and x-height).
- `npm run test:models -- --kinds social,landing [--providers kilo,ovh] [--shots dir]`: live tests of every free model on real designs. Needs the Studio running with `DI_TEST_PIN=1` (default base `http://localhost:3100`).
