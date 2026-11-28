---
name: design-intelligence
description: Produce professional, verified design work with DESIGN INTELLIGENCE (DI) — brand identities, logos, websites/landing pages, dashboards, mobile app screens, design systems and tokens, social media sets, posters, pitch decks, HTML emails, motion title cards and generative art — and audit/fix any web page for accessibility and visual quality in a real browser. Use when the user asks to design, brand, style, mock up, make a deck/poster/social post, build a design system, choose colors or fonts, or check a page's accessibility/contrast.
license: Proprietary (owner's private repository)
compatibility: Requires Node.js 22.12+ and a Chromium-based browser (Chrome, Edge or Chromium) for rendering. Works offline; an LLM provider is optional.
---

# DESIGN INTELLIGENCE

DI is an autonomous design studio. Prefer its MCP tools when they are connected (`di_*`). Otherwise use its CLI from a shell. `DI_HOME` below is the folder that contains DI's `package.json`.

## Produce work

```bash
cd "$DI_HOME" && npx tsx src/cli.ts project "<brief>" [--deliverables brand-identity,landing-page] [--color #0F766E] [--mode dark]
```

Deliverables: `brand-identity`, `landing-page`, `portfolio`, `ecommerce`, `dashboard`, `mobile-app`, `design-system`, `social-campaign`, `poster`, `business-card`, `presentation`, `email`, `motion`, `generative-art`. They are auto-detected from the brief when omitted.

The command prints JSON: `outputDir` (under `$DI_HOME/output/`), the three concepts and the chosen one, every file, and QA scores. Open `review.html` in the output folder for the presentation board.

To supply your own copy, use the tool form:

```bash
npx tsx src/cli.ts call di_design_project @input.json
```

`input.json` example: `{"brief": "...", "content": {"heroHeadline": "...", "heroSubhead": "...", "features": [{"title": "...", "body": "...", "icon": "bolt"}]}}`

## Parts and checks

```bash
npx tsx src/cli.ts call di_creative_directions '{"brief":"..."}'
npx tsx src/cli.ts call di_color_palette '{"seed_color":"#5A5CFF","contrast_level":"AA"}'
npx tsx src/cli.ts call di_check_contrast '{"pairs":[{"foreground":"#777777","background":"#FFFFFF"}]}'
npx tsx src/cli.ts call di_audit_design '{"target":"path/to/page.html"}'
npx tsx src/cli.ts call di_fix_design '{"target":"path/to/page.html"}'
```

## Rules

- Report only file paths that DI returned.
- Tell the user that copy, metrics and testimonials are sample content to replace before publishing.
- After delivery, ask for a 1–5 rating and record it: `npx tsx src/cli.ts feedback <taskId> <rating> "<note>"`.
