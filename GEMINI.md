# GEMINI.md

All agent guidance for this repository lives in [AGENTS.md](AGENTS.md) — read it first.

Gemini-specific notes:
- Gemini CLI: add DI under `mcpServers` in `~/.gemini/settings.json` (`di connect gemini-cli` prints the block).
- Gemini as DI's own model: `DI_LLM_PROVIDER=google` + `GEMINI_API_KEY` (uses Google's OpenAI-compatible endpoint).
