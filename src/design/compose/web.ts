/**
 * Web composition engine: section library + page archetypes rendered from
 * (DesignSystemBundle, PageContent). Output is static, accessible HTML that uses the shared
 * token + base CSS layer. Section variants are chosen by the concept's archetype.
 */
import type { DesignSystemBundle, HeroVisualPlan } from '../system.js';
import type { PageContent } from './content.js';
import { areaChartSvg, barChartSvg, donutSvg, generativeArtSvg, icon, seedFrom, seriesFor, styleForArchetype } from './visuals.js';
import { wcagContrast } from '../color/oklch.js';
import { scrimAlphaFor, shaderCanvasHtml, type ShaderId } from '../three/shaders.js';
import { sceneMarkup, type SceneId, type ScenePalette } from '../three/scenes.js';

export const esc = (s: string) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface PageShellOpts {
  title: string;
  description: string;
  bodyClass: string;
  css?: string;
  theme?: 'light' | 'dark';
  dir?: 'ltr' | 'rtl';
}

export function pageShell(b: DesignSystemBundle, opts: PageShellOpts, body: string): string {
  const scripts = ['assets/app.js', ...(body.includes('data-shader=') ? ['assets/shader-bg.js'] : []), ...(body.includes('data-scene3d') ? ['assets/scene3d.js'] : [])];
  const progress = b.motion.scrollProgress && /page-(landing|portfolio)/.test(opts.bodyClass) ? '<div class="scroll-progress" aria-hidden="true"></div>\n' : '';
  return `<!DOCTYPE html>
<html lang="en" dir="${opts.dir ?? 'ltr'}"${opts.theme ? ` data-theme="${opts.theme}"` : ''} data-motion="${b.motion.intensity}" data-motion-reveal="${b.motion.reveal}" data-motion-media="${b.motion.mediaReveal}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(opts.title)}</title>
<meta name="description" content="${esc(opts.description)}">
<meta name="theme-color" content="${b.theme.accent}">
<link rel="icon" href="assets/logo-mark.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${esc(b.type.fontsUrl)}">
<link rel="stylesheet" href="assets/tokens.css">
<link rel="stylesheet" href="assets/styles.css">
${opts.css ? `<style>\n${opts.css}\n</style>` : ''}
</head>
<body class="${opts.bodyClass}">
<a class="skip-link" href="#main">Skip to content</a>
${progress}${body}
${scripts.map((s) => `<script src="${s}" defer></script>`).join('\n')}
</body>
</html>
`;
}

// ---------------------------------------------------------------- Motion & 3D helpers
export function splitAttr(b: DesignSystemBundle): string {
  return b.motion.textReveal !== 'none' ? ` data-split="${b.motion.textReveal}"` : '';
}

export function shaderPalette(b: DesignSystemBundle, preset: ShaderId, onDark: boolean): [string, string, string, string] {
  const s = b.colors.scales;
  const t = b.theme;
  if (preset === 'dots' || preset === 'topo') return onDark ? [t.canvas, t.accent, s.brand[300], s.neutral[600]] : [t.canvas, t.accent, s.neutral[400], s.neutral[300]];
  if (onDark) return [t.canvas, t.accent, s.secondary[400], s.brand[800]];
  if (preset === 'waves') return [t.canvas, s.brand[200], s.secondary[300], s.brand[400]];
  if (preset === 'grain') return [s.brand[50], s.brand[300], s.secondary[200], s.neutral[300]];
  return [s.brand[100], t.accent, s.secondary[300], s.brand[300]];
}

export function scenePalette(b: DesignSystemBundle): ScenePalette {
  const dark = b.mode === 'dark';
  const t = b.theme;
  const s = b.colors.scales;
  return { accent: t.accent, secondary: s.secondary[dark ? 400 : 500], light: s.brand[200], deep: s.brand[800], ink: dark ? t.textSecondary : t.textMuted, base: dark ? t.canvas : t.surfaceSunken, dark };
}

/** Chooses the hero visual for an archetype/industry: crisp UI mockup, generative art, live shader, or 3D scene. */
export function planHeroVisual(b: DesignSystemBundle, industry: string, override: 'auto' | 'mockup' | 'art' | 'shader' | '3d' = 'auto'): HeroVisualPlan {
  const a = b.archetype.id;
  const expressive = b.motion.intensity === 'expressive';
  const sceneFor = (): SceneId =>
    ['logistics', 'travel'].includes(industry) ? 'globe'
      : ['playful-pop', 'retro-modern', 'neo-brutalist'].includes(a) ? 'shapes'
        : ['quiet-luxury', 'soft-organic', 'nordic-calm', 'gallery-avant'].includes(a) ? 'orb'
          : a === 'dark-tech-luxe' ? (['ai', 'devtools', 'web3'].includes(industry) ? 'particles' : 'knot')
            : ['swiss-precision', 'data-dense-pro'].includes(a) || ['fintech', 'saas'].includes(industry) ? 'device' : 'knot';
  const shaderFor = (): ShaderId =>
    ({ 'editorial-warmth': 'topo', 'gallery-avant': 'flow', 'retro-modern': 'dots', 'quiet-luxury': 'grain', 'soft-organic': 'grain', 'nordic-calm': 'waves', 'dark-tech-luxe': 'flow', 'playful-pop': 'mesh', 'bold-sport': 'aurora', 'neo-brutalist': 'dots' } as Record<string, ShaderId>)[a] ?? 'mesh';
  if (override === 'mockup') return { kind: 'mockup' };
  if (override === 'art') return { kind: 'art' };
  if (override === 'shader') return { kind: 'shader', shader: shaderFor(), background: b.mode === 'dark' ? shaderFor() : undefined };
  if (override === '3d') return { kind: 'scene', scene: sceneFor() };
  if (b.motion.intensity === 'none' || a === 'civic-accessible') return { kind: ['swiss-precision', 'data-dense-pro'].includes(a) ? 'mockup' : 'art' };
  if (a === 'dark-tech-luxe') return ['ai', 'devtools', 'web3'].includes(industry) && expressive ? { kind: 'scene', scene: 'particles', background: 'flow' } : { kind: 'mockup', background: 'flow' };
  if (expressive && ['logistics', 'travel'].includes(industry)) return { kind: 'scene', scene: 'globe' };
  if (['swiss-precision', 'data-dense-pro'].includes(a)) return { kind: 'mockup' };
  if (a === 'quiet-luxury') return expressive ? { kind: 'scene', scene: 'orb' } : { kind: 'shader', shader: 'grain' };
  if (a === 'playful-pop') return expressive ? { kind: 'scene', scene: 'shapes' } : { kind: 'shader', shader: 'mesh' };
  if (['neo-brutalist', 'bold-sport'].includes(a)) return { kind: 'art' };
  return { kind: 'shader', shader: shaderFor() };
}

function markInline(markSvg: string, label: string): string {
  return markSvg.replace(/role="img" aria-label="[^"]*"/, `aria-hidden="true" focusable="false"`).replace(/width="64" height="64"/, '') + `<span class="sr-only">${esc(label)}</span>`;
}

export function siteHeader(b: DesignSystemBundle, c: PageContent, markSvg: string, links = c.navLinks, cta = c.primaryCta): string {
  return `<header class="site-header">
  <div class="container nav">
    <a class="brand" href="#top" aria-label="${esc(c.brand)} home">${markInline(markSvg, '')}<span>${esc(c.brand)}</span></a>
    <nav aria-label="Primary"><ul class="nav-links">${links.map((l) => `<li><a href="#${slug(l)}">${esc(l)}</a></li>`).join('')}</ul></nav>
    <div class="nav-actions"><a class="btn btn-secondary" href="#contact">Sign in</a><a class="btn btn-primary" href="#cta">${esc(cta)}</a></div>
  </div>
</header>`;
}

/** Art palette: brand tones for fills; ink is reserved for strokes/dots so compositions never go heavy-black. */
export function artPalette(b: DesignSystemBundle) {
  const t = b.theme;
  const s = b.colors.scales;
  return b.mode === 'dark'
    ? { bg: t.surfaceSunken, ink: t.textPrimary, colors: [t.accent, s.secondary[400], s.brand[300], s.brand[700]] }
    : { bg: t.surfaceSunken, ink: t.textPrimary, colors: [t.accent, s.secondary[500], s.brand[200], s.brand[800]] };
}

/** Token-driven product UI mockup used in tech/finance/data heroes. Decorative (aria-hidden). */
export function productMockup(b: DesignSystemBundle, c: PageContent): string {
  const t = b.theme;
  const series = seriesFor(seedFrom(c.brand), 12, 1200, 0.05);
  const chart = areaChartSvg({ series, labels: MONTHS, color: t.accent, grid: t.borderSubtle, text: t.textMuted, title: 'Trend', height: 180, draw: b.motion.chartDraw });
  const kpis = c.stats.slice(0, 3);
  const count = b.motion.countUp ? ' data-count' : '';
  return `<div class="mockup" aria-hidden="true">
  <div class="mockup-bar"><span></span><span></span><span></span><div class="mockup-url">${esc(c.brand.toLowerCase().replace(/\s+/g, ''))}.app</div></div>
  <div class="mockup-body">
    <div class="mockup-side">${['home', 'chart', 'layers', 'users', 'settings'].map((n, i) => `<div class="mockup-nav${i === 1 ? ' is-active' : ''}">${icon(n, { size: 16 })}</div>`).join('')}</div>
    <div class="mockup-main">
      <div class="mockup-kpis">${kpis.map((k) => `<div class="mockup-kpi"><div class="mockup-kpi-v num"${count}>${esc(k.value)}</div><div class="mockup-kpi-l">${esc(k.label)}</div></div>`).join('')}</div>
      <div class="mockup-chart"${b.motion.chartDraw ? ' data-draw' : ''}>${chart}</div>
      <div class="mockup-rows">${c.features.slice(0, 3).map((f, i) => `<div class="mockup-row"><span class="mockup-dot" style="background:var(--color-chart-${i + 1})"></span><span>${esc(f.title)}</span><span class="badge ${i === 0 ? 'badge-success' : i === 1 ? 'badge-info' : 'badge-neutral'}">${i === 0 ? 'Live' : i === 1 ? 'Synced' : 'Queued'}</span></div>`).join('')}</div>
    </div>
  </div>
</div>`;
}

const MOCKUP_CSS = `.mockup{background:var(--color-surface-elevated);border:1px solid var(--color-border-subtle);border-radius:var(--radius-xl);box-shadow:var(--shadow-lg);overflow:hidden;font-size:var(--text-sm)}
.mockup-bar{display:flex;align-items:center;gap:6px;padding:10px 14px;border-bottom:1px solid var(--color-border-subtle);background:var(--color-surface)}
.mockup-bar > span{width:10px;height:10px;border-radius:50%;background:var(--color-border-strong);opacity:.55}
.mockup-url{margin-inline:auto;font-family:var(--font-mono);font-size:var(--text-xs);color:var(--color-text-muted);background:var(--color-surface-sunken);padding:2px 12px;border-radius:var(--radius-pill)}
.mockup-body{display:grid;grid-template-columns:52px 1fr;min-height:320px}
.mockup-side{display:grid;align-content:start;gap:6px;padding:12px 8px;border-inline-end:1px solid var(--color-border-subtle);background:var(--color-surface)}
.mockup-nav{display:grid;place-items:center;width:36px;height:36px;border-radius:var(--radius-md);color:var(--color-text-muted)}
.mockup-nav.is-active{background:var(--color-accent-subtle);color:var(--color-accent-text)}
.mockup-main{padding:16px;display:grid;gap:14px;min-width:0}
.mockup-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.mockup-kpi{padding:10px 12px;border:1px solid var(--color-border-subtle);border-radius:var(--radius-md);background:var(--color-surface)}
.mockup-kpi-v{font-family:var(--font-display);font-size:var(--text-lg);font-weight:var(--heading-weight);color:var(--color-text)}
.mockup-kpi-l{font-size:var(--text-xs);color:var(--color-text-muted);line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mockup-chart{border:1px solid var(--color-border-subtle);border-radius:var(--radius-md);padding:8px;background:var(--color-surface)}
.mockup-rows{display:grid;gap:6px}
.mockup-row{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:var(--radius-md);background:var(--color-surface);border:1px solid var(--color-border-subtle);color:var(--color-text-secondary)}
.mockup-row > span:nth-child(2){flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mockup-dot{width:8px;height:8px;border-radius:50%;flex:none}
@media (max-width:520px){.mockup-body{grid-template-columns:1fr}.mockup-side{display:none}.mockup-kpis{grid-template-columns:1fr 1fr}.mockup-kpi:last-child{display:none}}`;

const VENDOR = 'assets/vendor/three-di.min.js';

function heroVisual(b: DesignSystemBundle, c: PageContent, wide = false): string {
  const a = b.archetype;
  const plan: HeroVisualPlan = b.visual ?? { kind: ['swiss-precision', 'dark-tech-luxe', 'data-dense-pro'].includes(a.id) || /software|platform|app|saas|ai|dashboard|finance|bank/i.test(c.heroSubhead) ? 'mockup' : 'art' };
  const parallax = b.motion.parallax ? ' data-parallax' : '';
  const art = generativeArtSvg(styleForArchetype(a.id), artPalette(b), seedFrom(c.brand), 720, 600, `${c.brand} brand composition`);
  if (plan.kind === 'mockup') return productMockup(b, c);
  if (plan.kind === 'scene') {
    return sceneMarkup({ vendorSrc: VENDOR, label: `${c.brand} 3D visual`, className: `hero-art hero-scene${wide ? ' is-wide' : ''}` });
  }
  if (plan.kind === 'shader' && plan.shader) {
    return `<figure class="hero-art shader-art${wide ? ' is-wide' : ''}"${parallax}>${art}${shaderCanvasHtml({ preset: plan.shader, colors: shaderPalette(b, plan.shader, b.mode === 'dark'), seed: seedFrom(c.brand) })}</figure>`;
  }
  return `<figure class="hero-art"${parallax}>${art}</figure>`;
}

/** Full-bleed animated background for dark heroes, with a scrim whose opacity is solved so every hero text colour keeps its contrast target over any shader pixel. */
function heroBackground(b: DesignSystemBundle, c: PageContent): string {
  const bg = b.visual?.background;
  if (!bg) return '';
  const pal = shaderPalette(b, bg, true);
  const t = b.theme;
  const target = b.colors.contrast[0]?.target ?? 4.5;
  const alpha = Math.max(...[t.textPrimary, t.textSecondary, t.textMuted].map((txt) => scrimAlphaFor(txt, pal, t.canvas, target)));
  return `<div class="hero-bg" aria-hidden="true">${shaderCanvasHtml({ preset: bg, colors: pal, seed: seedFrom(c.brand) + 7 })}<div class="hero-scrim" style="opacity:${alpha}" data-contrast-verified="palette-bound"></div></div>`;
}

function ctas(c: PageContent, lg = true, b?: DesignSystemBundle): string {
  const mag = b?.motion.magnetic ? ' data-magnetic' : '';
  return `<div class="cluster"><a class="btn btn-primary${lg ? ' btn-lg' : ''}"${mag} href="#cta">${esc(c.primaryCta)} <span class="arrow" aria-hidden="true">→</span></a><a class="btn btn-secondary${lg ? ' btn-lg' : ''}" href="#features">${esc(c.secondaryCta)}</a></div>`;
}

function cardFx(b: DesignSystemBundle): string {
  return b.motion.hover === 'glow' ? ' data-spotlight' : b.motion.hover === 'tilt' ? ' data-hover="tilt"' : b.motion.hover === 'lift' ? ' data-hover="lift"' : '';
}

/** Pause control for ambient motion (WCAG 2.2.2): added only when the rendered hero really contains a live shader or 3D scene. */
export const MOTION_TOGGLE = '<button class="motion-toggle" type="button" data-motion-toggle aria-pressed="false" aria-label="Pause background animation" title="Pause animation"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg></button>';

export function heroSection(b: DesignSystemBundle, c: PageContent): string {
  const html = heroMarkup(b, c);
  if (b.motion.intensity === 'none' || !/data-shader=|data-scene3d/.test(html)) return html;
  return html.replace(/<\/section>\s*$/, `${MOTION_TOGGLE}\n</section>`);
}

function heroMarkup(b: DesignSystemBundle, c: PageContent): string {
  const v = b.archetype.hero;
  const decor = b.archetype.decorative === 'grid-lines' ? '<div class="decor-grid" aria-hidden="true"></div>' : b.archetype.decorative === 'dots' ? '<div class="decor-dots" aria-hidden="true"></div>' : '';
  const bg = heroBackground(b, c);
  const bgClass = bg ? ' hero-has-bg' : '';
  const h1 = (cls: string) => `<h1 class="${cls}"${splitAttr(b)}>${esc(c.heroHeadline)}</h1>`;
  if (v === 'centered' || v === 'product-shot') {
    return `<section class="hero section hero-centered${bgClass}" id="top">${bg || decor}
  <div class="container stack" style="--stack:var(--space-8)">
    <div class="stack hero-copy centered" style="--stack:var(--space-6)">
      <span class="eyebrow">${esc(c.heroEyebrow)}</span>
      ${h1('display')}
      <p class="lead">${esc(c.heroSubhead)}</p>
      ${ctas(c, true, b)}
    </div>
    <div class="hero-visual reveal" data-media>${heroVisual(b, c, true)}</div>
  </div>
</section>`;
  }
  if (v === 'editorial') {
    const plan = b.visual;
    const figureArt = generativeArtSvg(styleForArchetype(b.archetype.id), artPalette(b), seedFrom(c.brand), 1200, 520, `${c.brand} editorial composition`);
    const live = plan?.kind === 'shader' && plan.shader ? shaderCanvasHtml({ preset: plan.shader, colors: shaderPalette(b, plan.shader, b.mode === 'dark'), seed: seedFrom(c.brand) }) : '';
    const scene = plan?.kind === 'scene' ? sceneMarkup({ vendorSrc: VENDOR, label: `${c.brand} 3D visual`, className: 'editorial-scene' }) : '';
    return `<section class="hero section hero-editorial" id="top">
  <div class="container">
    <div class="editorial-meta"><span class="eyebrow">${esc(c.heroEyebrow)}</span><span class="muted small mono">No. 01 — ${new Date().getFullYear()}</span></div>
    ${h1('display editorial-title')}
    <div class="editorial-grid">
      <p class="lead">${esc(c.heroSubhead)}</p>
      <div class="stack" style="--stack:var(--space-5)">${ctas(c, false, b)}<p class="small muted">${esc(c.tagline)}.</p></div>
    </div>
    <figure class="editorial-figure reveal" data-media><div class="editorial-media"${b.motion.parallax ? ' data-parallax style="--parallax:24px"' : ''}>${scene || figureArt}${live}</div><figcaption class="small muted">Fig. 1 — Visual language study for ${esc(c.brand)}.</figcaption></figure>
  </div>
</section>`;
  }
  if (v === 'bold-type') {
    return `<section class="hero section hero-bold band-accent" id="top">
  <div class="container stack" style="--stack:var(--space-8)">
    <span class="eyebrow">${esc(c.heroEyebrow)}</span>
    ${h1('display bold-title')}
    <div class="split bold-split"><p class="lead">${esc(c.heroSubhead)}</p><div class="cluster bold-ctas"><a class="btn btn-primary btn-lg"${b.motion.magnetic ? ' data-magnetic' : ''} href="#cta">${esc(c.primaryCta)} <span class="arrow" aria-hidden="true">→</span></a><a class="btn btn-secondary btn-lg" href="#features">${esc(c.secondaryCta)}</a></div></div>
  </div>
  <div class="bold-shapes" aria-hidden="true"><span></span><span></span><span></span></div>
</section>`;
  }
  return `<section class="hero section hero-split${bgClass}" id="top">${bg || decor}
  <div class="container split">
    <div class="stack hero-copy" style="--stack:var(--space-6)">
      <span class="eyebrow">${esc(c.heroEyebrow)}</span>
      ${h1('display')}
      <p class="lead">${esc(c.heroSubhead)}</p>
      ${ctas(c, true, b)}
      <p class="small muted">${esc(c.stats[0]?.value ?? '')} ${esc(c.stats[0]?.label ?? '')}</p>
    </div>
    <div class="hero-visual reveal" data-media>${heroVisual(b, c)}</div>
  </div>
</section>`;
}

export function logosSection(c: PageContent, b?: DesignSystemBundle): string {
  const words = (hidden: boolean) => c.logos.map((l, i) => `<li class="logo-word lw-${i % 3}"${hidden ? ' aria-hidden="true"' : ''}>${esc(l)}</li>`).join('');
  if (b?.motion.marquee) {
    // Duplicated track for a seamless loop; the copy is hidden from assistive tech, and a real pause button satisfies WCAG 2.2.2.
    return `<section class="logos logos-marquee" aria-label="${esc(c.proofLabel)}">
  <div class="container logos-inner"><p class="small muted">${esc(c.proofLabel)}</p></div>
  <div class="container marquee"><div class="marquee-mask"><ul class="marquee-track">${words(false)}${words(true)}</ul></div><button class="marquee-toggle" type="button" data-marquee-toggle aria-pressed="false" aria-label="Pause scrolling logos"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg></button></div>
</section>`;
  }
  return `<section class="logos" aria-label="${esc(c.proofLabel)}">
  <div class="container logos-inner"><p class="small muted">${esc(c.proofLabel)}</p><ul class="logo-row">${words(false)}</ul></div>
</section>`;
}

export function featuresSection(b: DesignSystemBundle, c: PageContent): string {
  const v = b.archetype.features;
  const head = `<div class="section-head"><span class="eyebrow">Features</span><h2>${esc(c.featuresHeading)}</h2><p class="lead">${esc(c.featuresIntro)}</p></div>`;
  if (v === 'bento') {
    const t = b.theme;
    const bars = barChartSvg({ values: seriesFor(seedFrom(c.brand + 'b'), 7, 40, 0.08), labels: ['M', 'T', 'W', 'T', 'F', 'S', 'S'], colors: [t.accent], text: t.textMuted, grid: t.borderSubtle, title: 'Weekly activity' });
    return `<section class="section" id="features"><div class="container">${head}
  <div class="bento">${c.features
    .slice(0, 5)
    .map(
      (f, i) =>
        `<article class="card bento-${i} reveal"${cardFx(b)}><div class="icon-tile">${icon(f.icon)}</div><h3>${esc(f.title)}</h3><p>${esc(f.body)}</p>${i === 0 ? `<div class="bento-visual" aria-hidden="true">${bars}</div>` : ''}</article>`
    )
    .join('')}</div></div></section>`;
  }
  if (v === 'alternating') {
    return `<section class="section" id="features"><div class="container">${head}
  <div class="alt-rows">${c.features
    .slice(0, 3)
    .map(
      (f, i) =>
        `<div class="split${i % 2 ? ' reverse' : ''} alt-row reveal"><div class="stack" style="--stack:var(--space-4)"><span class="alt-index mono">0${i + 1}</span><h3>${esc(f.title)}</h3><p class="lead">${esc(f.body)}</p></div><figure class="alt-art reveal" data-media><div class="alt-media"${b.motion.parallax ? ' data-parallax style="--parallax:18px"' : ''}>${generativeArtSvg(([styleForArchetype(b.archetype.id), 'orbits', 'halftone'] as const)[i % 3], artPalette(b), seedFrom(f.title), 640, 420, f.title)}</div></figure></div>`
    )
    .join('')}</div></div></section>`;
  }
  if (v === 'list') {
    return `<section class="section" id="features"><div class="container">${head}
  <ul class="feature-list">${c.features.map((f) => `<li class="reveal"><div class="icon-tile">${icon(f.icon)}</div><div class="stack" style="--stack:var(--space-2)"><h3>${esc(f.title)}</h3><p>${esc(f.body)}</p></div></li>`).join('')}</ul></div></section>`;
  }
  return `<section class="section" id="features"><div class="container">${head}
  <div class="grid" style="--min:17rem">${c.features.map((f) => `<article class="card reveal"${cardFx(b)}><div class="stack" style="--stack:var(--space-4)"><div class="icon-tile">${icon(f.icon)}</div><h3>${esc(f.title)}</h3><p>${esc(f.body)}</p></div></article>`).join('')}</div></div></section>`;
}

export function statsSection(b: DesignSystemBundle, c: PageContent): string {
  const accent = ['neo-brutalist', 'playful-pop', 'bold-sport'].includes(b.archetype.id);
  const count = b.motion.countUp ? ' data-count' : '';
  return `<section class="section stats${accent ? ' band-accent' : ''}" aria-label="Key numbers"><div class="container"><dl class="stats-grid">${c.stats
    .map((s) => `<div class="stat reveal"><dt class="stat-label">${esc(s.label)}</dt><dd class="stat-value num count-up"${count}>${esc(s.value)}</dd></div>`)
    .join('')}</dl></div></section>`;
}

export function stepsSection(c: PageContent): string {
  return `<section class="section section-alt" id="how"><div class="container"><div class="section-head"><span class="eyebrow">Process</span><h2>${esc(c.stepsHeading)}</h2></div>
  <ol class="steps">${c.steps.map((s, i) => `<li class="reveal"><span class="step-num num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p></li>`).join('')}</ol></div></section>`;
}

export function testimonialSection(c: PageContent): string {
  return `<section class="section" aria-label="Customer story"><div class="container"><figure class="quote reveal"><span class="quote-mark" aria-hidden="true">“</span><blockquote><p>${esc(c.testimonial.quote)}</p></blockquote><figcaption><span class="quote-role">${esc(c.testimonial.role)}</span></figcaption></figure></div></section>`;
}

export function pricingSection(c: PageContent): string {
  return `<section class="section section-alt" id="pricing"><div class="container"><div class="section-head centered"><span class="eyebrow">Pricing</span><h2>${esc(c.pricingHeading)}</h2></div>
  <div class="pricing">${c.pricing
    .map(
      (t) => `<article class="card price-card${t.highlighted ? ' is-featured' : ''} reveal">${t.highlighted ? '<span class="badge price-badge">Most popular</span>' : ''}<h3>${esc(t.name)}</h3><p class="muted">${esc(t.description)}</p><p class="price"><span class="price-amount num">${esc(t.price)}</span><span class="muted small">${esc(t.period)}</span></p><ul class="price-features">${t.features.map((f) => `<li>${icon('check', { size: 18 })}<span>${esc(f)}</span></li>`).join('')}</ul><a class="btn ${t.highlighted ? 'btn-primary' : 'btn-secondary'}" href="#cta">${esc(t.cta)}<span class="sr-only"> — ${esc(t.name)} plan</span></a></article>`
    )
    .join('')}</div></div></section>`;
}

export function faqSection(c: PageContent): string {
  return `<section class="section" id="faq"><div class="container faq-wrap"><div class="section-head"><span class="eyebrow">FAQ</span><h2>${esc(c.faqHeading)}</h2></div>
  <div class="faq">${c.faq.map((f, i) => `<details${i === 0 ? ' open' : ''}><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</div></div></section>`;
}

export function ctaSection(b: DesignSystemBundle, c: PageContent): string {
  return `<section class="section cta-band" id="cta" data-theme="${b.mode === 'light' ? 'dark' : 'light'}"><div class="container cta-inner"><div class="stack" style="--stack:var(--space-5)"><h2>${esc(c.ctaHeading)}</h2><p class="lead">${esc(c.ctaBody)}</p></div><div class="cluster"><a class="btn btn-primary btn-lg"${b.motion.magnetic ? ' data-magnetic' : ''} href="#contact">${esc(c.primaryCta)} <span class="arrow" aria-hidden="true">→</span></a></div></div></section>`;
}

export function footerSection(c: PageContent, markSvg: string): string {
  const cols: Array<[string, string[]]> = [
    ['Product', c.navLinks.slice(0, 4)],
    ['Company', ['About', 'Careers', 'Press', 'Contact']],
    ['Resources', ['Help centre', 'Guides', 'Status', 'Privacy']],
  ];
  return `<footer class="site-footer" id="contact"><div class="container"><div class="footer-grid"><div class="stack" style="--stack:var(--space-4)"><a class="brand" href="#top">${markInline(markSvg, '')}<span>${esc(c.brand)}</span></a><p>${esc(c.tagline)}.</p></div>${cols
    .map(([h, links]) => `<div><h2>${esc(h)}</h2><ul>${links.map((l) => `<li><a href="#">${esc(l)}</a></li>`).join('')}</ul></div>`)
    .join('')}</div><div class="footer-base"><span>${esc(c.footerNote)}</span><span>Designed with DESIGN INTELLIGENCE</span></div></div></footer>`;
}

export function landingCss(b: DesignSystemBundle): string {
  const a = b.archetype;
  return `${MOCKUP_CSS}
.hero{padding-block:clamp(3.5rem,8vw,7.5rem) clamp(3.5rem,7vw,6.5rem)}
.hero .display{max-width:15ch}
.hero-centered .display,.hero-centered .lead{margin-inline:auto}
.hero-copy.centered{text-align:center;justify-items:center}
.hero-copy .lead{max-width:38rem}
.hero-visual{min-width:0}
.hero-centered .hero-visual{max-width:68rem;margin-inline:auto;width:100%}
.hero-art{margin:0;border-radius:var(--radius-xl);overflow:hidden;border:var(--border-width) solid var(--color-border-subtle);box-shadow:var(--shadow-md);aspect-ratio:6/5}
.hero-art svg{width:100%;height:100%}
.hero{position:relative;isolation:isolate}
.hero-has-bg{overflow:hidden}
.hero-bg{position:absolute;inset:0;z-index:-1;pointer-events:none;background:var(--color-canvas)}
.hero-scrim{position:absolute;inset:0;background:var(--color-canvas)}
.shader-art{position:relative;isolation:isolate}
.shader-art>svg{position:absolute;inset:0}
.hero-art.is-wide{aspect-ratio:16/8}
.hero-scene{border:0;box-shadow:none;border-radius:0;overflow:visible;aspect-ratio:1/1;background:radial-gradient(closest-side,color-mix(in oklab,var(--color-accent) 12%,transparent),transparent)}
.hero-scene.is-wide{aspect-ratio:16/8}
@media (max-width:720px){.hero-art.is-wide,.hero-scene.is-wide{aspect-ratio:4/3}}
.editorial-media{position:relative;aspect-ratio:12/5;border-radius:var(--radius-md);overflow:hidden;background:var(--color-surface-sunken)}
.editorial-media>svg,.editorial-media>.scene3d{position:absolute;inset:0;width:100%;height:100%}
.alt-media{height:100%}
.alt-media[data-parallax]{scale:1.1}
.logos-marquee .logos-inner{margin-bottom:var(--space-6)}
.logos-marquee .logo-word{font-size:var(--text-xl)}
.hero-editorial .editorial-meta{display:flex;justify-content:space-between;gap:var(--space-5);flex-wrap:wrap;padding-bottom:var(--space-6);border-bottom:1px solid var(--color-text);margin-bottom:var(--space-8)}
.editorial-title{max-width:16ch;font-size:clamp(2.75rem,1.6rem + 5.4vw,6.75rem)}
.editorial-grid{display:grid;gap:var(--space-8);margin-top:var(--space-9)}
@media (min-width:900px){.editorial-grid{grid-template-columns:1.4fr 1fr;align-items:end}}
.editorial-figure{margin:var(--space-11) 0 0;display:grid;gap:var(--space-3)}
.editorial-figure svg{width:100%;height:auto;aspect-ratio:12/5;border-radius:var(--radius-md)}
.band-accent{--color-canvas:var(--color-accent);background:var(--color-accent);color:var(--color-on-accent);--color-text:var(--color-on-accent);--color-text-secondary:var(--color-on-accent);--color-text-muted:var(--color-on-accent);--color-border-subtle:color-mix(in oklab,var(--color-on-accent) 30%,transparent);--color-focus:var(--color-on-accent)}
.band-accent .btn-primary{background:var(--color-on-accent);color:var(--color-accent)${a.border === 'bold' ? ';border-color:var(--color-on-accent)' : ''}}
.band-accent .btn-primary:hover{background:var(--color-on-accent);opacity:.9}
.band-accent .btn-secondary{color:var(--color-on-accent);border-color:var(--color-on-accent)}
.band-accent .btn-secondary:hover{background:color-mix(in oklab,var(--color-on-accent) 12%,transparent)}
.band-accent .eyebrow::before{background:var(--color-on-accent)}
.hero-bold{overflow:hidden}
.bold-title{font-size:clamp(3rem,1.2rem + 8vw,8.5rem);line-height:.95;max-width:12ch}
.bold-split{align-items:end}
.bold-ctas{justify-content:flex-start}
.bold-shapes span{position:absolute;display:block;border:var(--border-width) solid var(--color-on-accent);pointer-events:none}
.bold-shapes span:nth-child(1){width:14rem;height:14rem;border-radius:50%;right:-4rem;top:-4rem;background:color-mix(in oklab,var(--color-on-accent) 14%,transparent)}
.bold-shapes span:nth-child(2){width:8rem;height:8rem;right:12%;bottom:12%;transform:rotate(12deg);background:var(--color-secondary)}
.bold-shapes span:nth-child(3){width:5rem;height:5rem;border-radius:50%;right:30%;top:20%;background:var(--color-on-accent);opacity:.2}
@media (max-width:900px){.bold-shapes{display:none}}
.logos{padding-block:var(--space-9);border-block:1px solid var(--color-border-subtle)}
.logos-inner{display:grid;gap:var(--space-5);justify-items:center;text-align:center}
.logo-row{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;justify-content:center;gap:var(--space-6) var(--space-10)}
.logo-word{font-size:var(--text-lg);color:var(--color-text-secondary);font-weight:600;letter-spacing:-.01em}
.lw-1{font-family:var(--font-display);font-style:italic;font-weight:500}
.lw-2{text-transform:uppercase;letter-spacing:.14em;font-size:var(--text-sm);font-weight:700}
.bento{display:grid;gap:var(--space-6);grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr))}
@media (min-width:1000px){.bento{grid-template-columns:repeat(3,1fr)}.bento-0{grid-column:span 2;grid-row:span 2}.bento-3{grid-column:span 2}}
.bento .card{display:grid;gap:var(--space-4);align-content:start}
.bento-visual{margin-top:var(--space-5);padding:var(--space-5);border-radius:var(--radius-md);background:var(--color-surface-sunken)}
.alt-rows{display:grid;gap:var(--space-12)}
.alt-index{font-size:var(--text-sm);color:var(--color-accent-text);font-weight:600}
.alt-art{margin:0;border-radius:var(--radius-lg);overflow:hidden;aspect-ratio:16/10.5}
.alt-art svg{width:100%;height:100%}
.feature-list{list-style:none;margin:0;padding:0;display:grid;gap:0;grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr));column-gap:var(--space-10)}
.feature-list li{display:flex;gap:var(--space-5);padding-block:var(--space-7);border-top:1px solid var(--color-border-subtle)}
.feature-list h3{font-size:var(--text-lg);line-height:var(--leading-lg)}
.feature-list p{color:var(--color-text-secondary)}
.stats{padding-block:clamp(3rem,6vw,5rem)}
.stats-grid{display:grid;gap:var(--space-8);grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));margin:0}
.stat{display:flex;flex-direction:column-reverse;gap:var(--space-2);padding-inline-start:var(--space-6);border-inline-start:2px solid var(--color-accent)}
.band-accent .stat{border-color:var(--color-on-accent)}
.stat-value{margin:0;font-family:var(--font-display);font-weight:var(--heading-weight);font-size:var(--text-4xl);line-height:1;letter-spacing:var(--tracking-4xl);color:var(--color-text)}
.stat-label{color:var(--color-text-secondary);font-size:var(--text-sm)}
.steps{list-style:none;margin:0;padding:0;display:grid;gap:var(--space-8);grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr));counter-reset:step}
.steps li{display:grid;gap:var(--space-3);align-content:start;padding-top:var(--space-6);border-top:${a.border === 'bold' ? '3px solid var(--color-text)' : '1px solid var(--color-border-strong)'}}
.step-num{font-family:var(--font-display);font-size:var(--text-3xl);color:var(--color-accent-text);font-weight:var(--heading-weight);line-height:1}
.steps h3{font-size:var(--text-xl)}
.steps p{color:var(--color-text-secondary)}
.quote{margin:0 auto;max-width:56rem;display:grid;gap:var(--space-6);text-align:${a.hero === 'centered' ? 'center' : 'start'}}
.quote-mark{font-family:var(--font-display);font-size:6rem;line-height:.6;height:2.5rem;color:var(--color-accent-text)}
.quote blockquote{margin:0}
.quote blockquote p{font-family:var(--font-display);font-size:var(--text-3xl);line-height:1.25;letter-spacing:var(--tracking-3xl);max-width:none;color:var(--color-text);text-transform:none}
.quote-role{color:var(--color-text-secondary);font-weight:600}
.pricing{display:grid;gap:var(--space-6);grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr));align-items:stretch}
.price-card{display:flex;flex-direction:column;gap:var(--space-4)}
.price-card.is-featured{border-color:var(--color-accent);box-shadow:var(--shadow-lg)${a.border === 'bold' ? ';border-width:3px' : ';outline:1px solid var(--color-accent)'}}
.price-badge{align-self:flex-start}
.price{display:flex;align-items:baseline;gap:var(--space-2);margin:var(--space-2) 0}
.price-amount{font-family:var(--font-display);font-size:var(--text-4xl);font-weight:var(--heading-weight);line-height:1;color:var(--color-text)}
.price-features{list-style:none;margin:0 0 var(--space-5);padding:0;display:grid;gap:var(--space-3);flex:1}
.price-features li{display:flex;gap:var(--space-3);align-items:flex-start;color:var(--color-text-secondary)}
.price-features svg{flex:none;color:var(--color-success);margin-top:.15em}
.faq-wrap{display:grid;gap:var(--space-8)}
@media (min-width:960px){.faq-wrap{grid-template-columns:1fr 1.6fr;align-items:start}}
.faq details{border-bottom:1px solid var(--color-border-subtle)}
.faq summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:var(--space-5);align-items:center;min-height:var(--touch-target);padding-block:var(--space-5);font-weight:600;font-size:var(--text-lg)}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:"+";font-size:1.5rem;line-height:1;color:var(--color-accent-text);transition:transform var(--duration-fast) var(--ease-standard)}
.faq details[open] summary::after{transform:rotate(45deg)}
.faq details p{padding-bottom:var(--space-6);color:var(--color-text-secondary)}
.cta-band{background:var(--color-canvas);color:var(--color-text)}
.cta-inner{display:grid;gap:var(--space-8);align-items:center}
@media (min-width:900px){.cta-inner{grid-template-columns:1.5fr 1fr}.cta-inner .cluster{justify-content:flex-end}}
.cta-band h2{max-width:18ch}`;
}

export function renderLanding(b: DesignSystemBundle, c: PageContent, markSvg: string, opts: { sections?: string[] } = {}): string {
  const want = new Set(opts.sections ?? ['hero', 'logos', 'features', 'stats', 'steps', 'testimonial', 'pricing', 'faq', 'cta']);
  const parts: string[] = [];
  if (want.has('hero')) parts.push(heroSection(b, c));
  if (want.has('logos')) parts.push(logosSection(c, b));
  if (want.has('features')) parts.push(featuresSection(b, c));
  if (want.has('stats')) parts.push(statsSection(b, c));
  if (want.has('steps')) parts.push(stepsSection(c));
  if (want.has('testimonial')) parts.push(testimonialSection(c));
  if (want.has('pricing') && c.pricing.length > 0) parts.push(pricingSection(c));
  if (want.has('faq')) parts.push(faqSection(c));
  if (want.has('cta')) parts.push(ctaSection(b, c));
  return pageShell(
    b,
    { title: `${c.brand} — ${c.tagline}`, description: c.heroSubhead.slice(0, 155), bodyClass: `page-landing archetype-${b.archetype.id}`, css: landingCss(b) },
    `${siteHeader(b, c, markSvg)}\n<main id="main">\n${parts.join('\n')}\n</main>\n${footerSection(c, markSvg)}`
  );
}

// ---------------------------------------------------------------- Portfolio
export function renderPortfolio(b: DesignSystemBundle, c: PageContent, markSvg: string): string {
  const pal = artPalette(b);
  const works = c.works
    .map(
      (w, i) => `<article class="work reveal${i === 0 ? ' work-lg' : ''}"><a href="#" class="work-link"><figure class="work-cover">${generativeArtSvg(['bauhaus', 'contour', 'flow', 'orbits', 'blocks', 'halftone'][i % 6] as never, { ...pal, colors: i % 2 ? [...pal.colors].reverse() : pal.colors }, seedFrom(w.title), 800, 600, `${w.title} cover`)}</figure><div class="work-meta"><h3>${esc(w.title)}</h3><span class="muted small">${esc(w.category)} · ${esc(w.year)}</span></div><p class="muted">${esc(w.summary)}</p></a></article>`
    )
    .join('');
  const css = `${landingCss(b)}
.intro{padding-block:clamp(4rem,10vw,9rem) var(--space-10)}
.intro h1{font-size:clamp(2.6rem,1.4rem + 5vw,6rem);max-width:17ch}
.works{display:grid;gap:var(--space-10) var(--space-7);grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr))}
@media (min-width:1000px){.work-lg{grid-column:span 2}}
.work-link{display:grid;gap:var(--space-4);color:inherit;text-decoration:none}
.work-cover{margin:0;overflow:hidden;border-radius:var(--radius-lg);aspect-ratio:4/3;background:var(--color-surface-sunken)}
.work-lg .work-cover{aspect-ratio:16/9}
.work-cover svg{width:100%;height:100%;transition:transform var(--duration-slow) var(--ease-standard)}
.work-link:hover .work-cover svg{transform:scale(1.03)}
.work-meta{display:flex;justify-content:space-between;gap:var(--space-4);align-items:baseline;flex-wrap:wrap}
.work-meta h3{font-size:var(--text-xl)}
.services{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr));gap:var(--space-6)}
.services li{padding-top:var(--space-5);border-top:1px solid var(--color-border-strong);display:grid;gap:var(--space-2)}
.services h3{font-size:var(--text-lg)}`;
  const body = `${siteHeader(b, c, markSvg, ['Work', 'Services', 'About', 'Contact'], 'Get in touch')}
<main id="main">
<section class="intro" id="top"><div class="container stack" style="--stack:var(--space-7)"><span class="eyebrow">${esc(c.heroEyebrow)}</span><h1${splitAttr(b)}>${esc(c.heroHeadline)}</h1><p class="lead">${esc(c.heroSubhead)}</p></div></section>
<section class="section" id="work" style="padding-top:0"><div class="container"><h2 class="sr-only">Selected work</h2><div class="works">${works}</div></div></section>
<section class="section section-alt" id="services"><div class="container"><div class="section-head"><span class="eyebrow">Services</span><h2>${esc(c.featuresHeading)}</h2></div><ul class="services">${c.features.map((f) => `<li class="reveal"><h3>${esc(f.title)}</h3><p class="muted">${esc(f.body)}</p></li>`).join('')}</ul></div></section>
${statsSection(b, c)}
${testimonialSection(c)}
${ctaSection(b, c)}
</main>
${footerSection(c, markSvg)}`;
  return pageShell(b, { title: `${c.brand} — Selected work`, description: c.heroSubhead.slice(0, 155), bodyClass: `page-portfolio archetype-${b.archetype.id}`, css }, body);
}

// ---------------------------------------------------------------- E-commerce product page
export function renderProductPage(b: DesignSystemBundle, c: PageContent, markSvg: string): string {
  const pal = artPalette(b);
  const p = c.product;
  const gallery = [0, 1, 2, 3].map((i) => generativeArtSvg(['orbits', 'contour', 'bauhaus', 'halftone'][i] as never, pal, seedFrom(p.name + i), 800, 800, `${p.name} view ${i + 1}`));
  const css = `${landingCss(b)}
.product{display:grid;gap:var(--space-10);padding-block:var(--space-10) var(--section-y)}
@media (min-width:960px){.product{grid-template-columns:1.2fr 1fr;align-items:start}}
.gallery{display:grid;gap:var(--space-4);grid-template-columns:1fr 1fr}
.gallery figure{margin:0;border-radius:var(--radius-lg);overflow:hidden;aspect-ratio:1;background:var(--color-surface-sunken)}
.gallery figure:first-child{grid-column:span 2}
.gallery svg{width:100%;height:100%}
.buy{display:grid;gap:var(--space-6);position:sticky;top:96px}
.buy h1{font-size:var(--text-4xl);line-height:var(--leading-4xl)}
.rating{display:flex;align-items:center;gap:var(--space-2);color:var(--color-text-secondary)}
.rating svg{color:var(--color-warning)}
.price-lg{font-family:var(--font-display);font-size:var(--text-3xl);font-weight:var(--heading-weight)}
.swatches{display:flex;gap:var(--space-3);flex-wrap:wrap;border:0;padding:0;margin:0}
.swatches legend{font-weight:600;margin-bottom:var(--space-3)}
.swatch{position:relative}
.swatch input{position:absolute;opacity:0;width:1px;height:1px}
.swatch label{display:inline-flex;align-items:center;gap:var(--space-2);min-height:var(--touch-target);padding:0 var(--space-5);border:1px solid var(--color-border-strong);border-radius:var(--radius-pill);cursor:pointer}
.swatch input:checked + label{border-color:var(--color-accent);box-shadow:0 0 0 1px var(--color-accent);color:var(--color-accent-text);font-weight:600}
.swatch input:focus-visible + label{outline:2px solid var(--color-focus);outline-offset:3px}
.buy-actions{display:grid;gap:var(--space-3);grid-template-columns:1fr}
.perks{list-style:none;margin:0;padding:0;display:grid;gap:var(--space-3)}
.perks li{display:flex;gap:var(--space-3);align-items:center;color:var(--color-text-secondary)}
.perks svg{color:var(--color-accent-text)}`;
  const body = `${siteHeader(b, c, markSvg, ['Shop', 'Collections', 'Journal', 'Help'], 'Cart (0)')}
<main id="main"><div class="container product">
  <div class="gallery">${gallery.map((g) => `<figure>${g}</figure>`).join('')}</div>
  <div class="buy">
    <nav aria-label="Breadcrumb" class="small muted"><a href="#">Shop</a> / <a href="#">New arrivals</a></nav>
    <h1>${esc(p.name)}</h1>
    <div class="rating">${icon('star', { size: 18 })}<span><strong>4.8</strong> · 212 reviews</span></div>
    <p class="price-lg num">${esc(p.price)}</p>
    <p class="muted">${esc(p.description)}</p>
    <form class="stack" style="--stack:var(--space-6)" onsubmit="event.preventDefault()">
      <fieldset class="swatches"><legend>Option</legend>${p.options.map((o, i) => `<div class="swatch"><input type="radio" name="opt" id="opt-${i}" ${i === 0 ? 'checked' : ''}><label for="opt-${i}">${esc(o)}</label></div>`).join('')}</fieldset>
      <div class="field"><label class="label" for="qty">Quantity</label><select class="select" id="qty"><option>1</option><option>2</option><option>3</option></select></div>
      <div class="buy-actions"><button class="btn btn-primary btn-lg" type="submit">Add to cart</button><button class="btn btn-secondary btn-lg" type="button">Save for later</button></div>
    </form>
    <ul class="perks"><li>${icon('truck', { size: 20 })}Free delivery in 2–4 days</li><li>${icon('refresh', { size: 20 })}30-day free returns</li><li>${icon('shield', { size: 20 })}2-year guarantee</li></ul>
    <div class="faq">${p.details.map((d, i) => `<details${i === 0 ? ' open' : ''}><summary>${esc(d.split(':')[0])}</summary><p>${esc(d.split(':').slice(1).join(':').trim())}</p></details>`).join('')}</div>
  </div>
</div>
${testimonialSection(c)}
</main>
${footerSection(c, markSvg)}`;
  return pageShell(b, { title: `${p.name} — ${c.brand}`, description: p.description.slice(0, 155), bodyClass: `page-product archetype-${b.archetype.id}`, css }, body);
}

// ---------------------------------------------------------------- Dashboard (web app)
export function renderDashboard(b: DesignSystemBundle, c: PageContent, markSvg: string): string {
  const t = b.theme;
  const series = seriesFor(seedFrom(c.brand + 'rev'), 12, 42000, 0.045);
  const series2 = seriesFor(seedFrom(c.brand + 'cost'), 12, 26000, 0.02);
  const fmt = (n: number) => n.toLocaleString('en-US');
  const area = areaChartSvg({ series, labels: MONTHS, color: t.accent, grid: t.borderSubtle, text: t.textMuted, title: 'Monthly volume, last 12 months', height: 260, draw: b.motion.chartDraw });
  // One series = one color; the current month is emphasised instead of rainbow bars.
  const barColors = [...Array(5).fill(b.colors.scales.brand[b.mode === 'dark' ? 700 : 200]), t.accent];
  const bars = barChartSvg({ values: series2.slice(-6).map((v) => Math.round(v / 1000)), labels: MONTHS.slice(-6), colors: barColors, text: t.textMuted, grid: t.borderSubtle, title: 'Volume by month (thousands)' });
  const donut = donutSvg({ parts: [{ value: 46, color: b.colors.dataViz[b.mode][0], label: 'Direct' }, { value: 31, color: b.colors.dataViz[b.mode][1], label: 'Partners' }, { value: 23, color: b.colors.dataViz[b.mode][2], label: 'Other' }], track: t.surfaceSunken, title: 'Share by channel', center: '46%' });
  const statuses: Array<[string, string]> = [['Completed', 'badge-success'], ['In review', 'badge-info'], ['Blocked', 'badge-danger'], ['Pending', 'badge-warning'], ['Completed', 'badge-success'], ['Draft', 'badge-neutral']];
  const rows = c.records.items.slice(0, 6).map((title, i) => `<tr><td><strong>${esc(title)}</strong></td><td><span class="badge ${statuses[i][1]}">${statuses[i][0]}</span></td><td>${['A. Rivera', 'J. Chen', 'M. Okafor', 'S. Patel', 'L. Novak', 'K. Haddad'][i]}</td><td class="num">${fmt(series[i] % 9000 + 1200)}</td><td class="num">${MONTHS[(i + 6) % 12]} ${12 + i}</td></tr>`).join('');
  const kpi = (label: string, value: string, delta: string, up: boolean) => `<article class="card kpi"><p class="kpi-label">${esc(label)}</p><p class="kpi-value num count-up"${b.motion.countUp ? ' data-count' : ''}>${esc(value)}</p><p class="kpi-delta ${up ? 'up' : 'down'}">${icon(up ? 'trend' : 'refresh', { size: 16 })}<span>${esc(delta)}</span></p></article>`;
  const css = `body{background:var(--color-surface-sunken)}
.app{display:grid;grid-template-columns:minmax(0,1fr);min-height:100vh}
.workspace{min-width:0}
@media (min-width:1024px){.app{grid-template-columns:248px minmax(0,1fr)}}
.sidebar{display:none;background:var(--color-surface);border-inline-end:1px solid var(--color-border-subtle);padding:var(--space-6) var(--space-5);flex-direction:column;gap:var(--space-7);position:sticky;top:0;height:100vh}
@media (min-width:1024px){.sidebar{display:flex}}
.side-nav{list-style:none;margin:0;padding:0;display:grid;gap:var(--space-1)}
.side-nav a{display:flex;align-items:center;gap:var(--space-4);min-height:var(--touch-target);padding:0 var(--space-4);border-radius:var(--radius-md);color:var(--color-text-secondary);text-decoration:none;font-weight:500;font-size:var(--text-sm)}
.side-nav a:hover{background:var(--color-surface-sunken);color:var(--color-text)}
.side-nav a[aria-current="page"]{background:var(--color-accent-subtle);color:var(--color-accent-text);font-weight:600}
.side-nav svg{width:18px;height:18px}
.topbar{display:flex;align-items:center;gap:var(--space-4);flex-wrap:wrap;padding:var(--space-4) var(--gutter);background:var(--color-surface);border-bottom:1px solid var(--color-border-subtle);position:sticky;top:0;z-index:10}
.topbar .search{flex:1 1 220px;max-width:420px;position:relative}
.topbar .search svg{position:absolute;inset-inline-start:12px;top:50%;transform:translateY(-50%);width:18px;height:18px;color:var(--color-text-muted)}
.topbar .search .input{padding-inline-start:40px}
.icon-btn{display:inline-grid;place-items:center;width:var(--touch-target);height:var(--touch-target);border-radius:var(--radius-md);border:1px solid var(--color-border-subtle);background:var(--color-surface);color:var(--color-text-secondary);cursor:pointer}
.icon-btn:hover{color:var(--color-text);background:var(--color-surface-sunken)}
.icon-btn svg{width:20px;height:20px}
.avatar{display:inline-grid;place-items:center;width:40px;height:40px;border-radius:50%;background:var(--color-accent);color:var(--color-on-accent);font-weight:700;font-size:var(--text-sm)}
.content{padding:var(--space-8) var(--gutter) var(--space-12);display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-7);max-width:1400px;width:100%}
.page-head{display:flex;justify-content:space-between;align-items:end;gap:var(--space-5);flex-wrap:wrap}
.page-head h1{font-size:var(--text-3xl);line-height:var(--leading-3xl)}
.kpis{display:grid;gap:var(--space-5);grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr))}
.kpi{padding:var(--space-6)}
.kpi-label{font-size:var(--text-sm);color:var(--color-text-muted);font-weight:500}
.kpi-value{font-family:var(--font-display);font-size:var(--text-3xl);font-weight:var(--heading-weight);line-height:1.1;margin:var(--space-3) 0;color:var(--color-text)}
.kpi-delta{display:inline-flex;align-items:center;gap:var(--space-2);font-size:var(--text-sm);font-weight:600}
.kpi-delta.up{color:var(--color-success)}
.kpi-delta.down{color:var(--color-danger)}
.panels{display:grid;gap:var(--space-5);grid-template-columns:1fr}
@media (min-width:1100px){.panels{grid-template-columns:2fr 1fr}}
.panel-head{display:flex;justify-content:space-between;align-items:center;gap:var(--space-4);margin-bottom:var(--space-5);flex-wrap:wrap}
.panel-head h2{font-size:var(--text-lg);line-height:var(--leading-lg);font-family:var(--font-body);font-weight:600;text-transform:none;letter-spacing:0}
.legend{display:flex;gap:var(--space-5);flex-wrap:wrap;list-style:none;margin:var(--space-5) 0 0;padding:0;font-size:var(--text-sm);color:var(--color-text-secondary)}
.legend li{display:flex;align-items:center;gap:var(--space-2)}
.legend span{width:10px;height:10px;border-radius:3px;display:inline-block}
.donut-wrap{display:flex;align-items:center;gap:var(--space-6);flex-wrap:wrap;color:var(--color-text)}
.segmented{display:inline-flex;border:1px solid var(--color-border-subtle);border-radius:var(--radius-md);padding:3px;background:var(--color-surface-sunken)}
.segmented button{min-height:36px;min-width:44px;padding:0 var(--space-4);border:0;background:transparent;border-radius:calc(var(--radius-md) - 2px);color:var(--color-text-secondary);font-size:var(--text-sm);font-weight:600;cursor:pointer}
.segmented button[aria-pressed="true"]{background:var(--color-surface-elevated);color:var(--color-text);box-shadow:var(--shadow-sm)}`;
  const nav = [['home', 'Overview'], ['chart', 'Analytics'], ['layers', 'Projects'], ['users', 'Customers'], ['wallet', 'Billing'], ['settings', 'Settings']];
  const body = `<div class="app">
<aside class="sidebar" aria-label="Workspace"><a class="brand" href="#">${markInline(markSvg, '')}<span>${esc(c.brand)}</span></a>
<nav aria-label="Main"><ul class="side-nav">${nav.map(([ic, label], i) => `<li><a href="#"${i === 0 ? ' aria-current="page"' : ''}>${icon(ic)}<span>${label}</span></a></li>`).join('')}</ul></nav></aside>
<div class="workspace">
<header class="topbar"><div class="search">${icon('search')}<label class="sr-only" for="q">Search</label><input class="input" id="q" type="search" placeholder="Search projects, customers…"></div>
<div class="cluster" style="margin-inline-start:auto;gap:var(--space-3)"><button class="icon-btn" type="button" data-theme-toggle data-default-theme="${b.mode}" aria-pressed="${b.mode === 'dark'}" aria-label="Toggle dark theme">${icon('moon')}</button><button class="icon-btn" type="button" aria-label="Notifications">${icon('bell')}</button><span class="avatar" aria-hidden="true">AR</span></div></header>
<main id="main" class="content">
<div class="page-head"><div class="stack" style="--stack:var(--space-2)"><p class="small muted">Workspace · ${esc(c.brand)}</p><h1>Overview</h1></div><div class="cluster"><div class="segmented" role="group" aria-label="Date range"><button type="button" aria-pressed="false">7D</button><button type="button" aria-pressed="true">30D</button><button type="button" aria-pressed="false">12M</button></div><a class="btn btn-primary" href="#">${icon('plus', { size: 18 })}New project</a></div></div>
<section class="kpis" aria-label="Key metrics">${kpi('Monthly volume', fmt(series[11]), '+12.4% vs last month', true)}${kpi('Active customers', '2,846', '+4.1% vs last month', true)}${kpi('Avg. resolution', '3.2 h', '−18% faster', true)}${kpi('Open issues', '14', '+3 since Monday', false)}</section>
<div class="panels"><section class="card" aria-labelledby="trend-h"${b.motion.chartDraw ? ' data-draw' : ''}><div class="panel-head"><h2 id="trend-h">Volume trend</h2><span class="badge">Last 12 months</span></div>${area}</section>
<section class="card" aria-labelledby="mix-h"><div class="panel-head"><h2 id="mix-h">Channel mix</h2></div><div class="donut-wrap">${donut}<ul class="legend" style="flex-direction:column;margin:0">${['Direct 46%', 'Partners 31%', 'Other 23%'].map((l, i) => `<li><span style="background:${b.colors.dataViz[b.mode][i]}"></span>${l}</li>`).join('')}</ul></div><div style="margin-top:var(--space-6)">${bars}</div></section></div>
<section class="card" aria-labelledby="tbl-h"><div class="panel-head"><h2 id="tbl-h">Recent activity</h2><a class="btn btn-ghost" href="#">View all</a></div><div class="table-wrap"><table><caption class="sr-only">Recent activity</caption><thead><tr><th scope="col">${esc(c.records.label)}</th><th scope="col">Status</th><th scope="col">Owner</th><th scope="col" class="num">Value</th><th scope="col" class="num">Updated</th></tr></thead><tbody>${rows}</tbody></table></div></section>
</main></div></div>`;
  return pageShell(b, { title: `${c.brand} — Overview`, description: `${c.brand} workspace dashboard`, bodyClass: `page-dashboard archetype-${b.archetype.id}`, css }, body)
    .replace('</body>', `<script>document.querySelectorAll('.segmented button').forEach(function(b){b.addEventListener('click',function(){b.parentElement.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed','false')});b.setAttribute('aria-pressed','true')})})</script>\n</body>`);
}

// ---------------------------------------------------------------- Mobile app screens
export function renderAppScreens(b: DesignSystemBundle, c: PageContent, markSvg: string): Array<{ name: string; html: string }> {
  const t = b.theme;
  const screenCss = `body{background:var(--color-canvas)}
.screen{width:100%;min-height:100vh;display:flex;flex-direction:column}
.app-top{display:flex;align-items:center;justify-content:space-between;padding:var(--space-6) var(--space-6) var(--space-4)}
.app-top h1{font-size:var(--text-2xl);line-height:var(--leading-2xl)}
.app-body{flex:1;padding:0 var(--space-6) var(--space-10);display:grid;gap:var(--space-6);align-content:start}
.tabbar{position:sticky;bottom:0;display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid var(--color-border-subtle);background:var(--color-surface);padding-bottom:12px}
.tabbar a{display:grid;justify-items:center;gap:2px;padding:10px 0;min-height:56px;color:var(--color-text-muted);text-decoration:none;font-size:var(--text-xs);font-weight:600}
.tabbar a[aria-current="page"]{color:var(--color-accent-text)}
.tabbar svg{width:22px;height:22px}
.hello{display:grid;gap:var(--space-2)}
.summary{padding:var(--space-6);border-radius:var(--radius-xl);background:var(--color-accent);color:var(--color-on-accent);display:grid;gap:var(--space-3)}
.summary p{color:var(--color-on-accent)}
.summary .big{font-family:var(--font-display);font-size:var(--text-4xl);font-weight:var(--heading-weight);line-height:1}
.list{display:grid;gap:var(--space-3);list-style:none;margin:0;padding:0}
.list li{display:flex;align-items:center;gap:var(--space-4);padding:var(--space-4);border-radius:var(--radius-lg);background:var(--color-surface);border:1px solid var(--color-border-subtle)}
.list .icon-tile{flex:none}
.list .grow{flex:1;min-width:0}
.list strong{display:block;font-size:var(--text-sm);line-height:1.35}
.list span{display:block;font-size:var(--text-sm);line-height:1.45;color:var(--color-text-muted);margin-top:2px}
.onboard{flex:1;display:grid;align-content:end;gap:var(--space-7);padding:var(--space-8) var(--space-6) var(--space-10)}
.onboard-art{border-radius:var(--radius-xl);overflow:hidden;aspect-ratio:1}
.onboard-art svg{width:100%;height:100%}
.dots{display:flex;gap:6px;justify-content:center}
.dots span{width:8px;height:8px;border-radius:50%;background:var(--color-border-strong)}
.dots span:first-child{width:24px;border-radius:4px;background:var(--color-accent)}
.settings-group{display:grid;border:1px solid var(--color-border-subtle);border-radius:var(--radius-lg);background:var(--color-surface);overflow:hidden}
.settings-row{display:flex;align-items:center;justify-content:space-between;gap:var(--space-4);min-height:56px;padding:0 var(--space-5);border-bottom:1px solid var(--color-border-subtle)}
.settings-row:last-child{border-bottom:0}
.switch{position:relative;width:52px;height:32px;flex:none}
.switch input{position:absolute;inset:0;opacity:0;margin:0;cursor:pointer}
.switch span{position:absolute;inset:0;border-radius:999px;background:var(--color-border-strong);transition:background var(--duration-fast) var(--ease-standard)}
.switch span::after{content:"";position:absolute;top:4px;inset-inline-start:4px;width:24px;height:24px;border-radius:50%;background:#fff;transition:transform var(--duration-fast) var(--ease-standard)}
.switch input:checked + span{background:var(--color-accent)}
.switch input:checked + span::after{transform:translateX(20px)}
.switch input:focus-visible + span{outline:2px solid var(--color-focus);outline-offset:3px}`;
  const tabs = (active: number) => `<nav class="tabbar" aria-label="Tabs">${[['home', 'Home'], ['chart', 'Insights'], ['calendar', 'Plan'], ['user', 'Profile']].map(([ic, l], i) => `<a href="#"${i === active ? ' aria-current="page"' : ''}>${icon(ic)}<span>${l}</span></a>`).join('')}</nav>`;
  const shell = (title: string, body: string) => pageShell(b, { title: `${c.brand} — ${title}`, description: `${c.brand} mobile app: ${title}`, bodyClass: 'page-app', css: screenCss }, body);
  const onboarding = shell('Welcome', `<main id="main" class="screen"><div class="onboard"><div class="onboard-art">${generativeArtSvg(styleForArchetype(b.archetype.id), artPalette(b), seedFrom(c.brand + 'onb'), 600, 600, 'Welcome illustration')}</div><div class="stack" style="--stack:var(--space-4)"><h1>${esc(c.heroHeadline)}</h1><p class="muted">${esc(c.featuresIntro)}</p></div><div class="dots" aria-hidden="true"><span></span><span></span><span></span></div><div class="stack" style="--stack:var(--space-3)"><a class="btn btn-primary btn-lg" href="#">${esc(c.primaryCta)}</a><a class="btn btn-secondary btn-lg" href="#">I already have an account</a></div></div></main>`);
  const home = shell('Home', `<main id="main" class="screen"><header class="app-top"><div class="hello"><p class="small muted">Good morning</p><h1>Today</h1></div><span class="avatar" style="display:inline-grid;place-items:center;width:44px;height:44px;border-radius:50%;background:var(--color-accent-subtle);color:var(--color-accent-text);font-weight:700" aria-hidden="true">AR</span></header><div class="app-body"><section class="summary" aria-label="Summary"><p class="small">${esc(c.stats[0].label.charAt(0).toUpperCase() + c.stats[0].label.slice(1))}</p><p class="big num">${esc(c.stats[0].value)}</p><p class="small">${esc(c.stats[1].value)} ${esc(c.stats[1].label)}</p></section><h2 style="font-size:var(--text-lg)">Up next</h2><ul class="list">${c.features.slice(0, 4).map((f) => `<li><div class="icon-tile">${icon(f.icon)}</div><div class="grow"><strong>${esc(f.title)}</strong><span>${esc(f.body.split('.')[0])}</span></div></li>`).join('')}</ul></div>${tabs(0)}</main>`);
  const insights = shell('Insights', `<main id="main" class="screen"><header class="app-top"><h1>Insights</h1></header><div class="app-body"><section class="card" aria-labelledby="w"><h2 id="w" style="font-size:var(--text-lg);margin-bottom:var(--space-4)">This month</h2>${areaChartSvg({ series: seriesFor(seedFrom(c.brand + 'm'), 8, 50, 0.07), labels: ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8'], color: t.accent, grid: t.borderSubtle, text: t.textMuted, title: 'Weekly progress', height: 200, width: 360 })}</section><dl class="list" style="grid-template-columns:1fr 1fr">${c.stats.slice(0, 2).map((s) => `<div class="card" style="padding:var(--space-5)"><dt class="small muted">${esc(s.label)}</dt><dd class="num" style="margin:var(--space-2) 0 0;font-family:var(--font-display);font-size:var(--text-2xl);font-weight:var(--heading-weight)">${esc(s.value)}</dd></div>`).join('')}</dl></div>${tabs(1)}</main>`);
  const settings = shell('Profile', `<main id="main" class="screen"><header class="app-top"><h1>Profile</h1></header><div class="app-body"><div class="settings-group">${['Notifications', 'Weekly summary', 'Dark appearance'].map((l, i) => `<div class="settings-row"><label for="s${i}">${l}</label><span class="switch"><input type="checkbox" id="s${i}" ${i < 2 ? 'checked' : ''}><span aria-hidden="true"></span></span></div>`).join('')}</div><div class="settings-group">${['Account', 'Privacy', 'Help & support'].map((l) => `<a class="settings-row" href="#" style="color:var(--color-text);text-decoration:none"><span>${l}</span>${icon('arrow', { size: 18 })}</a>`).join('')}</div><button class="btn btn-secondary" type="button">Sign out</button></div>${tabs(3)}</main>`);
  void markSvg;
  return [
    { name: 'onboarding', html: onboarding },
    { name: 'home', html: home },
    { name: 'insights', html: insights },
    { name: 'profile', html: settings },
  ];
}

// ---------------------------------------------------------------- Living style guide (design-system deliverable)
export function renderStyleguide(b: DesignSystemBundle, c: PageContent, markSvg: string): string {
  const roles = b.colors.contrast;
  const scaleRow = (name: string, scale: Record<string, string>) =>
    `<div class="scale"><h3>${esc(name)}</h3><ol class="swatch-row">${Object.entries(scale)
      .map(([k, v]) => `<li style="background:${v};color:${wcagContrast('#FFFFFF', v) >= 4.5 ? '#FFFFFF' : '#000000'}"><span>${k}</span><span class="mono">${v}</span></li>`)
      .join('')}</ol></div>`;
  const css = `.sg-section{padding-block:var(--space-11);border-top:1px solid var(--color-border-subtle)}
.sg-section h2{font-size:var(--text-3xl);margin-bottom:var(--space-7)}
.scale{margin-bottom:var(--space-7)}
.scale h3{font-size:var(--text-sm);font-family:var(--font-body);text-transform:uppercase;letter-spacing:.08em;margin-bottom:var(--space-3);color:var(--color-text-secondary)}
.swatch-row{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(78px,1fr));border-radius:var(--radius-md);overflow:hidden}
.swatch-row li{min-height:84px;padding:10px;display:grid;align-content:space-between;font-size:12px;font-weight:600}
.roles{width:100%}
.chip{display:inline-block;width:20px;height:20px;border-radius:5px;border:1px solid var(--color-border-subtle);vertical-align:middle;margin-inline-end:8px}
.type-row{display:grid;grid-template-columns:110px 1fr;gap:var(--space-6);align-items:baseline;padding-block:var(--space-5);border-bottom:1px solid var(--color-border-subtle)}
.type-row .meta{font-family:var(--font-mono);font-size:var(--text-xs);color:var(--color-text-muted)}
.comp-grid{display:grid;gap:var(--space-6);grid-template-columns:repeat(auto-fit,minmax(min(100%,20rem),1fr))}
.space-row{display:flex;align-items:center;gap:var(--space-5);font-family:var(--font-mono);font-size:var(--text-xs);color:var(--color-text-muted)}
.space-row span:last-child{height:12px;background:var(--color-accent);border-radius:2px}`;
  const typeRows = [...b.type.steps]
    .reverse()
    .map((s) => `<div class="type-row"><span class="meta">${s.name} · ${s.maxPx}px</span><span style="font-family:${s.name.match(/^(2xl|3xl|4xl|5xl|6xl)$/) ? 'var(--font-display)' : 'var(--font-body)'};font-size:var(--text-${s.name});line-height:var(--leading-${s.name});letter-spacing:var(--tracking-${s.name});font-weight:${s.weight};text-transform:${s.name.match(/^(2xl|3xl|4xl|5xl|6xl)$/) ? 'var(--heading-case)' : 'none'}">${esc(s.name.match(/^(4xl|5xl|6xl)$/) ? c.brand : c.heroHeadline)}</span></div>`)
    .join('');
  const body = `${siteHeader(b, c, markSvg, ['Color', 'Type', 'Spacing', 'Components'], 'Download tokens')}
<main id="main" class="container">
<section class="section stack" style="--stack:var(--space-5)"><span class="eyebrow">Design system · v1.0</span><h1>${esc(c.brand)} design system</h1><p class="lead">Concept ${esc(b.concept.id)} — ${esc(b.concept.title)}. ${esc(b.archetype.summary)} Every color pair below is verified against WCAG ${b.colors.contrast[0]?.target === 7 ? 'AAA' : 'AA'}.</p></section>
<section class="sg-section" id="color"><h2>Color</h2>${Object.entries(b.colors.scales).map(([n, s]) => scaleRow(n, s)).join('')}
<h3 style="margin:var(--space-9) 0 var(--space-5)">Semantic roles &amp; contrast</h3><div class="table-wrap"><table class="roles"><caption class="sr-only">Contrast checks</caption><thead><tr><th scope="col">Pair</th><th scope="col">Foreground</th><th scope="col">Background</th><th scope="col" class="num">Ratio</th><th scope="col">Result</th></tr></thead><tbody>${roles
    .map((r) => `<tr><td>${esc(r.role)}</td><td><span class="chip" style="background:${r.foreground}"></span><span class="mono">${r.foreground}</span></td><td><span class="chip" style="background:${r.background}"></span><span class="mono">${r.background}</span></td><td class="num">${r.ratio.toFixed(2)}:1</td><td><span class="badge ${r.pass ? 'badge-success' : 'badge-danger'}">${r.pass ? 'Pass' : 'Fail'} ≥ ${r.target}</span></td></tr>`)
    .join('')}</tbody></table></div></section>
<section class="sg-section" id="type"><h2>Typography</h2><p class="muted" style="margin-bottom:var(--space-6)">${esc(b.type.pairing.display.family)} / ${esc(b.type.pairing.body.family)} / ${esc(b.type.pairing.mono.family)} — ${esc(b.type.pairing.notes)} Fluid scale ${b.type.ratioMobile}→${b.type.ratioDesktop}.</p>${typeRows}</section>
<section class="sg-section" id="spacing"><h2>Spacing &amp; radius</h2><div class="stack" style="--stack:var(--space-3)">${Object.entries(b.foundations.space).filter(([, v]) => v > 0).map(([k, v]) => `<div class="space-row"><span style="width:72px">space-${k}</span><span style="width:48px">${v}px</span><span style="width:${v}px"></span></div>`).join('')}</div>
<div class="cluster" style="margin-top:var(--space-8)">${Object.entries(b.foundations.radius).filter(([k]) => k !== 'pill' && k !== 'none').map(([k, v]) => `<div class="card" style="border-radius:${v}px;padding:var(--space-5);min-width:120px"><strong>${k}</strong><p class="small muted">${v}px</p></div>`).join('')}</div></section>
<section class="sg-section" id="components"><h2>Components</h2><div class="comp-grid">
<div class="card stack"><h3>Buttons</h3><div class="cluster"><button class="btn btn-primary" type="button">Primary</button><button class="btn btn-secondary" type="button">Secondary</button><button class="btn btn-ghost" type="button">Ghost</button><button class="btn btn-primary" type="button" disabled>Disabled</button></div></div>
<div class="card stack"><h3>Form field</h3><div class="field"><label class="label" for="sg-email">Email address</label><input class="input" id="sg-email" type="email" placeholder="name@company.com"><p class="hint">We only use this to send your receipt.</p></div><label class="check"><input type="checkbox" checked> <span>Remember me</span></label></div>
<div class="card stack"><h3>Badges</h3><div class="cluster"><span class="badge">Brand</span><span class="badge badge-success">Success</span><span class="badge badge-warning">Warning</span><span class="badge badge-danger">Danger</span><span class="badge badge-info">Info</span><span class="badge badge-neutral">Neutral</span></div></div>
<div class="stack"><div class="alert alert-success" role="status">${icon('check')}<div><strong>Saved.</strong> Your changes are live.</div></div><div class="alert alert-warning">${icon('bell')}<div><strong>Heads up.</strong> Your trial ends in 3 days.</div></div><div class="alert alert-danger" role="alert">${icon('shield')}<div><strong>Payment failed.</strong> Update your card to continue.</div></div></div>
</div></section>
</main>${footerSection(c, markSvg)}`;
  return pageShell(b, { title: `${c.brand} — Design system`, description: `${c.brand} design system documentation`, bodyClass: 'page-styleguide', css }, body);
}
