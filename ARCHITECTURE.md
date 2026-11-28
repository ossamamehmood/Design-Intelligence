# Architecture — DESIGN INTELLIGENCE (DI)

## 1. Unified DI Brain (`src/knowledge/` & `src/brain/`)

DI separates public engineering intelligence from private user/client data across two SQLite databases:

- **`data/public/knowledge.sqlite`** (`global`, `technical` domains + `knowledge_edges` Knowledge Graph):
  - Core HCI, WCAG 2.2, Graphic/Print, Typography/Color, Motion, and Visual Styles knowledge
  - 16 Global Brand Design Systems (`Apple`, `Google Material 3`, `Microsoft Fluent 2`, `IBM Carbon`, `Shopify Polaris`, `Stripe`, `Linear`, `Vercel Geist`, `Airbnb`, `Atlassian`, `Figma`, `Notion`, `GOV.UK`, `GitHub Primer`, `Raycast`, `Spotify`)
  - UI/UX Pro Max structured CSV datasets (`styles`, `colors`, `typography`, `ui-reasoning`, `ux-guidelines`)
  - 44+ vetted research sources with SHA-256 hash change detection
  - 835+ active local skills + vetted MIT/Apache-2.0 external skills (security-audited)
- **`data/private/knowledge.sqlite`** (gitignored — `personal`, `previous_projects`, `client`, `project_specific`, `experimental` domains):
  - Personal Design Profile derived from `Minimsam`, `LeadPure-AI`, `NEXORA`, `holoflux-gesture-engine`, `CODSOFT`, and extracted Figma files (`g4oG7218x0sE41QHFmqwyx`)
  - Validated project learnings

## 2. Autonomous Execution & Self-Healing Loop (`src/orchestrator/autonomous-runner.ts`)

1. **Understand & Retrieve**: `DIOrchestrator.plan()` queries the unified Brain across all domains, applies clean skill rules, and chooses a context-appropriate visual language.
2. **Produce**: `executeWorkflow()` generates discipline-specific files (`index.html`, `tokens.json`, `tokens.css`, SVG logos/social assets, React TSX components, Lottie JSON, Canvas 2D generative scripts, UX audit reports).
3. **Evaluate**: `evaluateDeliverable()` runs WCAG 2.2 contrast math, semantic landmark checks, `:focus-visible`, `prefers-reduced-motion`, and `auditAntiSlop()`.
4. **Remediate**: If any check fails or score < 95, `executeAutonomousProject()` patches missing accessibility/motion safeguards and re-evaluates.
5. **Live Browser Verification**: `renderInHeadlessBrowser()` captures `preview-desktop.png` (`1280x800`) and `preview-mobile.png` (`390x844`) via local Microsoft Edge/Chrome and inspects the live rendered DOM.
6. **Learn**: `recordValidatedLearning()` writes validated decisions into `knowledge.sqlite` with version history.
