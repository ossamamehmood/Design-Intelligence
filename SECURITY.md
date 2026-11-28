# Security & Privacy — DESIGN INTELLIGENCE (DI)

## Data separation

- `data/private/`, `data/clients/`, `.env`, `*.sqlite`, and `output/` are gitignored and must never be committed.
- Public engineering knowledge (`global`, `technical`) lives in `data/public/`. Your personal profile, previous projects, Figma tracker, feedback, preference weights, skill approvals and the LLM model cache live in `data/private/`.

## Credentials

- Keys and tokens come from `.env` or the environment (see `.env.example`). Never hardcode them.
- **LLM use is opt-in:** a key in the environment does nothing until `DI_LLM_PROVIDER` is set. `auto` only considers keys that exist solely for inference; `GITHUB_TOKEN` and `HF_TOKEN` are never used.
- **Outbound redaction:** before any text goes to a model provider, DI removes key/token patterns (Anthropic, OpenAI, GitHub, Figma, AWS, Google, Slack, Hugging Face, private keys, bearer tokens), the values of secret-named environment variables, and your home-directory path.
- Tool results returned to external agents get the same redaction.

## Private knowledge

- It reaches an LLM only when the provider runs locally, or when you set `DI_LLM_SHARE_PRIVATE=1`.
- It is returned to agents only for local callers, and only when you set `DI_EXPOSE_PRIVATE=1`.
- It is never returned over HTTP. `/api/search` and the knowledge tool are limited to public domains for remote callers.

## Network exposure

- `di serve` binds `127.0.0.1` by default and refuses any other address unless `DI_API_TOKEN` is set. The token is checked in constant time, as `Authorization: Bearer …` or as a `/t/<token>/` path prefix for clients that can't send headers.
- MCP over HTTP:
  - Rejects foreign `Origin` headers (403) unless listed in `DI_ALLOWED_ORIGINS`.
  - Checks that protocol, method and name headers match the body.
  - Does not mint or trust session IDs.
- Files:
  - Remote callers can only reach the DI output folder. Paths are resolved through `realpath`, so symlinks can't escape.
  - Local callers may also use the DI folder, a working directory inside your home folder, and `DI_ALLOWED_ROOTS`.
  - Audit URLs are limited to localhost unless `DI_ALLOW_REMOTE_URLS=1`.
- Request bodies are capped at 2 MB, and served deliverables carry `nosniff` and a restrictive CSP.

## Skills and scripts

- Every indexed skill is scanned for risky patterns (remote shell pipes, `Invoke-Expression`, dynamic eval, base64-to-shell). Flagged skills can't be loaded through the tool layer.
- Scripts run only after a person approves the skill locally (`di skills approve <name>`). Agents can't approve themselves.
- Approval pins the list of scripts; a script added later needs re-approval.
- Approved scripts run in a fresh temp directory with a minimal environment (no API keys or tokens) and a 60 s timeout, with output capped. Remote callers can't run scripts unless `DI_ALLOW_REMOTE_SKILL_EXEC=1`.

## AI critique patches

Vision-model CSS suggestions are kept only when all of these hold:

- They target classes that exist on the page.
- They use allow-listed properties only.
- They contain no `url()`, `!important`, braces or markup.
- Re-auditing doesn't lower the QA score.

## Reporting

This is a private repository. Report issues directly to the owner.
