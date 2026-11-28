import fs from 'node:fs';
import path from 'node:path';
import type { DIConfig } from '../config.js';
import type { OrchestrationPlan } from '../types.js';
import { generateDesignTokens } from './tokens-generator.js';
import { generateBrandMarkSvg } from './svg-generator.js';
import { produceDeliverable, type ProducedDeliverable } from './scaffold-generator.js';
import { generateMotionArtifacts } from './motion-engine.js';
import { evaluateDeliverable } from '../evaluation/evaluator.js';
import { GLOBAL_BRAND_SYSTEMS } from '../research/brand-systems.js';

export type WorkflowKind =
  | 'brand-identity'
  | 'saas-product'
  | 'responsive-web'
  | 'design-system'
  | 'ux-research'
  | 'ux-improvement'
  | 'social-campaign'
  | 'motion-interactive'
  | 'frontend-components'
  | 'accessibility-audit'
  | 'advanced-visual'
  | 'reference-design'
  | 'client-deliverable';

export interface WorkflowOutput extends ProducedDeliverable {
  workflow: WorkflowKind;
  extraFiles: string[];
  metadata?: Record<string, unknown>;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function makeWordmarkSvg(title: string, fg: string, accent: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 64" width="360" height="64" role="img" aria-label="${esc(title)} wordmark">
  <rect x="4" y="8" width="48" height="48" rx="12" fill="${accent}" />
  <circle cx="28" cy="32" r="11" fill="none" stroke="#FFFFFF" stroke-width="3" />
  <text x="68" y="40" fill="${fg}" font-family="system-ui, sans-serif" font-size="24" font-weight="700" letter-spacing="-0.02em">${esc(title)}</text>
</svg>
`;
}

function makeMonoMarkSvg(title: string, ink: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="${esc(title)} monochrome mark">
  <rect x="4" y="4" width="56" height="56" rx="14" fill="none" stroke="${ink}" stroke-width="3.5" />
  <circle cx="32" cy="32" r="14" fill="none" stroke="${ink}" stroke-width="3.5" />
  <circle cx="32" cy="32" r="4.5" fill="${ink}" />
</svg>
`;
}

function makeSocialCardSvg(title: string, subtitle: string, w: number, h: number, bg: string, fg: string, accent: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)} social asset">
  <rect width="${w}" height="${h}" fill="${bg}" />
  <circle cx="${Math.round(w * 0.84)}" cy="${Math.round(h * 0.22)}" r="${Math.round(Math.min(w, h) * 0.16)}" fill="${accent}" opacity="0.22" />
  <rect x="64" y="64" width="56" height="6" rx="3" fill="${accent}" />
  <text x="64" y="${Math.round(h * 0.46)}" fill="${fg}" font-family="system-ui, sans-serif" font-size="${Math.round(w * 0.045)}" font-weight="700">${esc(title)}</text>
  <text x="64" y="${Math.round(h * 0.56)}" fill="${fg}" opacity="0.82" font-family="system-ui, sans-serif" font-size="${Math.round(w * 0.023)}">${esc(subtitle.slice(0, 72))}</text>
</svg>
`;
}

/**
 * Multi-Discipline Production Engine:
 * Produces tangible, multi-file deliverables tailored to each design discipline.
 */
export function executeWorkflow(config: DIConfig, plan: OrchestrationPlan, workflow: WorkflowKind): WorkflowOutput {
  const base = produceDeliverable(config, plan);
  const extraFiles: string[] = [];
  const metadata: Record<string, unknown> = {};
  const tokens = generateDesignTokens(plan);
  const colors = tokens.w3cTokens.color as Record<string, { $value: string }>;
  const bg = colors.canvas.$value;
  const surface = colors.surface.$value;
  const fg = colors.textPrimary.$value;
  const muted = colors.textMuted.$value;
  const accent = colors.accentPrimary.$value;
  const accent2 = colors.accentSecondary.$value;

  fs.writeFileSync(base.svgPath, generateBrandMarkSvg(plan.brief.title, accent, accent2), 'utf8');

  if (workflow === 'brand-identity' || workflow === 'social-campaign' || workflow === 'client-deliverable') {
    const wordmarkPath = path.join(base.outputDir, 'brand-wordmark.svg');
    const monoPath = path.join(base.outputDir, 'brand-mono.svg');
    const sqPath = path.join(base.outputDir, 'social-1080x1080.svg');
    const ogPath = path.join(base.outputDir, 'social-1200x630.svg');
    const storyPath = path.join(base.outputDir, 'social-1080x1920.svg');
    const printPath = path.join(base.outputDir, 'print-spec.json');
    const guidelinesPath = path.join(base.outputDir, 'guidelines.html');

    fs.writeFileSync(wordmarkPath, makeWordmarkSvg(plan.brief.title, fg, accent), 'utf8');
    fs.writeFileSync(monoPath, makeMonoMarkSvg(plan.brief.title, fg), 'utf8');
    fs.writeFileSync(sqPath, makeSocialCardSvg(plan.brief.title, plan.brief.description, 1080, 1080, bg, fg, accent), 'utf8');
    fs.writeFileSync(ogPath, makeSocialCardSvg(plan.brief.title, plan.brief.description, 1200, 630, bg, fg, accent2), 'utf8');
    fs.writeFileSync(storyPath, makeSocialCardSvg(plan.brief.title, plan.brief.description, 1080, 1920, bg, fg, accent), 'utf8');
    fs.writeFileSync(
      printPath,
      JSON.stringify({ colorMode: 'CMYK-ready mapping', dpi: 300, bleedMm: 3, safeMarginMm: 5, formats: ['SVG', 'PDF/X-4'] }, null, 2),
      'utf8'
    );
    const guideHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>${esc(plan.brief.title)} Brand Guidelines</title><link rel="stylesheet" href="./tokens.css"/></head><body><div class="container"><header><div class="brand"><img src="./brand-mark.svg" alt="Mark" width="32" height="32"/><span>${esc(plan.brief.title)} Brand Book</span></div><nav aria-label="Guide"><a href="#marks">Logos</a><a href="#colors">Palette</a></nav></header><main id="marks"><h1>${esc(plan.brief.title)} Identity Guidelines</h1><p class="lead">${esc(plan.creativeDirection.rationale)}</p><section class="grid"><div class="card"><h2>Primary Wordmark</h2><img src="./brand-wordmark.svg" alt="Primary wordmark" style="max-width:100%"/></div><div class="card"><h2>Monochrome Mark</h2><img src="./brand-mono.svg" alt="Monochrome mark" width="64" height="64"/></div></section><section id="colors" class="grid"><div class="card"><h2>Canvas</h2><p>${bg}</p></div><div class="card"><h2>Primary Accent</h2><p>${accent}</p></div><div class="card"><h2>Secondary Accent</h2><p>${accent2}</p></div></section></main><footer>${esc(plan.creativeDirection.typographyStrategy)}</footer></div></body></html>`;
    fs.writeFileSync(guidelinesPath, guideHtml, 'utf8');
    extraFiles.push(wordmarkPath, monoPath, sqPath, ogPath, storyPath, printPath, guidelinesPath);
  }

  if (workflow === 'saas-product' || workflow === 'design-system' || workflow === 'frontend-components') {
    const componentsPath = path.join(base.outputDir, 'components.tsx');
    const appJsPath = path.join(base.outputDir, 'app.js');
    const saasHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(plan.brief.title)} — SaaS Workspace</title>
  <link rel="stylesheet" href="./tokens.css" />
  <style>
    .shell { display: grid; grid-template-columns: 240px minmax(0, 1fr); min-height: 100vh; }
    .shell > * { min-width: 0; }
    .side { background: var(--di-bg-surface); border-right: 1px solid var(--di-border-subtle); padding: 20px; display: flex; flex-direction: column; gap: 8px; }
    .nav-row { display: flex; flex-direction: column; gap: 6px; }
    .nav-btn { text-align: left; min-height: 44px; padding: 0 14px; border-radius: 10px; border: 1px solid transparent; background: transparent; color: var(--di-text-muted); font: inherit; font-weight: 500; cursor: pointer; white-space: nowrap; }
    .nav-btn[aria-current="page"] { background: var(--di-bg-elevated); color: var(--di-text-primary); border-color: var(--di-border-subtle); }
    .topbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding: 16px 24px; border-bottom: 1px solid var(--di-border-subtle); }
    .content { padding: 24px; max-width: 100%; }
    .search { min-height: 44px; flex: 1 1 200px; max-width: 320px; width: 100%; padding: 0 14px; border-radius: 10px; border: 1px solid var(--di-border-subtle); background: var(--di-bg-surface); color: var(--di-text-primary); font: inherit; }
    .table-wrap { width: 100%; overflow-x: auto; margin-top: 16px; }
    table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
    th, td { text-align: left; padding: 12px; border-bottom: 1px solid var(--di-border-subtle); }
    @media (max-width: 768px) {
      .shell { grid-template-columns: minmax(0, 1fr); }
      .side { border-right: 0; border-bottom: 1px solid var(--di-border-subtle); padding: 14px 16px; }
      .nav-row { flex-direction: row; flex-wrap: wrap; gap: 8px; }
      .topbar, .content { padding: 16px; }
      .topbar { flex-direction: column; align-items: stretch; }
      .search { max-width: none; flex: none; }
    }
    @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
  </style>
</head>
<body>
  <div class="shell">
    <aside class="side" aria-label="Workspace navigation">
      <div class="brand" style="margin-bottom:8px"><img src="./brand-mark.svg" alt="Logo" width="28" height="28"/><span>${esc(plan.brief.title)}</span></div>
      <div class="nav-row">
        <button class="nav-btn" data-tab="overview" aria-current="page">Overview</button>
        <button class="nav-btn" data-tab="tokens">Design System</button>
        <button class="nav-btn" data-tab="settings">Settings</button>
      </div>
    </aside>
    <div>
      <header class="topbar">
        <input id="filter" class="search" type="search" aria-label="Filter items" placeholder="Filter records..." />
        <button id="themeBtn" class="cta" type="button">Toggle Contrast Mode</button>
      </header>
      <main class="content">
        <span class="eyebrow">${esc(plan.creativeDirection.recommendedStyle)}</span>
        <h1>${esc(plan.brief.title)}</h1>
        <p class="lead">${esc(plan.brief.description)}</p>
        <section id="panel-overview" class="grid">
          <article class="card"><h2>System Health</h2><p>99.94% uptime · Tabular metrics verified</p></article>
          <article class="card"><h2>Accessibility Gate</h2><p>WCAG 2.2 AA contrast &amp; 44px targets active</p></article>
          <article class="card"><h2>Token Architecture</h2><p>3-tier W3C tokens compiled to CSS</p></article>
        </section>
        <div class="table-wrap">
          <table aria-label="Workspace items"><thead><tr><th>Module</th><th>Status</th><th>Latency</th></tr></thead><tbody id="rows">
            <tr><td>Token Engine</td><td>Active</td><td>4ms</td></tr>
            <tr><td>Contrast Auditor</td><td>Verified</td><td>2ms</td></tr>
            <tr><td>Motion Runtime</td><td>Ready</td><td>1ms</td></tr>
          </tbody></table>
        </div>
      </main>
      <footer style="padding: 20px 24px;">DI SaaS Production Scaffold (${esc(plan.taskId)})</footer>
    </div>
  </div>
  <script src="./app.js"></script>
</body>
</html>`;
    const appJs = `document.getElementById('filter')?.addEventListener('input', function (e) {
  var q = e.target.value.toLowerCase();
  document.querySelectorAll('#rows tr').forEach(function (tr) {
    tr.style.display = tr.textContent.toLowerCase().includes(q) ? '' : 'none';
  });
});
document.querySelectorAll('.nav-btn').forEach(function (btn) {
  btn.addEventListener('click', function () {
    document.querySelectorAll('.nav-btn').forEach(function (b) { b.removeAttribute('aria-current'); });
    btn.setAttribute('aria-current', 'page');
  });
});
`;
    const tsx = `import React from 'react';
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> { variant?: 'primary' | 'ghost'; }
export function DIButton({ variant = 'primary', children, ...props }: ButtonProps) {
  return <button {...props} style={{ minHeight: 44, padding: '0 20px', borderRadius: 999, fontWeight: 600, cursor: 'pointer', background: variant === 'primary' ? 'var(--di-accent-primary)' : 'transparent', color: variant === 'primary' ? 'var(--di-on-accent)' : 'var(--di-text-primary)', border: variant === 'ghost' ? '1px solid var(--di-border-subtle)' : 'none' }}>{children}</button>;
}
`;
    fs.writeFileSync(base.htmlPath, saasHtml, 'utf8');
    fs.writeFileSync(appJsPath, appJs, 'utf8');
    fs.writeFileSync(componentsPath, tsx, 'utf8');
    base.html = saasHtml;
    extraFiles.push(appJsPath, componentsPath);
  }

  if (workflow === 'motion-interactive') {
    const bundle = generateMotionArtifacts(accent);
    const motionPath = path.join(base.outputDir, 'motion-choreography.css');
    const runtimePath = path.join(base.outputDir, 'motion-runtime.js');
    const lottiePath = path.join(base.outputDir, 'lottie-badge.json');
    fs.writeFileSync(motionPath, bundle.css, 'utf8');
    fs.writeFileSync(runtimePath, bundle.runtimeJs, 'utf8');
    fs.writeFileSync(lottiePath, JSON.stringify(bundle.lottieJson, null, 2), 'utf8');
    const motionHtml = base.html
      .replace('</head>', `  <link rel="stylesheet" href="./motion-choreography.css" />\n</head>`)
      .replace('</body>', `  <script src="./motion-runtime.js"></script>\n</body>`);
    fs.writeFileSync(base.htmlPath, motionHtml, 'utf8');
    base.html = motionHtml;
    extraFiles.push(motionPath, runtimePath, lottiePath);
  }

  if (workflow === 'advanced-visual') {
    const genJsPath = path.join(base.outputDir, 'generative-art.js');
    const genHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>${esc(plan.brief.title)} — Generative Visual</title><link rel="stylesheet" href="./tokens.css"/></head><body><div class="container"><header><div class="brand"><img src="./brand-mark.svg" alt="Mark" width="32" height="32"/><span>${esc(plan.brief.title)}</span></div><nav aria-label="Controls"><button id="toggleBtn" class="cta" type="button">Pause / Play</button></nav></header><main><h1>${esc(plan.brief.title)}</h1><p class="lead">${esc(plan.brief.description)}</p><canvas id="di-canvas" width="960" height="420" style="width:100%;height:auto;border-radius:16px;border:1px solid var(--di-border-subtle);background:${surface}" aria-label="Interactive procedural generative canvas"></canvas></main><footer>Reduced-motion aware Canvas 2D generative engine</footer></div><script src="./generative-art.js"></script></body></html>`;
    const genJs = `(function(){
  var c = document.getElementById('di-canvas'); if(!c) return;
  var ctx = c.getContext('2d');
  var running = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var t = 0;
  function draw(){
    ctx.fillStyle = '${bg}'; ctx.fillRect(0,0,c.width,c.height);
    for(var i=0;i<36;i++){
      var x = (i/36)*c.width + Math.sin(t + i*0.4)*24;
      var y = c.height*0.5 + Math.cos(t*0.8 + i*0.3)*110;
      ctx.beginPath(); ctx.arc(x, y, 6 + (i%4)*3, 0, Math.PI*2);
      ctx.fillStyle = i%2===0 ? '${accent}' : '${accent2}';
      ctx.globalAlpha = 0.75; ctx.fill();
    }
    ctx.globalAlpha = 1;
    if(running){ t += 0.02; requestAnimationFrame(draw); }
  }
  document.getElementById('toggleBtn')?.addEventListener('click', function(){ running = !running; if(running) draw(); });
  draw();
})();`;
    fs.writeFileSync(base.htmlPath, genHtml, 'utf8');
    fs.writeFileSync(genJsPath, genJs, 'utf8');
    base.html = genHtml;
    extraFiles.push(genJsPath);
  }

  if (workflow === 'ux-research' || workflow === 'ux-improvement') {
    const flawedHtml = `<html><body><div><h3>Old Unstyled Form</h3><p>Let us delve into a seamless experience!</p><span style="color:#777;background:#888">Low contrast hint</span></div></body></html>`;
    const beforeAudit = evaluateDeliverable({
      target: 'before-ux-audit.html',
      html: flawedHtml,
      colorPairs: [{ name: 'Hint text', foreground: '#777777', background: '#888888' }],
    });
    const afterAudit = evaluateDeliverable({
      target: base.htmlPath,
      html: base.html,
      css: base.css,
      colorPairs: base.colorPairs,
    });
    const uxPath = path.join(base.outputDir, 'ux-research-audit.json');
    const improvedPath = path.join(base.outputDir, 'improved.html');
    fs.writeFileSync(improvedPath, base.html, 'utf8');
    const uxReport = {
      title: plan.brief.title,
      beforeScore: beforeAudit.overallScore,
      afterScore: afterAudit.overallScore,
      improvementDelta: afterAudit.overallScore - beforeAudit.overallScore,
      defectsFixed: beforeAudit.recommendations,
      methodology: ['Nielsen 10 Heuristics', 'Norman Affordance/Feedback', 'WCAG 2.2 AA Contrast', 'Anti-AI-Slop Gate'],
    };
    fs.writeFileSync(uxPath, JSON.stringify(uxReport, null, 2), 'utf8');
    metadata.beforeScore = beforeAudit.overallScore;
    metadata.afterScore = afterAudit.overallScore;
    extraFiles.push(uxPath, improvedPath);
  }

  if (workflow === 'reference-design') {
    const queryLower = `${plan.brief.title} ${plan.brief.description}`.toLowerCase();
    const refBrand =
      GLOBAL_BRAND_SYSTEMS.find((b) => queryLower.includes(b.brand.toLowerCase())) || GLOBAL_BRAND_SYSTEMS[5]; // Stripe/Linear benchmark
    const refPath = path.join(base.outputDir, 'reference-analysis.json');
    fs.writeFileSync(
      refPath,
      JSON.stringify({
        referenceBrand: refBrand.brand,
        systemName: refBrand.systemName,
        extractedPrinciples: {
          philosophy: refBrand.philosophy,
          visualHierarchy: refBrand.visualHierarchy,
          typography: refBrand.typography,
          colorSystem: refBrand.colorSystem,
          spacingAndGrid: refBrand.spacingAndGrid,
          motionLanguage: refBrand.motionLanguage,
        },
        copyrightNote: 'Original DI implementation applying public architectural principles without copying proprietary brand assets.',
      }, null, 2),
      'utf8'
    );
    metadata.referenceBrand = refBrand.brand;
    extraFiles.push(refPath);
  }

  void muted;
  return { ...base, workflow, extraFiles, metadata };
}
