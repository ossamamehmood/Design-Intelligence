# Security Policy — DESIGN INTELLIGENCE (DI)

## Separation of Public Engine and Private Knowledge

- `data/private/`, `data/clients/`, `.env`, `*.sqlite`, and `output/` are gitignored and MUST NEVER be committed to the public repository.
- Global design knowledge (`global`, `technical`) is stored in `data/public/knowledge.sqlite`.
- Personal design profiles, previous project inventories, Figma portfolio trackers, and client work are stored in `data/private/`.

## Credentials

- Configure `FIGMA_ACCESS_TOKEN` and `GITHUB_TOKEN` via `.env` (see `.env.example`) or environment variables.
- Never hardcode tokens or API keys in source files.
