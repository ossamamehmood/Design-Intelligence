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

**Free model pool (recommended).** So visitors can design with no key at all, add the free-tier keys you own as environment variables. DI discovers each provider's free models, ranks them, and rotates across all of them (and across several keys per provider, comma-separated) whenever one is rate limited, out of quota or down. Long designs on short-output free models are finished automatically with continuation calls. Visitors' own keys always go first; the pool backs them up.

| Variable | Free key from | Notes |
|---|---|---|
| `GEMINI_API_KEY` | aistudio.google.com/apikey | Best free quality; Flash and Pro models |
| `GROQ_API_KEY` | console.groq.com/keys | Very fast; Kimi K2, GPT-OSS 120B, Llama |
| `CEREBRAS_API_KEY` | cloud.cerebras.ai | Very fast; Qwen3 Coder, GPT-OSS |
| `OPENROUTER_API_KEY` | openrouter.ai/keys | Only `:free` models are used |
| `NVIDIA_API_KEY` | build.nvidia.com | Kimi K2, Qwen3 Coder, DeepSeek |
| `GITHUB_MODELS_TOKEN` | github.com/settings/tokens (Models: read) | GPT-4.1 and others, short outputs |
| `MISTRAL_API_KEY`, `SAMBANOVA_API_KEY`, `HF_TOKEN`, `POLLINATIONS_API_KEY` | each provider's console | Extra capacity |
| `DI_FREE_CUSTOM` | your own server | `https://host/v1|key|model-a,model-b; ...` (Ollama, vLLM) |
| `DI_FREE_DAILY_LIMIT` | | Designs per visitor per day on the pool (default 40) |
| `DI_FREE_KEYLESS=off` | | Disables the keyless last-resort provider |

Check the pool any time: `/api/free` lists providers and models (never keys), `/api/free?probe=1` pings every key, and `/api/free?probe=design` runs a real design through the pool and reports which model delivered. Respect each provider's terms for free tiers. For evolved strategies, add the repo secret `DI_EVOLVE_API_KEY` (any Anthropic or OpenAI-compatible key; optional `DI_EVOLVE_BASE_URL`, `DI_EVOLVE_MODEL`) in GitHub, not Vercel. `/api/generate` streams for up to 300 seconds (`maxDuration`), which Vercel supports with Fluid compute.
