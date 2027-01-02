# DI project memory

Start here if you are an agent or a person picking up work on Design Intelligence (DI). Then read:

- [STATE.md](STATE.md): what is live, what is unfinished, known limits.
- [HISTORY.md](HISTORY.md): what changed in each release and why.
- [../AGENTS.md](../AGENTS.md): the rules for working in this repository. They win over anything here.

## What DI is

A design studio that runs on free AI models. A brief goes in, a finished, audited, self-contained HTML design comes out.
Website: https://di-studio.vercel.app. Hosted MCP server: https://di-studio.vercel.app/mcp.

## Map

| Where | What |
|---|---|
| `src/` | The root package: CLI, local MCP server, tools, design engine, audit, learning core (`src/learning/core.ts`) |
| `apps/studio/` | DI Studio (Next.js on Vercel): website, editor, `/api/generate`, hosted MCP (`app/api/mcp`, `lib/mcpServer.ts`), OAuth and discovery |
| `skill-library/`, `skills/` | Vetted design skills. Add with `scripts/vendor-skills.ts` and a plan file, never by hand |
| `scripts/evolve.ts` | The learning step, run every 2 hours by `.github/workflows/evolve.yml` |
| `integrations/` | Ready-made configs for other apps (`npm run interop`) |

## Things that are easy to get wrong

- `apps/studio/lib/engine/learning.ts` and `brain.json` are generated. Edit the source, then `cd apps/studio && npm run brain`.
- Data branches: `di-learning` (learning events and the published model) and `di-shares` (encrypted share links). Do not merge them into `main`.
- Refine must edit, not redesign (`apps/studio/lib/refine.ts`). It keeps the page's own theme and rejects patches that lose most of the page.
- Generated HTML only runs in a sandboxed frame without same-origin access. Keep it that way: `.di` files and connector designs rely on it.
- Learning is a bandit over prompts, models and remembered page structures. No model weights are trained.

## Before you finish

Run `npm run lint && npm test` in the root and in `apps/studio`, then `npm run build` in `apps/studio`. Update STATE.md and HISTORY.md with what you changed.
