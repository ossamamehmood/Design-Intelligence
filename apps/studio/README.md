# DI Studio

The web studio for Design Intelligence: describe anything, get a finished, on-brand design. Bring any AI key, free or paid.

- **Landing page** at `/`, **studio** at `/studio`.
- **14 formats:** landing page, web app screen, dashboard, mobile app, poster, social post, carousel, story, pitch deck, brand identity, logo concepts, email, design system, motion piece.
- **DI's brain on the server:** the deterministic engine (brief → 3 directions → contrast-solved tokens) and the skills DI's router picked for each format are compiled into `lib/engine/engine.mjs` and `lib/brain.json`. The model writes the design inside DI's system; it doesn't invent one.
- **Any key:** paste a key and DI detects the provider, verifies it, discovers its models and ranks them for design work. With several keys it writes with the strongest and rotates on rate limits, empty credit, bad keys or outages, inside one request. 19 providers plus any OpenAI-compatible or local endpoint (Ollama, LM Studio).
- **Explore 3 directions** in parallel, spread across your keys, then refine by chat, quick actions or inline text editing.
- **Quality audit** in the preview: contrast, hierarchy, overflow, placeholder copy, clichés, emoji icons, gradient/glass overuse, monotonous rhythm, missing alt text and pause controls. One click sends the issues back for a fix.
- **Exports:** Figma (native SVG paste, or the DI Figma plugin in `apps/figma-plugin`), PNG/JPEG (every slide), PDF (page per slide), SVG, HTML, React (`.tsx`), tokens (CSS, DTCG JSON, Tailwind v4).
- **Learning:** ratings with tags become anonymous GitHub issues (opt-in). The weekly `DI evolve` workflow retrains `data/public/learned.json`; rebuild the brain to ship it to the Studio.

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
3. Optional: set `NEXT_PUBLIC_SITE_URL` to your domain for correct Open Graph links.

No environment secrets are needed: users bring their own keys. `/api/generate` streams for up to 300 seconds (`maxDuration`), which Vercel supports with Fluid compute.
