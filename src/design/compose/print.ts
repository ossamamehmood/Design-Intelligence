/**
 * Fixed-format composers: brand guidelines (PDF), business card (PDF with bleed), poster (PDF),
 * social media set (exact platform pixel sizes), presentation deck (16:9 PDF), HTML email,
 * motion piece (timed CSS animation for APNG/video capture), and generative art sets.
 */
import type { DesignSystemBundle } from '../system.js';
import type { PageContent } from './content.js';
import { MARKS, lockupSvg, type MarkColors, type MarkKind } from '../brand/logo.js';
import { generativeArtSvg, icon, seedFrom, styleForArchetype, type ArtStyle } from './visuals.js';
import { artPalette, esc } from './web.js';
import { formatOklch, hexToOklch, parseColor } from '../color/oklch.js';

function fontsHead(b: DesignSystemBundle, extraCss: string, title: string, pageSize?: string): string {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${esc(b.type.fontsUrl)}">
<link rel="stylesheet" href="assets/tokens.css"><link rel="stylesheet" href="assets/styles.css">
<style>${pageSize ? `@page{size:${pageSize};margin:0}` : ''}
html,body{background:var(--color-canvas)}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
${extraCss}</style></head>`;
}

function inlineMark(svg: string): string {
  return svg.replace(/role="img" aria-label="[^"]*"/, 'aria-hidden="true" focusable="false"');
}

const artPal = artPalette;

export interface BrandAssets {
  markKind: MarkKind;
  colors: MarkColors;
  markSvg: string;
  monoSvg: string;
  reversedSvg: string;
  lockupHorizontal: string;
  lockupStacked: string;
}

export function buildBrandAssets(b: DesignSystemBundle, name: string, markKind: MarkKind, initials: string): BrandAssets {
  const t = b.colors.themes.light;
  const colors: MarkColors = { primary: t.accent, secondary: b.colors.scales.secondary[500], ink: t.textPrimary, paper: '#FFFFFF' };
  const opts = { initials, fontFamily: `${b.type.pairing.display.family}, sans-serif`, fontWeight: b.type.pairing.headingWeight };
  const mark = MARKS[markKind];
  const markSvg = mark.svg(colors, opts);
  const monoSvg = mark.svg({ primary: t.textPrimary, secondary: t.textPrimary, ink: t.textPrimary, paper: '#FFFFFF' }, { ...opts, mono: true });
  const reversedSvg = mark.svg({ primary: '#FFFFFF', secondary: '#FFFFFF', ink: '#FFFFFF', paper: t.accent }, { ...opts, mono: true });
  const lock = (layout: 'horizontal' | 'stacked') =>
    lockupSvg({ markSvg, name, layout, textColor: t.textPrimary, fontFamily: `${b.type.pairing.display.family}, sans-serif`, fontWeight: b.type.pairing.headingWeight, uppercase: b.type.pairing.displayCase === 'uppercase' });
  return { markKind, colors, markSvg, monoSvg, reversedSvg, lockupHorizontal: lock('horizontal'), lockupStacked: lock('stacked') };
}

// ---------------------------------------------------------------- Brand guidelines (A4 landscape)
export function renderBrandGuidelines(b: DesignSystemBundle, c: PageContent, a: BrandAssets): string {
  const t = b.colors.themes.light;
  const idea = MARKS[a.markKind];
  const css = `body{margin:0;background:#888}
.page{width:297mm;height:210mm;overflow:hidden;position:relative;background:var(--color-canvas);color:var(--color-text);padding:16mm 18mm;display:flex;flex-direction:column;gap:8mm;break-after:page;page-break-after:always;margin:0 auto}
@media screen{.page{margin:10mm auto;box-shadow:0 8px 30px rgba(0,0,0,.25)}}
.page:last-child{break-after:auto}
.p-head{display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid var(--color-border-strong);padding-bottom:4mm;font-size:10pt;color:var(--color-text-secondary)}
.p-head strong{font-family:var(--font-display);color:var(--color-text);font-size:12pt}
.page h2{font-size:30pt;line-height:1.05;max-width:20ch}
.page h3{font-size:13pt;font-family:var(--font-body);font-weight:600;text-transform:none;letter-spacing:0}
.page p{font-size:10.5pt;line-height:1.5;color:var(--color-text-secondary);max-width:70ch}
.cols{display:grid;gap:8mm;grid-template-columns:repeat(var(--n,2),1fr);flex:1;min-height:0}
.box{border:1px solid var(--color-border-subtle);border-radius:var(--radius-md);padding:6mm;display:grid;place-items:center;background:var(--color-surface)}
.box svg{max-width:100%;max-height:100%}
.cover{background:var(--color-accent);color:var(--color-on-accent);justify-content:space-between}
.cover h1{font-size:54pt;line-height:1;color:var(--color-on-accent);max-width:14ch}
.cover p{color:var(--color-on-accent)}
.clear{position:relative;padding:14mm;border:1.5px dashed var(--color-accent-text);border-radius:4px}
.clear svg{width:60mm;height:60mm}
.swatches{display:grid;grid-template-columns:repeat(4,1fr);gap:5mm}
.sw{border-radius:var(--radius-md);overflow:hidden;border:1px solid var(--color-border-subtle);font-size:8.5pt}
.sw div:first-child{height:24mm}
.sw div:last-child{padding:3mm;line-height:1.5;background:var(--color-surface)}
.scale{display:grid;grid-template-columns:repeat(11,1fr);border-radius:var(--radius-sm);overflow:hidden;height:14mm}
.scale span{display:grid;place-items:end center;font-size:7pt;padding-bottom:1.5mm}
.dont{position:relative}
.dont .box{height:40mm}
.dont p{margin-top:2mm;font-size:9pt}
.x{position:absolute;top:2mm;right:3mm;width:7mm;height:7mm;border-radius:50%;background:var(--color-danger);color:#fff;display:grid;place-items:center;font-weight:700;font-size:10pt}
.spec{display:grid;gap:3mm}
.spec .row{display:grid;grid-template-columns:28mm 1fr;align-items:baseline;gap:4mm;border-bottom:1px solid var(--color-border-subtle);padding-bottom:2mm}
.spec .meta{font-family:var(--font-mono);font-size:8pt;color:var(--color-text-muted)}
.grid12{display:grid;grid-template-columns:repeat(12,1fr);gap:3mm;height:40mm}
.grid12 span{background:var(--color-accent-subtle);border:1px solid var(--color-accent)}
.art{border-radius:var(--radius-md);overflow:hidden;height:62mm}
.art svg{width:100%;height:100%}
.mini-card{width:85mm;height:55mm;border-radius:2mm;box-shadow:0 2px 10px rgba(0,0,0,.15);padding:5mm;display:flex;flex-direction:column;justify-content:space-between}
.mini-card.front{background:var(--color-accent);color:var(--color-on-accent)}
.mini-card.back{background:#fff;color:var(--color-text)}
.mini-social{width:62mm;height:62mm;border-radius:2mm;overflow:hidden;position:relative;background:var(--color-surface-sunken);display:flex;flex-direction:column;justify-content:flex-end;padding:5mm}
.mini-social svg.bg{position:absolute;inset:0;width:100%;height:100%}
.mini-social h4{position:relative;font-size:15pt;line-height:1.05;background:var(--color-canvas);padding:2mm 3mm;border-radius:1mm}
.voice{display:grid;grid-template-columns:1fr 1fr;gap:6mm}
.voice div{border-top:2px solid var(--color-accent);padding-top:3mm}`;
  const head = (n: number, title: string) => `<div class="p-head"><strong>${esc(c.brand)}</strong><span>${n.toString().padStart(2, '0')} — ${esc(title)}</span></div>`;
  const swatch = (label: string, hex: string) => {
    const rgb = parseColor(hex);
    return `<div class="sw"><div style="background:${hex}"></div><div><strong>${esc(label)}</strong><br>${hex}<br>RGB ${Math.round(rgb.r * 255)} ${Math.round(rgb.g * 255)} ${Math.round(rgb.b * 255)}<br>${formatOklch(hexToOklch(hex))}</div></div>`;
  };
  const scale = Object.entries(b.colors.scales.brand)
    .map(([k, v]) => `<span style="background:${v};color:${Number(k) >= 500 ? '#fff' : '#000'}">${k}</span>`)
    .join('');
  const pages = [
    `<section class="page cover"><div style="width:44mm">${inlineMark(a.reversedSvg)}</div><div><h1>${esc(c.brand)}</h1><p style="font-size:14pt;margin-top:4mm">Brand guidelines · Concept ${esc(b.concept.id)}: ${esc(b.concept.title)}</p></div><p>Version 1.0 · ${new Date().toISOString().slice(0, 10)} · Generated with DESIGN INTELLIGENCE</p></section>`,
    `<section class="page">${head(1, 'Brand idea')}<h2>${esc(c.tagline)}.</h2><div class="cols"><div class="stack" style="--stack:4mm"><h3>Positioning</h3><p>${esc(b.concept.tagline)}</p><h3>Why this direction</h3>${b.concept.rationale.map((r) => `<p>— ${esc(r)}</p>`).join('')}</div><div class="art">${generativeArtSvg(styleForArchetype(b.archetype.id), artPal(b), seedFrom(c.brand + 'idea'), 900, 700, 'Brand mood composition')}</div></div></section>`,
    `<section class="page">${head(2, 'Logo')}<div class="cols" style="--n:2"><div class="box">${inlineMark(a.lockupHorizontal)}</div><div class="stack" style="--stack:4mm"><h3>${esc(idea.name)} mark</h3><p>${esc(idea.idea)}</p><h3>Clear space &amp; minimum size</h3><p>Keep clear space equal to half the mark's height on every side. Minimum size: 24 px on screen, 10 mm in print. Never place the logo on a background below 3:1 contrast.</p><div style="display:flex;gap:8mm;align-items:center"><div class="clear">${inlineMark(a.markSvg)}</div><div style="width:10mm">${inlineMark(a.markSvg)}</div><span class="spec"><span class="meta">10 mm minimum</span></span></div></div></div></section>`,
    `<section class="page">${head(3, 'Logo variations')}<div class="cols" style="--n:4"><div class="stack" style="--stack:3mm"><div class="box" style="height:50mm">${inlineMark(a.markSvg)}</div><p>Primary color</p></div><div class="stack" style="--stack:3mm"><div class="box" style="height:50mm">${inlineMark(a.monoSvg)}</div><p>One-color ink</p></div><div class="stack" style="--stack:3mm"><div class="box" style="height:50mm;background:${t.accent}">${inlineMark(a.reversedSvg)}</div><p>Reversed on brand color</p></div><div class="stack" style="--stack:3mm"><div class="box" style="height:50mm;background:${b.colors.themes.dark.canvas}">${inlineMark(a.reversedSvg.replace(new RegExp(t.accent, 'g'), b.colors.themes.dark.canvas))}</div><p>Reversed on dark</p></div></div>
<h3>Don't</h3><div class="cols" style="--n:4">${[['transform:scaleX(1.6)', 'Stretch or distort'], ['filter:hue-rotate(140deg)', 'Recolor outside the palette'], ['transform:rotate(-18deg)', 'Rotate or tilt'], ['opacity:.35', 'Place on low-contrast backgrounds']]
      .map(([s, l]) => `<div class="dont"><div class="box"><div style="width:22mm;${s}">${inlineMark(a.markSvg)}</div></div><span class="x" aria-hidden="true">✕</span><p>${l}</p></div>`)
      .join('')}</div></section>`,
    `<section class="page">${head(4, 'Color')}<h2>Color system</h2><div class="swatches">${swatch('Brand / accent', t.accent)}${swatch('Secondary', t.secondary)}${swatch('Ink', t.textPrimary)}${swatch('Canvas', t.canvas)}</div><h3>Brand scale (OKLCH, perceptually even)</h3><div class="scale">${scale}</div><p>All text and interface pairs are solved to WCAG ${b.colors.contrast[0]?.target === 7 ? 'AAA (7:1)' : 'AA (4.5:1)'}; see tokens/ for light and dark themes and platform exports.</p></section>`,
    `<section class="page">${head(5, 'Typography')}<div class="cols"><div class="stack" style="--stack:4mm"><p class="spec"><span class="meta">Display</span></p><p style="font-family:var(--font-display);font-size:54pt;line-height:1;color:var(--color-text);font-weight:${b.type.pairing.headingWeight};text-transform:var(--heading-case)">${esc(b.type.pairing.display.family)}</p><p style="font-family:var(--font-display);font-size:20pt;color:var(--color-text);text-transform:var(--heading-case)">ABCDEFGHIJKLMNOPQRSTUVWXYZ<br>abcdefghijklmnopqrstuvwxyz 0123456789</p></div><div class="stack" style="--stack:4mm"><p class="spec"><span class="meta">Body</span></p><p style="font-family:var(--font-body);font-size:24pt;line-height:1.1;color:var(--color-text)">${esc(b.type.pairing.body.family)}</p><p style="font-size:11pt">${esc(c.heroSubhead)}</p><div class="spec">${[...b.type.steps].reverse().slice(0, 7).map((s) => `<div class="row"><span class="meta">${s.name} · ${s.maxPx}px</span><span style="font-size:${Math.min(s.maxPx, 40) * 0.75}pt;line-height:1.1;color:var(--color-text)">${esc(c.brand)}</span></div>`).join('')}</div></div></div></section>`,
    `<section class="page">${head(6, 'Layout & graphic language')}<div class="cols"><div class="stack" style="--stack:4mm"><h3>12-column grid</h3><div class="grid12">${'<span></span>'.repeat(12)}</div><p>${esc(b.archetype.layoutSignature)}. Spacing follows a 4 px base unit; corner radius ${b.foundations.radius.md}–${b.foundations.radius.lg} px; motion ${esc(b.foundations.motion.style)} at ${b.foundations.motion.duration.base} ms.</p></div><div class="stack" style="--stack:4mm"><h3>Imagery</h3><div class="art" style="height:50mm">${generativeArtSvg(styleForArchetype(b.archetype.id), artPal(b), seedFrom(c.brand + 'g1'), 900, 500, 'Graphic element study')}</div><p>${esc(b.archetype.imagery)}.</p></div></div></section>`,
    `<section class="page">${head(7, 'Applications')}<div class="cols" style="--n:3;align-items:start"><div class="stack" style="--stack:4mm"><div class="mini-card front"><div style="width:12mm">${inlineMark(a.reversedSvg)}</div><strong style="font-family:var(--font-display);font-size:14pt">${esc(c.brand)}</strong></div><div class="mini-card back"><div><strong>Firstname Lastname</strong><br><span style="font-size:8pt">Role / Title</span></div><span style="font-size:8pt">name@${esc(c.brand.toLowerCase().replace(/[^a-z0-9]/g, ''))}.example</span></div></div><div class="mini-social"><svg class="bg" viewBox="0 0 400 400" aria-hidden="true">${generativeArtSvg(styleForArchetype(b.archetype.id), artPal(b), seedFrom(c.brand + 's'), 400, 400).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg><h4>${esc(c.heroHeadline)}</h4></div><div class="stack" style="--stack:3mm"><h3>Tone of voice</h3><div class="voice"><div><strong>We are</strong><p>${esc(b.archetype.tags.slice(0, 3).join(', '))}</p></div><div><strong>We avoid</strong><p>Hype, jargon, vague superlatives</p></div></div><p>${esc(c.voice)}</p></div></div></section>`,
  ];
  return `${fontsHead(b, css, `${c.brand} brand guidelines`, '297mm 210mm')}<body>${pages.join('\n')}</body></html>`;
}

// ---------------------------------------------------------------- Business card (85×55 mm + 3 mm bleed)
export function renderBusinessCard(b: DesignSystemBundle, c: PageContent, a: BrandAssets): string {
  const css = `body{margin:0}
.card-page{width:91mm;height:61mm;position:relative;overflow:hidden;break-after:page;page-break-after:always}
.card-page:last-child{break-after:auto}
.safe{position:absolute;inset:6mm;display:flex;flex-direction:column;justify-content:space-between}
.front{background:var(--color-accent);color:var(--color-on-accent)}
.back{background:#FFFFFF;color:${b.colors.themes.light.textPrimary}}
.front .name{font-family:var(--font-display);font-weight:${b.type.pairing.headingWeight};font-size:15pt;letter-spacing:-.01em;text-transform:var(--heading-case)}
.back .person{font-family:var(--font-display);font-size:11pt;font-weight:${b.type.pairing.headingWeight}}
.back p{margin:0;font-size:7.5pt;line-height:1.45;max-width:none}
.back .rule{width:10mm;height:1.2mm;background:var(--color-accent)}`;
  const domain = `${c.brand.toLowerCase().replace(/[^a-z0-9]/g, '')}.example`;
  return `${fontsHead(b, css, `${c.brand} business card`, '91mm 61mm')}<body>
<section class="card-page front" aria-label="Card front"><div class="safe"><div style="width:13mm">${inlineMark(a.reversedSvg)}</div><div class="name">${esc(c.brand)}</div></div></section>
<section class="card-page back" aria-label="Card back"><div class="safe"><div><div class="person">Firstname Lastname</div><p>Role / Title</p></div><div class="rule"></div><div><p>name@${domain}</p><p>+00 000 000 0000</p><p>${domain}</p></div></div></section>
</body></html>`;
}

// ---------------------------------------------------------------- Poster (A3 portrait)
export function renderPoster(b: DesignSystemBundle, c: PageContent, a: BrandAssets): string {
  const css = `body{margin:0}
.poster{width:297mm;height:420mm;position:relative;overflow:hidden;background:var(--color-canvas);color:var(--color-text);display:grid;grid-template-rows:1fr auto}
.poster-art{position:relative;overflow:hidden}
.poster-art svg{position:absolute;inset:0;width:100%;height:100%}
.poster-copy{padding:16mm 18mm 18mm;display:grid;gap:8mm;background:var(--color-canvas)}
.poster h1{font-size:64pt;line-height:.98;max-width:12ch}
.poster .meta{display:flex;justify-content:space-between;align-items:end;gap:10mm;border-top:2px solid var(--color-text);padding-top:6mm}
.poster .meta p{font-size:12pt;max-width:60ch;color:var(--color-text-secondary)}
.poster .brandline{display:flex;align-items:center;gap:4mm;font-family:var(--font-display);font-size:16pt;font-weight:${b.type.pairing.headingWeight}}
.poster .brandline svg{width:14mm;height:14mm}`;
  return `${fontsHead(b, css, `${c.brand} poster`, '297mm 420mm')}<body><main class="poster"><div class="poster-art">${generativeArtSvg(styleForArchetype(b.archetype.id), artPal(b), seedFrom(c.brand + 'poster'), 1190, 1100, `${c.brand} poster artwork`)}</div>
<div class="poster-copy"><span class="eyebrow">${esc(c.heroEyebrow)}</span><h1>${esc(c.heroHeadline)}</h1><div class="meta"><p>${esc(c.heroSubhead)}</p><div class="brandline">${inlineMark(a.markSvg)}<span>${esc(c.brand)}</span></div></div></div></main></body></html>`;
}

// ---------------------------------------------------------------- Social set
export interface SocialAsset {
  name: string;
  width: number;
  height: number;
  platform: string;
  html: string;
}

export function renderSocialSet(b: DesignSystemBundle, c: PageContent, a: BrandAssets): SocialAsset[] {
  const t = b.theme;
  const base = (w: number, h: number, inner: string, extra = '') => `${fontsHead(
    b,
    `html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden}
.frame{position:relative;width:${w}px;height:${h}px;overflow:hidden;background:var(--color-canvas);color:var(--color-text);font-family:var(--font-body)}
.frame h1,.frame h2{text-transform:var(--heading-case)}
.bgart{position:absolute;inset:0}.bgart svg{width:100%;height:100%}
.brandtag{position:absolute;display:flex;align-items:center;gap:14px;font-family:var(--font-display);font-weight:${b.type.pairing.headingWeight};font-size:30px;color:var(--color-text)}
.brandtag svg{width:48px;height:48px}
.pill{display:inline-block;padding:10px 22px;border-radius:999px;background:var(--color-accent);color:var(--color-on-accent);font-weight:700;font-size:26px}
${extra}`,
    `${c.brand} social`
  )}<body><div class="frame">${inner}</div></body></html>`;
  const tag = (pos: string) => `<div class="brandtag" style="${pos}">${inlineMark(a.markSvg)}<span>${esc(c.brand)}</span></div>`;
  const art = (w: number, h: number, seed: string, style?: ArtStyle) => `<div class="bgart">${generativeArtSvg(style ?? styleForArchetype(b.archetype.id), artPal(b), seedFrom(c.brand + seed), w, h, 'Background art')}</div>`;
  const f0 = c.features[0];
  const s0 = c.stats[0];
  return [
    {
      name: 'announce-1080x1080', width: 1080, height: 1080, platform: 'Instagram / LinkedIn feed',
      html: base(1080, 1080, `${art(1080, 620, 'a')}<div style="position:absolute;left:0;right:0;bottom:0;height:520px;background:var(--color-canvas);padding:64px 72px;display:flex;flex-direction:column;gap:28px"><span class="pill" style="align-self:flex-start">New</span><h1 style="font-size:84px;line-height:1;margin:0;max-width:14ch">${esc(c.heroHeadline)}</h1></div>${tag('top:56px;left:64px;background:var(--color-canvas);padding:12px 20px;border-radius:999px')}`),
    },
    {
      name: 'feature-1080x1350', width: 1080, height: 1350, platform: 'Instagram portrait',
      html: base(1080, 1350, `<div style="position:absolute;inset:0;padding:96px 84px;display:flex;flex-direction:column;justify-content:center;gap:40px"><div style="width:128px;height:128px;border-radius:32px;background:var(--color-accent-subtle);color:var(--color-accent-text);display:grid;place-items:center">${icon(f0.icon, { size: 72 })}</div><h1 style="font-size:96px;line-height:1;margin:0">${esc(f0.title)}</h1><p style="font-size:38px;line-height:1.35;color:var(--color-text-secondary);max-width:none">${esc(f0.body)}</p></div>${tag('bottom:72px;left:84px')}`),
    },
    {
      name: 'stat-1080x1080', width: 1080, height: 1080, platform: 'Instagram / LinkedIn feed',
      html: base(1080, 1080, `<div style="position:absolute;inset:0;background:var(--color-accent);color:var(--color-on-accent);padding:96px;display:flex;flex-direction:column;justify-content:center;gap:24px"><div style="font-family:var(--font-display);font-weight:${b.type.pairing.headingWeight};font-size:260px;line-height:.9;letter-spacing:-.04em">${esc(s0.value)}</div><div style="font-size:52px;line-height:1.15;max-width:16ch">${esc(s0.label)}</div></div><div class="brandtag" style="bottom:72px;left:96px;color:var(--color-on-accent)">${inlineMark(a.reversedSvg)}<span>${esc(c.brand)}</span></div>`),
    },
    {
      name: 'quote-1080x1350', width: 1080, height: 1350, platform: 'Instagram portrait',
      html: base(1080, 1350, `<div style="position:absolute;inset:0;padding:110px 90px;display:flex;flex-direction:column;justify-content:center;gap:40px;background:var(--color-surface-sunken)"><div style="font-family:var(--font-display);font-size:220px;line-height:.5;color:var(--color-accent-text);height:90px">“</div><p style="font-family:var(--font-display);font-size:64px;line-height:1.2;color:var(--color-text);max-width:none">${esc(c.testimonial.quote)}</p><p style="font-size:32px;color:var(--color-text-secondary);font-weight:600">— ${esc(c.testimonial.role)}</p></div>${tag('top:72px;left:90px')}`),
    },
    {
      name: 'story-1080x1920', width: 1080, height: 1920, platform: 'Instagram / TikTok story',
      html: base(1080, 1920, `${art(1080, 1100, 'st')}<div style="position:absolute;left:0;right:0;bottom:0;height:820px;background:var(--color-canvas);padding:90px 84px;display:flex;flex-direction:column;gap:40px"><h1 style="font-size:104px;line-height:1;margin:0">${esc(c.ctaHeading)}</h1><p style="font-size:40px;line-height:1.35;color:var(--color-text-secondary);max-width:none">${esc(c.ctaBody)}</p><span class="pill" style="align-self:flex-start;font-size:36px;padding:18px 36px">${esc(c.primaryCta)} →</span></div>${tag('top:96px;left:84px;background:var(--color-canvas);padding:14px 24px;border-radius:999px')}`),
    },
    {
      name: 'link-1200x630', width: 1200, height: 630, platform: 'Open Graph / X / LinkedIn link preview',
      html: base(1200, 630, `<div style="position:absolute;right:0;top:0;bottom:0;width:440px">${art(440, 630, 'og')}</div><div style="position:absolute;left:0;top:0;bottom:0;width:760px;padding:64px;display:flex;flex-direction:column;justify-content:space-between"><div class="brandtag" style="position:static">${inlineMark(a.markSvg)}<span>${esc(c.brand)}</span></div><h1 style="font-size:68px;line-height:1.02;margin:0;max-width:14ch">${esc(c.heroHeadline)}</h1><p style="font-size:26px;color:var(--color-text-secondary);max-width:none">${esc(c.tagline)}</p></div>`),
    },
    {
      name: 'banner-1584x396', width: 1584, height: 396, platform: 'LinkedIn banner',
      html: base(1584, 396, `${art(1584, 396, 'bn', 'stripes')}<div style="position:absolute;left:480px;top:96px;background:var(--color-canvas);padding:28px 40px;border-radius:${b.foundations.radius.lg}px;box-shadow:${t.borderSubtle ? '0 10px 30px rgba(0,0,0,.15)' : 'none'}"><h1 style="font-size:52px;line-height:1.05;margin:0;max-width:22ch">${esc(c.tagline)}</h1></div>`),
    },
  ];
}

// ---------------------------------------------------------------- Presentation (16:9)
export function renderDeck(b: DesignSystemBundle, c: PageContent, a: BrandAssets): string {
  const css = `body{margin:0;background:#666}
.slide{width:1920px;height:1080px;position:relative;overflow:hidden;background:var(--color-canvas);color:var(--color-text);padding:110px 140px;display:flex;flex-direction:column;gap:56px;break-after:page;page-break-after:always}
.slide:last-child{break-after:auto}
@media screen{.slide{margin:40px auto;transform-origin:top center}}
.slide h1{font-size:120px;line-height:1;max-width:14ch}
.slide h2{font-size:84px;line-height:1.04;max-width:18ch}
.slide p{font-size:34px;line-height:1.4;color:var(--color-text-secondary);max-width:60ch}
.slide .eyebrow{font-size:22px}
.foot{position:absolute;left:140px;right:140px;bottom:56px;display:flex;justify-content:space-between;font-size:22px;color:var(--color-text-muted)}
.s-title{background:var(--color-accent);color:var(--color-on-accent);justify-content:flex-end}
.s-title h1,.s-title p,.s-title .eyebrow,.s-title .foot{color:var(--color-on-accent)}
.s-title .eyebrow::before{background:var(--color-on-accent)}
.cols3{display:grid;grid-template-columns:repeat(3,1fr);gap:48px}
.cols3 .card{padding:48px;display:grid;gap:24px;align-content:start}
.cols3 .card h3{font-size:40px;line-height:1.1}
.cols3 .card p{font-size:26px}
.cols3 .icon-tile{width:88px;height:88px;border-radius:20px}.cols3 .icon-tile svg{width:44px;height:44px}
.bigstats{display:grid;grid-template-columns:repeat(3,1fr);gap:64px}
.bigstats div{border-top:4px solid var(--color-accent);padding-top:32px}
.bigstats strong{display:block;font-family:var(--font-display);font-size:140px;line-height:1;font-weight:var(--heading-weight);letter-spacing:-.03em}
.bigstats span{font-size:30px;color:var(--color-text-secondary)}
.art-right{position:absolute;right:0;top:0;bottom:0;width:760px}.art-right svg{width:100%;height:100%}
.quote-slide{background:var(--color-surface-sunken);justify-content:center}
.quote-slide blockquote{margin:0;font-family:var(--font-display);font-size:72px;line-height:1.15;max-width:24ch;color:var(--color-text);text-transform:none}`;
  const foot = (n: number) => `<div class="foot"><span>${esc(c.brand)}</span><span>${String(n).padStart(2, '0')}</span></div>`;
  const slides = [
    `<section class="slide s-title"><div style="width:120px">${inlineMark(a.reversedSvg)}</div><span class="eyebrow">${esc(c.heroEyebrow)}</span><h1>${esc(c.heroHeadline)}</h1><p>${esc(c.tagline)}</p>${foot(1)}</section>`,
    `<section class="slide"><span class="eyebrow">The opportunity</span><h2>${esc(c.featuresHeading)}</h2><p style="max-width:34ch">${esc(c.heroSubhead)}</p><div class="art-right">${generativeArtSvg(styleForArchetype(b.archetype.id), artPal(b), seedFrom(c.brand + 'deck'), 760, 1080, 'Opportunity visual')}</div>${foot(2)}</section>`,
    `<section class="slide"><span class="eyebrow">What we offer</span><h2>Three things that matter most</h2><div class="cols3">${c.features.slice(0, 3).map((f) => `<div class="card"><div class="icon-tile">${icon(f.icon)}</div><h3>${esc(f.title)}</h3><p>${esc(f.body)}</p></div>`).join('')}</div>${foot(3)}</section>`,
    `<section class="slide"><span class="eyebrow">By the numbers</span><h2>Results our customers see</h2><div class="bigstats">${c.stats.map((s) => `<div><strong>${esc(s.value)}</strong><span>${esc(s.label)}</span></div>`).join('')}</div>${foot(4)}</section>`,
    `<section class="slide"><span class="eyebrow">How it works</span><h2>${esc(c.stepsHeading)}</h2><div class="cols3">${c.steps.map((s, i) => `<div class="card"><span class="step-num" style="font-family:var(--font-display);font-size:72px;color:var(--color-accent-text);line-height:1">0${i + 1}</span><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p></div>`).join('')}</div>${foot(5)}</section>`,
    `<section class="slide quote-slide"><blockquote>“${esc(c.testimonial.quote)}”</blockquote><p style="font-weight:600">— ${esc(c.testimonial.role)}</p>${foot(6)}</section>`,
    `<section class="slide s-title" style="justify-content:center"><h1>${esc(c.ctaHeading)}</h1><p>${esc(c.ctaBody)}</p>${foot(7)}</section>`,
  ];
  return `${fontsHead(b, css, `${c.brand} presentation`, '1920px 1080px')}<body>${slides.join('\n')}</body></html>`;
}

// ---------------------------------------------------------------- Email (table layout, inline styles)
export function renderEmail(b: DesignSystemBundle, c: PageContent, a: BrandAssets): string {
  const t = b.colors.themes.light;
  const font = `${b.type.pairing.body.family}, Arial, Helvetica, sans-serif`;
  const dfont = `${b.type.pairing.display.family}, Georgia, Arial, sans-serif`;
  const btn = (label: string) => `<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td style="border-radius:${b.foundations.radius.md}px;background:${t.accent}"><a href="#" style="display:inline-block;padding:16px 28px;font-family:${font};font-size:16px;font-weight:700;color:${t.onAccent};text-decoration:none;border-radius:${b.foundations.radius.md}px">${esc(label)}</a></td></tr></table>`;
  return `<!DOCTYPE html><html lang="en" xmlns="http://www.w3.org/1999/xhtml"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(c.brand)} — ${esc(c.heroHeadline)}</title>
<link rel="stylesheet" href="${esc(b.type.fontsUrl)}">
<style>@media (max-width:620px){.wrap{width:100% !important}.px{padding-left:24px !important;padding-right:24px !important}.h1{font-size:30px !important}}</style></head>
<body style="margin:0;padding:0;background:${t.surfaceSunken}">
<div style="display:none;max-height:0;overflow:hidden">${esc(c.heroSubhead.slice(0, 110))}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${t.surfaceSunken}"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" class="wrap" width="600" cellspacing="0" cellpadding="0" border="0" style="width:600px;background:#FFFFFF;border-radius:${b.foundations.radius.lg}px;overflow:hidden">
<tr><td class="px" style="padding:32px 48px 8px"><table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td style="width:40px">${a.markSvg.replace('width="64" height="64"', 'width="40" height="40"')}</td><td style="padding-left:12px;font-family:${dfont};font-size:20px;font-weight:700;color:${t.textPrimary}">${esc(c.brand)}</td></tr></table></td></tr>
<tr><td class="px" style="padding:24px 48px 8px"><h1 class="h1" style="margin:0;font-family:${dfont};font-size:38px;line-height:1.1;color:${t.textPrimary}">${esc(c.heroHeadline)}</h1></td></tr>
<tr><td class="px" style="padding:12px 48px 24px;font-family:${font};font-size:17px;line-height:1.6;color:${t.textSecondary}">${esc(c.heroSubhead)}</td></tr>
<tr><td class="px" style="padding:0 48px 32px">${btn(c.primaryCta)}</td></tr>
<tr><td class="px" style="padding:0 48px"><hr style="border:0;border-top:1px solid ${t.borderSubtle};margin:0"></td></tr>
${c.features
  .slice(0, 3)
  .map((f) => `<tr><td class="px" style="padding:24px 48px 0;font-family:${font}"><p style="margin:0 0 4px;font-size:17px;font-weight:700;color:${t.textPrimary}">${esc(f.title)}</p><p style="margin:0;font-size:15px;line-height:1.6;color:${t.textSecondary}">${esc(f.body)}</p></td></tr>`)
  .join('')}
<tr><td class="px" style="padding:32px 48px 40px">${btn(c.secondaryCta)}</td></tr>
<tr><td class="px" style="padding:24px 48px;background:${t.surfaceSunken};font-family:${font};font-size:13px;line-height:1.6;color:${t.textMuted}">${esc(c.footerNote)}<br>You are receiving this because you signed up at ${esc(c.brand)}. <a href="#" style="color:${t.accentText}">Unsubscribe</a> · <a href="#" style="color:${t.accentText}">Preferences</a></td></tr>
</table></td></tr></table></body></html>`;
}

// ---------------------------------------------------------------- Motion piece (timed CSS, capture-ready)
export function renderMotionPiece(b: DesignSystemBundle, c: PageContent, a: BrandAssets): { html: string; durationMs: number } {
  const words = c.heroHeadline.split(/\s+/);
  const ease = 'cubic-bezier(.23,1,.32,1)';
  const css = `html,body{margin:0;width:1280px;height:720px;overflow:hidden;background:var(--color-canvas)}
.stage{position:relative;width:1280px;height:720px;overflow:hidden;background:var(--color-canvas);color:var(--color-text)}
.wipe{position:absolute;inset:0;background:var(--color-accent);transform-origin:left;animation:wipe 1100ms ${ease} both}
.mark{position:absolute;left:110px;top:120px;width:120px;height:120px;animation:pop 900ms ${ease} 700ms both}
.headline{position:absolute;left:110px;top:290px;right:110px;font-family:var(--font-display);font-weight:${b.type.pairing.headingWeight};font-size:84px;line-height:1.02;letter-spacing:-.02em;text-transform:var(--heading-case);margin:0}
.headline span{display:inline-block;animation:rise 800ms ${ease} both}
.tag{position:absolute;left:110px;bottom:110px;font-size:28px;color:var(--color-text-secondary);animation:fade 700ms ease-out ${1500 + words.length * 90}ms both}
.bar{position:absolute;right:110px;bottom:118px;height:8px;width:260px;background:var(--color-accent);transform-origin:right;animation:grow 900ms ${ease} ${1600 + words.length * 90}ms both}
@keyframes wipe{0%{transform:scaleX(1)}100%{transform:scaleX(0)}}
@keyframes pop{0%{transform:scale(.4) rotate(-12deg);opacity:0}100%{transform:none;opacity:1}}
@keyframes rise{0%{transform:translateY(42px);opacity:0}100%{transform:none;opacity:1}}
@keyframes fade{0%{opacity:0}100%{opacity:1}}
@keyframes grow{0%{transform:scaleX(0)}100%{transform:scaleX(1)}}
@media (prefers-reduced-motion: reduce){.wipe{display:none}.mark,.headline span,.tag,.bar{animation:none !important;opacity:1;transform:none}}`;
  const durationMs = 1600 + words.length * 90 + 900 + 600;
  const html = `${fontsHead(b, css, `${c.brand} motion`)}<body><main class="stage" aria-label="${esc(c.brand)} animated title card"><div class="mark">${inlineMark(a.markSvg)}</div><h1 class="headline">${words.map((w, i) => `<span style="animation-delay:${900 + i * 90}ms">${esc(w)}</span>`).join(' ')}</h1><p class="tag">${esc(c.tagline)}</p><div class="bar" aria-hidden="true"></div><div class="wipe" aria-hidden="true"></div></main></body></html>`;
  return { html, durationMs };
}

export function renderArtSet(b: DesignSystemBundle, name: string): Array<{ name: string; svg: string }> {
  const styles: ArtStyle[] = ['bauhaus', 'flow', 'contour', 'orbits', 'halftone', 'stripes'];
  return styles.map((s, i) => ({
    name: `art-${s}`,
    svg: generativeArtSvg(s, artPal(b), seedFrom(name + s + i), 1600, 1200, `${name} ${s} composition`),
  }));
}
