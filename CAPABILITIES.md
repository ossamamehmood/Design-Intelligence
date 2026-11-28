# Capability Matrix — DESIGN INTELLIGENCE (DI)

> This document reflects verified runtime status from `src/capabilities/capability-matrix.ts` and `npm test`. No inflated or fabricated metrics.

| Capability | Discipline | Status | Tested | Key Deliverables | Known Limitations |
| --- | --- | --- | --- | --- | --- |
| Unified DI Brain & Knowledge Graph | Core Intelligence | `production_ready` | Yes | `knowledge.sqlite`, `brain-manifest.json` | Uses TF-IDF/BM25 lexical + graph scoring rather than external neural embeddings |
| Permanent Research & Brand Systems DB | Research & Strategy | `production_ready` | Yes | `research-sources.json`, `brand-systems.json` | Live GitHub star refresh requires network access |
| Multi-Concept Creative Direction | Creative Direction | `production_ready` | Yes | `OrchestrationPlan` | Subjective art-direction nuance benefits from human review |
| Brand Identity, Logo SVGs & Social Campaigns | Graphic & Brand Design | `production_ready` | Yes | `brand-mark.svg`, `brand-wordmark.svg`, `brand-mono.svg`, `guidelines.html`, `print-spec.json`, `social-*.svg` | CMYK press PDF requires external RIP/print workflow |
| Multi-View SaaS Workspace & W3C Design System | UI/UX & Product Design | `production_ready` | Yes | `index.html`, `app.js`, `tokens.json`, `tokens.css`, `components.tsx` | TSX components are standalone scaffolds |
| Motion Choreography & Lottie JSON | Motion & Animation | `production_ready` | Yes | `motion-choreography.css`, `motion-runtime.js`, `lottie-badge.json` | Complex AE Bodymovin rigs require external AE/Lottie editor |
| Generative 2D Canvas Visuals | Generative & 3D | `production_ready` | Yes | `index.html`, `generative-art.js` | Full Blender 3D scenes require local Blender MCP |
| UX Heuristic Audit & Self-Healing Remediation | UX Research & HCI | `production_ready` | Yes | `ux-research-audit.json`, `improved.html` | Does not replace human usability sessions |
| Live Browser Desktop/Mobile & WCAG 2.2 QA | Accessibility & QA | `production_ready` | Yes | `preview-desktop.png`, `preview-mobile.png`, evaluation report | Requires local Edge or Chrome |
| Figma Portfolio Discovery & Deep Extraction | Design Tools | `blocked` | Yes | `figma-review-tracker.json`, SQLite entries | Library file `g4oG7218x0sE41QHFmqwyx` extracted; team `/projects` listing blocked without `projects:read` token scope |
| Blender 3D & Remotion MP4 Export | 3D & Video | `blocked` | No | `.blend`, `.mp4` | Blender MCP & Remotion/FFmpeg binaries not installed in environment |
