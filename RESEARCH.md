# Comparative Research Report — Global Design Intelligence Systems

This document summarizes the 14+ reference projects researched and evaluated while architecting **DESIGN INTELLIGENCE (DI)**.

| Project / Repo | License | Core Strengths | Key Limitations | DI Integration / Improvement |
| --- | --- | --- | --- | --- |
| **UI/UX Pro Max** (`nextlevelbuilder/ui-ux-pro-max-skill`, `uupm.cc`) | Open Source | Fast offline BM25 search over structured CSVs (`styles`, `colors`, `typography`, `ui-reasoning`, `ux-guidelines`) + `MASTER.md` pattern | Static recommendations only; no personal Figma/GitHub memory, no production engine, no browser QA, no learning loop | Imported structured CSV intelligence into DI Brain (`uupm-importer.ts`) + added personal/Figma memory, production, and headless browser QA |
| **Anthropic Skills** (`anthropics/skills`, 201k★) | Apache-2.0 / Source | Clean progressive-disclosure `SKILL.md` spec (`frontend-design`, `brand-guidelines`, `canvas-design`, `algorithmic-art`) | Standalone skills without shared knowledge graph or cross-skill state | Adopted `SKILL.md` standard + unified all 835 active skills into one SQLite Brain |
| **Impeccable** (`pbakaus/impeccable`) | Open Source | Anti-AI-slop design critic and polish vocabulary | Focused on review/critique rather than end-to-end brand/motion/SaaS production | Built native `auditAntiSlop()` gate directly into DI's automated evaluation loop |
| **Jakub Krehel Skills** (`jakubkrehel/skills`) | MIT | Modular interface polish (`better-ui`, `better-typography`, `better-colors`, `better-motion`, `better-accessibility`, `better-layout`, `better-writing`) | Requires manual skill invocation per concern | Vetted, downloaded, and integrated all 7 into DI Brain so DI applies them automatically |
| **Taste Skill** (`Leonxlnx/taste-skill`) | MIT | Art direction & layout variance beyond generic templates | Single-skill scope | Vetted, downloaded, and integrated into DI Brain |
| **GSAP & GSAP Skills** (`greensock/GSAP`, `greensock/gsap-skills`, 19k★) | MIT (skills) | Authoritative timeline, ScrollTrigger, React `useGSAP`, and performance rules | Motion-only | Vetted, downloaded, and integrated 6 official GSAP skills into DI Brain |
| **Motion & AI Kit** (`motiondivision/motion`, `motiondivision/ai-kit`, 35k★) | MIT | Physics-based spring & layout animations for React/JS | React/JS focused | Paired with GSAP in DI's Motion Strategy selector |
| **Three.js & R3F** (`mrdoob/three.js`, `pmndrs/react-three-fiber`) | MIT | WebGL/GLSL 3D & spatial experiences | High complexity without performance guardrails | Integrated with `holoflux-gesture-engine` & `Minimsam` Three.js learnings |
| **shadcn/ui** (`shadcn-ui/ui`, 129k★) | MIT | Composable, accessible Radix + Tailwind primitives | Copy-paste component model | Used as reference for DI's accessible component generation |
| **axe-core** (`dequelabs/axe-core`, 7.9k★) | MPL-2.0 | Industry-standard WCAG accessibility rule engine | Requires DOM runtime | Combined with DI's exact WCAG 2.2 contrast math & headless Edge/Chrome DOM checks |
| **Vercel Agent Skills** (`vercel-labs/agent-skills`) | Open Source | Concise `web-design-guidelines` & React performance rules | Review-focused | Integrated into DI's technical & QA evaluation criteria |
| **Style Dictionary / W3C Tokens** | Apache-2.0 | 3-tier token compilation (primitive -> semantic -> component) | Build-tool only | Implemented native W3C JSON + CSS custom properties generator in DI |
