# Connect DESIGN INTELLIGENCE to any AI

DI exposes one tool registry (28 tools) through every interface modern AI systems speak. Pick the row that matches your AI; `di connect <id>` prints the exact config with your local paths.

> Build once first: `npm install && npm run build` (creates `dist/mcp.js`). Without building, replace `node <repo>/dist/mcp.js` with `npx tsx <repo>/src/mcp.ts`.

## 1. AI assistants and coding agents (MCP)

| AI / client | Transport | `di connect` id | Where the config goes |
|---|---|---|---|
| Claude Desktop | stdio | `claude-desktop` | `claude_desktop_config.json` |
| Claude Code | stdio | `claude-code` | `claude mcp add …` or `.mcp.json` |
| claude.ai (web/mobile) custom connector | HTTP | `chatgpt` (same HTTPS setup) | Settings → Connectors → Add custom connector |
| ChatGPT (developer mode connectors) | HTTP | `chatgpt` | Settings → Connectors → Advanced → Developer mode |
| OpenAI Codex CLI / IDE | stdio | `codex` | `~/.codex/config.toml` |
| GitHub Copilot (VS Code agent mode) | stdio | `vscode` | `.vscode/mcp.json` |
| Cursor | stdio | `cursor` | `~/.cursor/mcp.json` |
| Windsurf | stdio | `windsurf` | `~/.codeium/windsurf/mcp_config.json` |
| Gemini CLI | stdio | `gemini-cli` | `~/.gemini/settings.json` |
| Cline / Roo Code | stdio | `cline` | `cline_mcp_settings.json` |
| Continue | stdio | `continue` | `~/.continue/config.yaml` |
| Zed | stdio | `zed` | `settings.json` → `context_servers` |
| Goose | stdio | `goose` | `~/.config/goose/config.yaml` |
| opencode | stdio | `opencode` | `opencode.json` |
| LM Studio (with any local model) | stdio | `lmstudio` | `mcp.json` |
| OpenAI Agents SDK | stdio | `openai-agents` | Python code |
| LangChain / LangGraph | stdio | `langchain` | `langchain-mcp-adapters` |

DI's MCP server is **dual-era**: it speaks the stateless 2026-07-28 protocol (`server/discover`, per-request `_meta` versioning) and the classic `initialize` handshake (2024-11-05, 2025-03-26, 2025-06-18, 2025-11-25), so old and new clients both work.

### Remote (HTTP) setup for ChatGPT and claude.ai

Hosted assistants can't launch local programs; they need an HTTPS URL.

```bash
# 1. In .env (use a long random value)
DI_API_TOKEN=<random-40+-characters>
# 2. Start DI (binds 127.0.0.1:4173)
npm run serve
# 3. Expose it with an HTTPS tunnel you trust, e.g.
cloudflared tunnel --url http://127.0.0.1:4173
```

Connector URL: `https://<tunnel-host>/t/<DI_API_TOKEN>/mcp`, no extra auth. Clients that can send headers can use `https://<tunnel-host>/mcp` with `Authorization: Bearer <DI_API_TOKEN>`.

Anyone with the token URL can use DI while the tunnel runs, so stop the tunnel when you're done. Over HTTP, DI never returns private knowledge, refuses paths outside its output folder, and does not offer the skill-script runner.

## 2. Any model API with function calling

Use this for DeepSeek, GLM/Z.ai, Qwen, Kimi, MiniMax, Mistral, Groq, xAI, OpenRouter, Together, Fireworks, Ollama, vLLM, Azure OpenAI or anything else with tools. Give the model DI's tool schemas, then execute the calls it makes through DI:

```bash
di tools --format openai    > di-tools.openai.json     # OpenAI-compatible APIs (most providers)
di tools --format anthropic > di-tools.anthropic.json  # Claude Messages API
di tools --format gemini    > di-tools.gemini.json     # Gemini functionDeclarations
```

Run each tool call your model returns with `di call <name> '<arguments json>'`, or `POST /api/tools/<name>` with the arguments as the JSON body. Pre-generated copies live in `integrations/`.

## 3. DI's own agent, driven by any provider

DI can run itself with the model of your choice (35 providers built in):

```bash
DI_LLM_PROVIDER=deepseek  DEEPSEEK_API_KEY=…  di agent "Brand identity and landing page for a Lisbon bakery"
DI_LLM_PROVIDER=zai       ZAI_API_KEY=…       di agent "…"      # GLM (international)
DI_LLM_PROVIDER=zhipu     ZHIPUAI_API_KEY=…   di agent "…"      # GLM (China)
DI_LLM_PROVIDER=qwen      DASHSCOPE_API_KEY=… di agent "…"
DI_LLM_PROVIDER=moonshot  MOONSHOT_API_KEY=…  di agent "…"      # Kimi
DI_LLM_PROVIDER=anthropic ANTHROPIC_API_KEY=… di agent "…"      # Claude (default claude-opus-5-5)
DI_LLM_PROVIDER=openai    OPENAI_API_KEY=…    di agent "…"
DI_LLM_PROVIDER=google    GEMINI_API_KEY=…    di agent "…"
DI_LLM_PROVIDER=ollama                        di agent "…"      # local, free, private
DI_LLM_PROVIDER=custom DI_LLM_BASE_URL=https://any-openai-compatible/v1 DI_LLM_API_KEY=… DI_LLM_MODEL=… di agent "…"
```

The same setting also gives `di project` (and the `di_design_project` tool) an LLM creative brain. It refines the brief, art-directs the choice between concepts, writes copy (checked against a banned-cliché list, with one rewrite attempt), and, with `--critique`, reviews screenshots with vision. A critique patch is kept only if QA doesn't get worse.

| Protocol | Providers |
|---|---|
| Anthropic Messages | Anthropic (Claude), and Anthropic-compatible endpoints via `DI_LLM_KIND=anthropic` |
| OpenAI Chat Completions | OpenAI, Google Gemini, DeepSeek, Z.ai GLM, Zhipu GLM, Qwen (intl + CN), Moonshot Kimi, MiniMax, Mistral, xAI Grok, Groq, OpenRouter, Together, Fireworks, DeepInfra, Cerebras, SambaNova, Perplexity (no tools), NVIDIA NIM, Hugging Face, GitHub Models, Azure OpenAI, Baidu Qianfan, Tencent Hunyuan, ByteDance Ark (Doubao), StepFun, 01.AI Yi, Baichuan, SiliconFlow, Ollama, LM Studio, vLLM, llama.cpp, Jan, and any `custom` endpoint |

`di llm providers` shows which keys are present (never their values). `di llm test --provider <id>` checks chat and tool calling end to end.

**DI never turns on an LLM just because a key exists**: you opt in with `DI_LLM_PROVIDER`. General-purpose tokens (`GITHUB_TOKEN`, `HF_TOKEN`) are never used for inference.

## 4. HTTP workflow tools (OpenAPI)

ChatGPT custom GPT Actions, Dify, Coze, n8n, Zapier, Make and LangChain OpenAPI toolkits can import `https://<host>/openapi.json` (27 operations, within the 30-action limit for GPTs). Use Bearer auth with `DI_API_TOKEN`. Each operation is `POST /api/tools/<name>` and returns `{ ok, summary, data, files[], images[] }`, with download URLs under `/files/…`.

## 5. One-line requests and skills, from any client

The simplest integration is one tool: pass the user's words verbatim to **`di_do`** (or use the MCP prompt **`design`**). DI detects the job, keeps every value the user typed, picks the skills and runs the right tool. From a shell, run `di "<anything>"`.

DI routes every task to the right skills, so the calling AI doesn't need to know the library. All 1,803 indexed skills are reachable everywhere, and 113 of them ship inside the repo:

| Client | Use skills with |
|---|---|
| Any MCP client | **Prompts:** `design_with_skills` (plan → load → produce), and `use_skill` (any skill with its full `SKILL.md` attached; skill names autocomplete). **Resources:** `di://skills/<name>`, with DI and vetted packs listed. |
| Function calling, REST, MCP tools | `di_skill_plan` (best skills for a task, with key rules, precedence and the DI tool that enforces each), `di_search_skills`, `di_load_skill`, `di_read_skill_resource` |
| Shell | `di skills plan "<task>"`, `di skills search <q>`, `di skills load <name>` |
| Whole projects | `di_design_project` plans skills automatically and returns them under `skills` (set `use_skills: false` to skip) |

**Precedence travels with every plan.** The user's explicit instructions come first, then accessibility and legal requirements, then DI's verified design system, then skill guidance. Only rules from DI and vetted packs are injected into model prompts. Skills from your local library are suggested by name, for the agent to load and judge. See [SECURITY.md](../SECURITY.md#skills).

## 6. Agent instruction files

| File | Read by |
|---|---|
| `AGENTS.md` | Codex, Cursor, Copilot, Jules, Amp, Devin, Zed, Warp, Factory, opencode and others (the shared standard) |
| `CLAUDE.md` | Claude Code (points to AGENTS.md) |
| `GEMINI.md` | Gemini CLI (points to AGENTS.md) |
| `.github/copilot-instructions.md` | GitHub Copilot |
| `.cursor/rules/design-intelligence.mdc` | Cursor |
| `skills/design-intelligence/SKILL.md` | Agent-Skills-compatible agents (copy the folder into the agent's skills directory) |
| `llms.txt` | LLM-oriented site/repo index |

## Not included

A2A (Agent2Agent) moved to v1.0 with new version negotiation. Rather than ship a half-compatible endpoint, DI leaves A2A out for now; any A2A agent that can call MCP or HTTP tools can use DI today.
