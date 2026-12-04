# DI Studio

The web studio for Design Intelligence: describe anything, get a finished, on-brand design. Bring any AI key, free or paid.

- **Landing page** at `/`, **studio** at `/studio`.
- **14 formats:** landing page, web app screen, dashboard, mobile app, poster, social post, carousel, story, pitch deck, brand identity, logo concepts, email, design system, motion piece.
- **DI's brain on the server:** the deterministic engine (brief → 3 directions → contrast-solved tokens) and the skills DI's router picked for each format are compiled into `lib/engine/engine.mjs` and `lib/brain.json`. The model writes the design inside DI's system; it doesn't invent one.
- **Any key:** paste a key and DI detects the provider, verifies it, discovers its models and ranks them for design work. With several keys it writes with the strongest and rotates on rate limits, empty credit, bad keys or outages, inside one request. 19 providers plus any OpenAI-compatible or local endpoint (Ollama, LM Studio).
- **Explore 3 directions** in parallel, spread across your keys, then refine by chat, quick actions or inline text editing.
- **Quality audit** in the preview: contrast, hierarchy, overflow, placeholder copy, clichés, emoji icons, gradient/glass overuse, monotonous rhythm, missing alt text and pause controls. One click sends the issues back for a fix.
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
| LLM7 | Turbo-tier models | A small hourly allowance |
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

Check the pool any time: `/api/free?kind=landing` shows how DI ranks free models for a job, `/api/free?all=1` lists every free model (never keys), `/api/free?probe=1` pings every key, and `/api/free?probe=design` runs a real design through the pool and reports which model delivered. Respect each provider's terms for free tiers. For evolved strategies, add the repo secret `DI_EVOLVE_API_KEY` (any Anthropic or OpenAI-compatible key; optional `DI_EVOLVE_BASE_URL`, `DI_EVOLVE_MODEL`) in GitHub, not Vercel. `/api/generate` streams for up to 300 seconds (`maxDuration`), which Vercel supports with Fluid compute.

## Tests

- `npm test`: the real `/api/generate` route against a local mock provider that fails on demand (rate limits, quota, silence, cut-off replies, dropped connections, think-only models, junk output). No network.
- `npm run test:models -- --kinds social,landing [--providers kilo,ovh] [--shots dir]`: live tests of every free model on real designs. Needs the Studio running with `DI_TEST_PIN=1` (default base `http://localhost:3100`).
