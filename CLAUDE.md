# CLAUDE.md

All agent guidance for this repository lives in [AGENTS.md](AGENTS.md) — read it first.

Claude-specific notes:
- To use DI from Claude Code: `claude mcp add design-intelligence --scope user -- node <repo>/dist/mcp.js` (after `npm run build`), or `npx tsx <repo>/src/mcp.ts` without building.
- DI's own Claude adapter (`src/ai/llm.ts`) uses the official `@anthropic-ai/sdk`, defaults to `claude-opus-5-5` with effort `high`, and enables server-side refusal fallbacks (`fallbacks: "default"`) on first-party models that support them. Set `DI_LLM_PROVIDER=anthropic` + `ANTHROPIC_API_KEY` to use Claude as DI's creative brain.
