# DESIGN INTELLIGENCE (DI)

Autonomous AI Design Agent, Creative Intelligence System, and Design Engineering Platform.

## Architecture Overview

- **Dual-Partition Knowledge Engine (`src/knowledge/`)**: SQLite-backed (`node:sqlite`) persistent store separating `global` and `technical` knowledge (`data/public/knowledge.sqlite`) from `personal`, `previous_projects`, `client`, `project_specific`, and `experimental` knowledge (`data/private/knowledge.sqlite`, gitignored).
- **TF-IDF Semantic Retrieval & Validated Learning Loop (`src/knowledge/search.ts`, `learning-loop.ts`)**: Selective context retrieval with versioned history and evaluation-gated learning.
- **25-Specialist Multi-Agent Orchestrator (`src/agents/registry.ts`, `src/orchestrator/orchestrator.ts`)**: Dynamically selects the minimal relevant specialist set, matches installed Antigravity skills, and chooses context-appropriate visual styles.
- **Connectors & Ingestion (`src/connectors/`, `src/ingestion/`)**:
  - `FigmaConnector`: Official Figma REST API discovery + persistent `figma-review-tracker.json`.
  - `GitHubConnector`: GitHub repository and file ingestion.
  - `SkillDiscoveryEngine`: Indexes local Antigravity skills (`~/.agents/skills`) into `skill-registry.json`.
- **Design Production & Quality Control (`src/production/`, `src/evaluation/`)**: Generates W3C Design Tokens, CSS variables, SVG brand marks, and responsive accessible HTML scaffolds, then evaluates them with exact WCAG 2.2 contrast math, semantic landmark checks, and `prefers-reduced-motion` verification.

## Quick Start

```bash
npm install
npm run lint
npm test
npm run dev -- init
npm run dev -- status
npm run dev -- produce "AI Analytics SaaS" "High-contrast data-heavy B2B dashboard"
npm run serve
```

## Implementation Status

| Capability | State | Notes |
| --- | --- | --- |
| Dual-Partition SQLite Knowledge Store | Implemented & Tested | `node:sqlite`, versioned history |
| Global & Technical Knowledge Base | Implemented & Tested | HCI, WCAG 2.2, Graphic/Print, Motion, Styles |
| Personal Profile & Project Library | Implemented & Tested | Seeded from Minimsam, LeadPure-AI, NEXORA, holoflux, CODSOFT |
| Antigravity Skill Discovery | Implemented & Tested | Indexes `~/.agents/skills` |
| 25-Specialist Orchestrator | Implemented & Tested | Dynamic specialist + style selection |
| Design Production & WCAG Evaluator | Implemented & Tested | Tokens, SVG, HTML/CSS, WCAG 2.2 AA/AAA math |
| Figma Account-Wide Portfolio Discovery | Blocked by Permissions | Requires `FIGMA_ACCESS_TOKEN` in `.env` (`figma_figma` MCP only supports file-scoped `fileKey` calls) |
