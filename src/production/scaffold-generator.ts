import fs from 'node:fs';
import path from 'node:path';
import type { DIConfig } from '../config.js';
import type { OrchestrationPlan } from '../types.js';
import { generateDesignTokens } from './tokens-generator.js';
import { generateBrandMarkSvg } from './svg-generator.js';

export interface ProducedDeliverable {
  outputDir: string;
  htmlPath: string;
  tokensJsonPath: string;
  tokensCssPath: string;
  svgPath: string;
  html: string;
  css: string;
  colorPairs: Array<{ name: string; foreground: string; background: string }>;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function produceDeliverable(config: DIConfig, plan: OrchestrationPlan): ProducedDeliverable {
  const outDir = path.join(config.outputDir, plan.taskId);
  fs.mkdirSync(outDir, { recursive: true });

  const tokens = generateDesignTokens(plan);
  const accentPrimary = (tokens.w3cTokens.color as Record<string, { $value: string }>).accentPrimary.$value;
  const accentSecondary = (tokens.w3cTokens.color as Record<string, { $value: string }>).accentSecondary.$value;
  const svg = generateBrandMarkSvg(plan.brief.title, accentPrimary, accentSecondary);

  const css = `${tokens.css}
*, *::before, *::after { box-sizing: border-box; }
html { font-size: 16px; }
body {
  margin: 0;
  background: var(--di-bg-canvas);
  color: var(--di-text-primary);
  font-family: var(--di-font-body);
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}
.container { max-width: 1120px; margin: 0 auto; padding: 24px; }
header { display: flex; align-items: center; justify-content: space-between; padding: 16px 0; border-bottom: 1px solid var(--di-border-subtle); }
.brand { display: flex; align-items: center; gap: 12px; font-family: var(--di-font-display); font-weight: 700; font-size: 1.125rem; }
nav { display: flex; gap: 20px; }
nav a { color: var(--di-text-muted); text-decoration: none; font-weight: 500; transition: color 180ms var(--di-ease-out); }
nav a:hover { color: var(--di-text-primary); }
:focus-visible { outline: 2px solid var(--di-accent-primary); outline-offset: 3px; border-radius: 4px; }
.hero { padding: 72px 0 48px; }
.eyebrow { display: inline-block; font-size: 0.8125rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--di-text-muted); margin-bottom: 12px; }
h1 { font-family: var(--di-font-display); font-size: clamp(2.25rem, 5vw, 3.75rem); line-height: 1.08; letter-spacing: -0.025em; margin: 0 0 18px; max-width: 18ch; }
.lead { font-size: 1.125rem; color: var(--di-text-muted); max-width: 60ch; margin: 0 0 28px; }
.cta { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 24px; border-radius: 999px; background: var(--di-accent-primary); color: var(--di-on-accent); font-weight: 600; text-decoration: none; border: none; cursor: pointer; transition: transform 180ms var(--di-ease-out), opacity 180ms var(--di-ease-out); }
.cta:hover { transform: translateY(-1px); opacity: 0.94; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 20px; margin-top: 32px; }
.card { background: var(--di-bg-surface); border: 1px solid var(--di-border-subtle); border-radius: var(--di-radius-card); padding: 24px; }
.card h2 { font-family: var(--di-font-display); font-size: 1.125rem; margin: 0 0 8px; }
.card p { margin: 0; color: var(--di-text-muted); font-size: 0.95rem; }
footer { margin-top: 64px; padding: 24px 0; border-top: 1px solid var(--di-border-subtle); color: var(--di-text-muted); font-size: 0.875rem; }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; }
}
`;

  const specialistCards = plan.selectedSpecialists
    .slice(0, 6)
    .map(
      (s) => `      <article class="card">
        <h2>${escapeHtml(s.name)}</h2>
        <p>${escapeHtml(s.mission)}</p>
      </article>`
    )
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(plan.brief.title)} — DESIGN INTELLIGENCE</title>
  <link rel="stylesheet" href="./tokens.css" />
</head>
<body>
  <div class="container">
    <header>
      <div class="brand">
        <img src="./brand-mark.svg" alt="${escapeHtml(plan.brief.title)} logo" width="32" height="32" />
        <span>${escapeHtml(plan.brief.title)}</span>
      </div>
      <nav aria-label="Primary navigation">
        <a href="#overview">Overview</a>
        <a href="#specialists">Specialists</a>
        <a href="#criteria">Quality Gates</a>
      </nav>
    </header>
    <main id="overview">
      <section class="hero">
        <span class="eyebrow">${escapeHtml(plan.creativeDirection.recommendedStyle)}</span>
        <h1>${escapeHtml(plan.brief.title)}</h1>
        <p class="lead">${escapeHtml(plan.brief.description)}</p>
        <a class="cta" href="#specialists">Explore Architecture</a>
      </section>
      <section id="specialists" class="grid" aria-label="Active Specialist Agents">
${specialistCards}
      </section>
    </main>
    <footer id="criteria">
      Generated by DESIGN INTELLIGENCE (${escapeHtml(plan.taskId)}) · Style: ${escapeHtml(plan.creativeDirection.recommendedStyle)}
    </footer>
  </div>
</body>
</html>
`;

  const htmlPath = path.join(outDir, 'index.html');
  const tokensJsonPath = path.join(outDir, 'tokens.json');
  const tokensCssPath = path.join(outDir, 'tokens.css');
  const svgPath = path.join(outDir, 'brand-mark.svg');

  fs.writeFileSync(htmlPath, html, 'utf8');
  fs.writeFileSync(tokensJsonPath, JSON.stringify(tokens.w3cTokens, null, 2), 'utf8');
  fs.writeFileSync(tokensCssPath, css, 'utf8');
  fs.writeFileSync(svgPath, svg, 'utf8');

  return {
    outputDir: outDir,
    htmlPath,
    tokensJsonPath,
    tokensCssPath,
    svgPath,
    html,
    css,
    colorPairs: tokens.colorPairs,
  };
}
