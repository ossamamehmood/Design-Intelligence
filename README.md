<p align="center">
  <img src="./assets/di-banner.svg" alt="DESIGN INTELLIGENCE (DI)" width="100%" />
</p>

# DESIGN INTELLIGENCE (DI)

**An autonomous AI design intelligence, creative research engine, and multi-discipline design engineering platform.**

DI unifies personal Figma & GitHub project history, 835+ audited local Antigravity skills, vetted MIT/Apache-2.0 external skills (including `jakubkrehel/skills`, `Leonxlnx/taste-skill`, `greensock/gsap-skills`, `google-labs-code/stitch-skills`), UI/UX Pro Max structured CSVs, and 16 global brand design systems into one central **DI Brain** (`node:sqlite` + Knowledge Graph) coupled with real multi-file production and live headless browser QA.

---

## Core Modules

| Area | Directory / Module | Purpose |
| --- | --- | --- |
| **DI Brain & Knowledge Graph** | `src/knowledge/`, `src/brain/` | Dual-partition SQLite store (`public` vs `private`), TF-IDF retrieval, graph edges, and validated learning loop |
| **Research & Brand Intelligence** | `src/research/` | Permanent source registry (44+ vetted repos/specs) with hash-based change detection + 16 global brand systems |
| **Skill Engineering & Matrix** | `src/ingestion/`, `src/capabilities/` | Full `SKILL.md` + `references/` inspection, security scanner, external importer, and Honest Capability Matrix |
| **Orchestrator & Auto-Runner** | `src/orchestrator/` | 25-specialist selector, context-aware Creative Director, and self-healing quality loop (`executeAutonomousProject`) |
| **Multi-Discipline Production** | `src/production/` | W3C Design Tokens, multi-variant SVGs, brand guidelines, interactive SaaS workspaces, Lottie/CSS motion, Canvas 2D generative art |
| **Evaluation & Browser QA** | `src/evaluation/` | Exact WCAG 2.2 contrast math, Anti-AI-Slop detector, and live headless Edge/Chrome Desktop (`1280x800`) & Mobile (`390x844`) rendering |
| **Connectors** | `src/connectors/` | Figma REST API resumable portfolio discovery/ingestion + GitHub connector |
| **CLI & DI Studio** | `src/cli.ts`, `src/server.ts` | Unified CLI and local web studio (`http://localhost:4173`) |

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Typecheck & build
npm run lint
npm run build

# 3. Run full test suite (including 8 real-world projects + headless Edge browser QA)
npm test

# 4. Sync the unified DI Brain (plus optional --external and --online flags)
npm run dev -- brain sync --external

# 5. Execute an autonomous design workflow
npm run dev -- workflow brand-identity "Meridian Studio" "Editorial identity and social campaign"
npm run dev -- workflow saas-product "Pulse Metrics" "High-contrast B2B analytics workspace"
npm run dev -- workflow motion-interactive "Kinetic Lab" "Scroll choreography and Lottie motion"

# 6. Inspect the Honest Capability Matrix or launch DI Studio
npm run dev -- matrix
npm run serve
```

---

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — System design, dual-partition storage, Knowledge Graph, and execution flow
- [RESEARCH.md](./RESEARCH.md) — Comparative evaluation of UI/UX Pro Max, Anthropic Skills, Impeccable, GSAP, Motion, and 10+ ecosystems
- [CAPABILITIES.md](./CAPABILITIES.md) — Honest Capability Matrix with lifecycle states, dependencies, and limitations
- [SECURITY.md](./SECURITY.md) — Credential isolation, private knowledge protection, and untrusted script auditing
- [CHANGELOG.md](./CHANGELOG.md) — Version history
