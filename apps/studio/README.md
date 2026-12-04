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

Users bring their own AI keys, so no model keys are needed on the server. For evolved strategies, add the repo secret `DI_EVOLVE_API_KEY` (any Anthropic or OpenAI-compatible key; optional `DI_EVOLVE_BASE_URL`, `DI_EVOLVE_MODEL`) in GitHub, not Vercel. `/api/generate` streams for up to 300 seconds (`maxDuration`), which Vercel supports with Fluid compute.
