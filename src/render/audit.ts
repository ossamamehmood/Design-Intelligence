/**
 * Rendered Design QA.
 *
 * Audits the page the browser actually paints — not the source: per-element WCAG contrast on
 * computed colors and composited backgrounds, target size (WCAG 2.5.8), accessible names,
 * images, headings, landmarks, forms, keyboard focus visibility, reduced motion, horizontal
 * overflow at three breakpoints, runtime/network errors, and visual-consistency metrics.
 * Every failure carries a machine-applicable fix hint for the remediation loop.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ensureContrast } from '../design/color/oklch.js';
import { withBrowser, type BrowserPage, type Viewport } from './browser.js';

export type Severity = 'critical' | 'serious' | 'moderate' | 'minor' | 'info';
export type AuditCategory = 'accessibility' | 'responsive' | 'visual' | 'technical' | 'motion';

export interface AuditIssue {
  id: string;
  category: AuditCategory;
  severity: Severity;
  rule: string;
  wcag?: string;
  message: string;
  selector?: string;
  snippet?: string;
  breakpoint?: string;
  fix?:
    | { kind: 'css'; selector: string; declarations: string }
    | { kind: 'global-css'; css: string }
    | { kind: 'html'; action: 'add-lang' | 'add-viewport' | 'add-title' | 'img-alt-empty' };
  data?: Record<string, unknown>;
}

export interface BreakpointResult {
  name: string;
  viewport: Viewport;
  overflow: boolean;
  screenshot?: string;
}

export interface DesignAuditReport {
  target: string;
  auditedAt: string;
  browser: string;
  contrastLevel: 'AA' | 'AAA';
  passed: boolean;
  score: number;
  scores: Record<AuditCategory, number>;
  issues: AuditIssue[];
  breakpoints: BreakpointResult[];
  metrics: Record<string, unknown>;
  logs: Array<{ level: string; source: string; text: string }>;
}

export const BREAKPOINTS: Array<{ name: string; viewport: Viewport }> = [
  { name: 'mobile', viewport: { width: 390, height: 844, deviceScaleFactor: 2, mobile: true } },
  { name: 'tablet', viewport: { width: 820, height: 1180, deviceScaleFactor: 1, mobile: true } },
  { name: 'desktop', viewport: { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false } },
];

/** Runs inside the page. Returns plain JSON. Kept dependency-free and defensive. */
const IN_PAGE_AUDIT = String.raw`(() => {
  const out = { issues: [], metrics: {} };
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const cache = new Map();
  function rgba(css) {
    if (!css) return { r: 0, g: 0, b: 0, a: 0 };
    if (cache.has(css)) return cache.get(css);
    cx.clearRect(0, 0, 1, 1); cx.fillStyle = 'rgba(0,0,0,0)'; cx.fillStyle = css; cx.fillRect(0, 0, 1, 1);
    const d = cx.getImageData(0, 0, 1, 1).data; const v = { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
    cache.set(css, v); return v;
  }
  function over(top, bottom) { const a = top.a + bottom.a * (1 - top.a); if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
    return { r: (top.r * top.a + bottom.r * bottom.a * (1 - top.a)) / a, g: (top.g * top.a + bottom.g * bottom.a * (1 - top.a)) / a, b: (top.b * top.a + bottom.b * bottom.a * (1 - top.a)) / a, a }; }
  function lum(c) { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); }
  function ratio(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function hex(c) { const h = (v) => Math.round(v).toString(16).padStart(2, '0'); return ('#' + h(c.r) + h(c.g) + h(c.b)).toUpperCase(); }
  function sel(el) { const parts = []; let n = el; while (n && n.nodeType === 1 && parts.length < 7) { let p = n.nodeName.toLowerCase();
      if (n.id && /^[A-Za-z][\w-]*$/.test(n.id)) { parts.unshift(p + '#' + n.id); break; }
      const par = n.parentElement; if (par) { const sib = Array.prototype.filter.call(par.children, (c) => c.nodeName === n.nodeName); if (sib.length > 1) p += ':nth-of-type(' + (sib.indexOf(n) + 1) + ')'; }
      parts.unshift(p); n = par; } return parts.join(' > '); }
  function snip(el) { return (el.outerHTML || '').replace(/\s+/g, ' ').slice(0, 160); }
  function visible(el) { if (!el.getClientRects().length) return false; const s = getComputedStyle(el); if (s.visibility === 'hidden' || s.display === 'none') return false;
    let n = el; while (n && n.nodeType === 1) { const st = getComputedStyle(n); if (parseFloat(st.opacity) < 0.05) return false; n = n.parentElement; } return true; }
  function srOnly(el) { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return (r.width <= 2 && r.height <= 2) || s.clip === 'rect(0px, 0px, 0px, 0px)' || s.clipPath === 'inset(50%)'; }
  function bgOf(el) { const layers = []; let n = el; let uncertain = false;
    while (n && n.nodeType === 1) { const s = getComputedStyle(n);
      if (s.backgroundImage && /gradient|url\(/.test(s.backgroundImage)) uncertain = true;
      const c = rgba(s.backgroundColor); if (c.a > 0) layers.push(c); if (c.a >= 0.999) break; n = n.parentElement; }
    let acc = { r: 255, g: 255, b: 255, a: 1 }; for (let i = layers.length - 1; i >= 0; i--) acc = over(layers[i], acc); return { color: acc, uncertain }; }
  const add = (category, severity, rule, message, el, extra) => out.issues.push(Object.assign({ category, severity, rule, message, selector: el ? sel(el) : undefined, snippet: el ? snip(el) : undefined }, extra || {}));
  const AAA = window.__DI_CONTRAST_LEVEL === 'AAA';

  // 1. Text contrast on rendered colors.
  const seen = new Set(); const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let textNodes = 0, contrastChecked = 0; const sizes = new Map(), families = new Map(), textColors = new Map();
  while (tw.nextNode()) { const t = tw.currentNode; if (!t.nodeValue || !t.nodeValue.trim()) continue; const el = t.parentElement; if (!el || seen.has(el)) continue; seen.add(el);
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'OPTION'].includes(el.tagName)) continue; if (!visible(el) || srOnly(el)) continue; textNodes++;
    const s = getComputedStyle(el); const size = parseFloat(s.fontSize); const weight = parseInt(s.fontWeight, 10) || 400;
    sizes.set(Math.round(size), (sizes.get(Math.round(size)) || 0) + 1); families.set(s.fontFamily.split(',')[0].replace(/["']/g, '').trim(), 1);
    const bg = bgOf(el); let fg = rgba(s.color); fg = over(fg, bg.color); textColors.set(hex(fg), 1);
    const large = size >= 24 || (size >= 18.66 && weight >= 700); const target = AAA ? (large ? 4.5 : 7) : (large ? 3 : 4.5);
    const r = ratio(fg, bg.color); contrastChecked++;
    if (r + 0.005 < target) {
      if (bg.uncertain) add('accessibility', 'info', 'contrast-over-image', 'Text sits on a gradient or image; measured ' + r.toFixed(2) + ':1 against the base color — verify visually.', el, { data: { fg: hex(fg), bg: hex(bg.color), ratio: +r.toFixed(2), target } });
      else add('accessibility', r < target - 1.5 ? 'serious' : 'moderate', 'color-contrast', 'Text contrast ' + r.toFixed(2) + ':1 is below ' + target + ':1 (' + hex(fg) + ' on ' + hex(bg.color) + ', ' + Math.round(size) + 'px).', el, { wcag: AAA ? '1.4.6' : '1.4.3', data: { fg: hex(fg), bg: hex(bg.color), ratio: +r.toFixed(2), target, sizePx: size } });
    } }
  out.metrics.textElements = textNodes; out.metrics.contrastChecked = contrastChecked;
  out.metrics.distinctFontSizes = sizes.size; out.metrics.fontFamilies = Array.from(families.keys()); out.metrics.distinctTextColors = textColors.size;

  // 2. Interactive targets + accessible names.
  const interactive = document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [role=tab], [tabindex]:not([tabindex="-1"])');
  let small = 0;
  function nameOf(el) { const aria = el.getAttribute('aria-label'); if (aria && aria.trim()) return aria.trim();
    const lb = el.getAttribute('aria-labelledby'); if (lb) { const txt = lb.split(/\s+/).map((id) => (document.getElementById(id) || {}).textContent || '').join(' ').trim(); if (txt) return txt; }
    if (el.labels && el.labels.length) { const txt = Array.prototype.map.call(el.labels, (l) => l.textContent).join(' ').trim(); if (txt) return txt; }
    const txt = (el.innerText || el.textContent || '').trim(); if (txt) return txt; const img = el.querySelector && el.querySelector('img[alt], svg[aria-label], [aria-label]');
    if (img) return img.getAttribute('alt') || img.getAttribute('aria-label') || ''; if (el.getAttribute('title')) return el.getAttribute('title'); if (el.value && el.type !== 'text') return String(el.value); return ''; }
  interactive.forEach((el) => { if (!visible(el)) return; const r = el.getBoundingClientRect();
    const inlineLink = el.tagName === 'A' && el.parentElement && ['P', 'LI', 'SPAN', 'TD', 'DD', 'FIGCAPTION'].includes(el.parentElement.tagName) && (el.parentElement.textContent || '').trim().length > (el.textContent || '').trim().length + 12;
    if (!inlineLink && (r.width < 24 || r.height < 24)) { small++; add('accessibility', 'serious', 'target-size', 'Interactive target is ' + Math.round(r.width) + '×' + Math.round(r.height) + 'px (WCAG 2.5.8 requires ≥ 24×24).', el, { wcag: '2.5.8', fix: { kind: 'css', selector: sel(el), declarations: 'min-height:44px;min-width:44px;display:inline-flex;align-items:center;justify-content:center' } }); }
    else if (!inlineLink && (r.height < 40 || r.width < 40) && !['INPUT'].includes(el.tagName)) add('accessibility', 'minor', 'target-size-enhanced', 'Target ' + Math.round(r.width) + '×' + Math.round(r.height) + 'px is below the 44px touch recommendation.', el, { wcag: '2.5.5' });
    if (!nameOf(el)) add('accessibility', 'serious', 'accessible-name', 'Interactive element has no accessible name.', el, { wcag: '4.1.2' }); });
  out.metrics.interactiveElements = interactive.length; out.metrics.smallTargets = small;

  // 3. Images and graphics.
  document.querySelectorAll('img').forEach((img) => { if (!img.hasAttribute('alt')) add('accessibility', 'serious', 'image-alt', 'Image has no alt attribute.', img, { wcag: '1.1.1', fix: { kind: 'html', action: 'img-alt-empty' } });
    if (!img.getAttribute('width') && !img.style.width && !img.style.aspectRatio) add('technical', 'minor', 'image-dimensions', 'Image without explicit width/height risks layout shift.', img); });
  document.querySelectorAll('svg[role=img]').forEach((svg) => { if (!svg.getAttribute('aria-label') && !svg.querySelector('title')) add('accessibility', 'moderate', 'svg-name', 'svg role="img" without aria-label or <title>.', svg, { wcag: '1.1.1' }); });

  // 4. Document structure.
  const h1s = document.querySelectorAll('h1'); if (h1s.length !== 1) add('accessibility', 'moderate', 'single-h1', 'Expected exactly one <h1>, found ' + h1s.length + '.', h1s[1] || null, { wcag: '1.3.1' });
  let last = 0; document.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach((h) => { const lvl = +h.tagName[1]; if (last && lvl > last + 1) add('accessibility', 'moderate', 'heading-order', 'Heading level jumps from h' + last + ' to h' + lvl + '.', h, { wcag: '1.3.1' }); last = lvl; });
  const mains = document.querySelectorAll('main'); if (mains.length !== 1) add('accessibility', 'serious', 'landmark-main', 'Expected one <main> landmark, found ' + mains.length + '.', null, { wcag: '1.3.1' });
  if (!document.documentElement.getAttribute('lang')) add('accessibility', 'serious', 'html-lang', '<html> has no lang attribute.', null, { wcag: '3.1.1', fix: { kind: 'html', action: 'add-lang' } });
  if (!document.title.trim()) add('accessibility', 'serious', 'document-title', 'Document has no <title>.', null, { wcag: '2.4.2', fix: { kind: 'html', action: 'add-title' } });
  if (!document.querySelector('meta[name=viewport]')) add('responsive', 'serious', 'meta-viewport', 'Missing <meta name="viewport">.', null, { fix: { kind: 'html', action: 'add-viewport' } });
  document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]), select, textarea').forEach((f) => { if (!nameOf(f) && !f.getAttribute('placeholder')) add('accessibility', 'serious', 'form-label', 'Form field has no label.', f, { wcag: '3.3.2' }); else if (!(f.labels && f.labels.length) && !f.getAttribute('aria-label') && !f.getAttribute('aria-labelledby')) add('accessibility', 'moderate', 'form-label-visible', 'Form field relies on placeholder instead of a persistent label.', f, { wcag: '3.3.2' }); });
  const ids = new Map(); document.querySelectorAll('[id]').forEach((e) => ids.set(e.id, (ids.get(e.id) || 0) + 1)); ids.forEach((n, id) => { if (n > 1) add('technical', 'moderate', 'duplicate-id', 'Duplicate id "' + id + '" (' + n + ' elements).', null); });

  // 5. Spacing rhythm (4px grid adherence) across layout containers.
  let spacingTotal = 0, onGrid = 0; document.querySelectorAll('main *').forEach((el, i) => { if (i > 900) return; const s = getComputedStyle(el);
    ['paddingTop', 'paddingBottom', 'marginTop', 'marginBottom', 'rowGap', 'columnGap'].forEach((k) => { const v = parseFloat(s[k]); if (v > 0 && v < 400) { spacingTotal++; if (Math.abs(v / 4 - Math.round(v / 4)) < 0.13) onGrid++; } }); });
  out.metrics.spacingOnGridPct = spacingTotal ? Math.round((onGrid / spacingTotal) * 100) : 100;
  out.metrics.bodyFontSizePx = parseFloat(getComputedStyle(document.body).fontSize);
  out.metrics.title = document.title;
  return out;
})()`;

const OVERFLOW_PROBE = String.raw`(() => {
  const vw = document.documentElement.clientWidth; const overflow = document.documentElement.scrollWidth > vw + 1; const offenders = [];
  if (overflow) { const all = document.body.querySelectorAll('*'); for (const el of all) { const r = el.getBoundingClientRect(); if (r.right > vw + 1 && r.width > 0) {
        let n = el.parentElement, clipped = false; while (n) { const ox = getComputedStyle(n).overflowX; if (ox === 'auto' || ox === 'hidden' || ox === 'scroll' || ox === 'clip') { if (n.getBoundingClientRect().right <= vw + 1) { clipped = true; break; } } n = n.parentElement; }
        if (!clipped) { offenders.push({ selector: selOf(el), right: Math.round(r.right), width: Math.round(r.width) }); if (offenders.length >= 6) break; } } } }
  // Classic grid blowout: a single implicit/auto track sized to min-content. Fix the track, not the children.
  const gridFixes = [];
  if (overflow) { for (const o of offenders) { let n = document.querySelector(o.selector); n = n && n.parentElement; while (n && n !== document.body) { const s = getComputedStyle(n);
        if ((s.display === 'grid' || s.display === 'inline-grid') && s.gridTemplateColumns.trim().split(/\s+/).length === 1) { const sel = selOf(n); if (!gridFixes.includes(sel)) gridFixes.push(sel); break; } n = n.parentElement; } } }
  return { overflow, scrollWidth: document.documentElement.scrollWidth, viewport: vw, offenders, gridFixes };
  function selOf(el) { let p = [], m = el; while (m && m.nodeType === 1 && p.length < 6) { let s = m.nodeName.toLowerCase(); const par = m.parentElement; if (par) { const sib = Array.prototype.filter.call(par.children, (c) => c.nodeName === m.nodeName); if (sib.length > 1) s += ':nth-of-type(' + (sib.indexOf(m) + 1) + ')'; } p.unshift(s); m = par; } return p.join(' > '); }
})()`;

const FOCUS_PROBE = String.raw`(() => { const el = document.activeElement; if (!el || el === document.body) return { focused: false };
  const s = getComputedStyle(el); const visible = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== 'none');
  let p = [], m = el; while (m && m.nodeType === 1 && p.length < 6) { let x = m.nodeName.toLowerCase(); const par = m.parentElement; if (par) { const sib = Array.prototype.filter.call(par.children, (c) => c.nodeName === m.nodeName); if (sib.length > 1) x += ':nth-of-type(' + (sib.indexOf(m) + 1) + ')'; } p.unshift(x); m = par; }
  return { focused: true, visible, selector: p.join(' > '), tag: el.tagName, text: (el.innerText || el.getAttribute('aria-label') || '').slice(0, 40) }; })()`;

const MOTION_PROBE = String.raw`(() => { if (!document.getAnimations) return { running: 0 };
  const running = document.getAnimations().filter((a) => { const t = a.effect && a.effect.getTiming ? a.effect.getTiming() : {}; const d = typeof t.duration === 'number' ? t.duration : 0; return a.playState === 'running' && (d > 50 || t.iterations === Infinity); });
  return { running: running.length }; })()`;

const WEIGHTS: Record<Severity, number> = { critical: 15, serious: 8, moderate: 3, minor: 1, info: 0 };

export function scoreIssues(issues: AuditIssue[]): { score: number; scores: Record<AuditCategory, number> } {
  const cats: AuditCategory[] = ['accessibility', 'responsive', 'visual', 'technical', 'motion'];
  const scores = {} as Record<AuditCategory, number>;
  for (const c of cats) {
    const penalty = issues.filter((i) => i.category === c).reduce((acc, i) => acc + WEIGHTS[i.severity], 0);
    scores[c] = Math.max(0, 100 - penalty);
  }
  const score = Math.round(scores.accessibility * 0.35 + scores.responsive * 0.2 + scores.visual * 0.15 + scores.technical * 0.15 + scores.motion * 0.15);
  return { score, scores };
}

async function auditOnPage(page: BrowserPage, target: string, opts: { contrastLevel: 'AA' | 'AAA'; screenshotsDir?: string; prefix: string; themes?: Array<'light' | 'dark'> }): Promise<Omit<DesignAuditReport, 'target' | 'auditedAt' | 'browser' | 'passed' | 'score' | 'scores'>> {
  const issues: AuditIssue[] = [];
  const breakpoints: BreakpointResult[] = [];
  let metrics: Record<string, unknown> = {};

  await page.setViewport(BREAKPOINTS[2].viewport);
  await page.goto(target, 300);
  await page.evaluate(`window.__DI_CONTRAST_LEVEL = ${JSON.stringify(opts.contrastLevel)}; true`);

  // Grow the viewport once so reveal-on-scroll content is painted before auditing colors.
  const fullH = await page.evaluate<number>('document.documentElement.scrollHeight');
  await page.setViewport({ ...BREAKPOINTS[2].viewport, height: Math.min(Math.max(fullH, 900), 12000) });
  await new Promise((r) => setTimeout(r, 500));
  const desktopAudit = await page.evaluate<{ issues: AuditIssue[]; metrics: Record<string, unknown> }>(IN_PAGE_AUDIT);
  issues.push(...desktopAudit.issues.map((i) => ({ ...i, breakpoint: 'desktop' })));
  metrics = desktopAudit.metrics;

  for (const theme of opts.themes ?? []) {
    await page.evaluate(`document.documentElement.setAttribute('data-theme', ${JSON.stringify(theme)}); true`);
    await new Promise((r) => setTimeout(r, 200));
    const themed = await page.evaluate<{ issues: AuditIssue[] }>(IN_PAGE_AUDIT);
    issues.push(...themed.issues.filter((i) => i.rule === 'color-contrast').map((i) => ({ ...i, breakpoint: `desktop/${theme}`, message: `[${theme} theme] ${i.message}` })));
  }
  if (opts.themes?.length) {
    await page.evaluate(`document.documentElement.removeAttribute('data-theme'); true`);
  }

  for (const bp of BREAKPOINTS) {
    await page.setViewport(bp.viewport);
    await new Promise((r) => setTimeout(r, 250));
    const probe = await page.evaluate<{ overflow: boolean; scrollWidth: number; viewport: number; offenders: Array<{ selector: string; right: number }>; gridFixes: string[] }>(OVERFLOW_PROBE);
    if (probe.overflow) {
      issues.push({
        id: '', category: 'responsive', severity: 'serious', rule: 'horizontal-overflow', breakpoint: bp.name,
        message: `Page scrolls horizontally at ${bp.viewport.width}px (content ${probe.scrollWidth}px wide).`,
        data: { offenders: probe.offenders },
      });
      for (const g of probe.gridFixes ?? []) {
        issues.push({ id: '', category: 'responsive', severity: 'moderate', rule: 'grid-blowout', breakpoint: bp.name, selector: g, message: 'Single-track grid sized to its widest child (min-content blowout).', fix: { kind: 'css', selector: g, declarations: 'grid-template-columns:minmax(0,1fr)' } });
      }
      for (const o of probe.offenders.slice(0, 4)) {
        issues.push({ id: '', category: 'responsive', severity: 'moderate', rule: 'overflow-offender', breakpoint: bp.name, selector: o.selector, message: `Element extends to ${o.right}px at a ${bp.viewport.width}px viewport.`, fix: { kind: 'css', selector: o.selector, declarations: 'max-width:100%;min-width:0;overflow-wrap:anywhere' } });
      }
    }
    if (bp.name === 'mobile') {
      const mobileAudit = await page.evaluate<{ issues: AuditIssue[] }>(IN_PAGE_AUDIT);
      issues.push(...mobileAudit.issues.filter((i) => i.rule === 'target-size' || i.rule === 'color-contrast').map((i) => ({ ...i, breakpoint: 'mobile' })));
      const bodyPx = await page.evaluate<number>('parseFloat(getComputedStyle(document.body).fontSize)');
      if (bodyPx < 16) issues.push({ id: '', category: 'visual', severity: 'moderate', rule: 'mobile-body-size', breakpoint: 'mobile', message: `Body text is ${bodyPx}px on mobile; 16px+ avoids zoom and improves legibility.` });
    }
    let screenshot: string | undefined;
    if (opts.screenshotsDir) {
      fs.mkdirSync(opts.screenshotsDir, { recursive: true });
      screenshot = path.join(opts.screenshotsDir, `${opts.prefix}${bp.name}.png`);
      fs.writeFileSync(screenshot, await page.screenshot({ fullPage: true, maxHeight: bp.name === 'mobile' ? 9000 : 7000 }));
    }
    breakpoints.push({ name: bp.name, viewport: bp.viewport, overflow: probe.overflow, screenshot });
  }

  // Keyboard focus visibility (first three tab stops).
  await page.setViewport(BREAKPOINTS[2].viewport);
  await page.evaluate('window.scrollTo(0,0); document.activeElement && document.activeElement.blur && document.activeElement.blur(); true');
  let focusChecked = 0;
  for (let i = 0; i < 3; i++) {
    await page.pressKey('Tab');
    const f = await page.evaluate<{ focused: boolean; visible?: boolean; selector?: string; text?: string }>(FOCUS_PROBE);
    if (!f.focused) break;
    focusChecked++;
    if (!f.visible) {
      issues.push({ id: '', category: 'accessibility', severity: 'serious', rule: 'focus-visible', wcag: '2.4.7', selector: f.selector, message: `Keyboard focus on "${f.text ?? f.selector}" has no visible indicator.`, fix: { kind: 'global-css', css: ':focus-visible{outline:2px solid currentColor;outline-offset:3px}' } });
      break;
    }
  }
  metrics.focusStopsChecked = focusChecked;

  // Reduced motion: no long-running animations once the user asks for less motion.
  await page.emulateMedia([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.goto(target, 400);
  const motion = await page.evaluate<{ running: number }>(MOTION_PROBE);
  if (motion.running > 0) {
    issues.push({ id: '', category: 'motion', severity: 'serious', rule: 'reduced-motion', wcag: '2.3.3', message: `${motion.running} animation(s) keep running with prefers-reduced-motion: reduce.`, fix: { kind: 'global-css', css: '@media (prefers-reduced-motion: reduce){*,*::before,*::after{animation-duration:.01ms !important;animation-iteration-count:1 !important;transition-duration:.01ms !important;scroll-behavior:auto !important}}' } });
  }
  await page.emulateMedia([]);
  metrics.runningAnimationsReduced = motion.running;

  // Visual consistency heuristics.
  const sizes = Number(metrics.distinctFontSizes ?? 0);
  if (sizes > 11) issues.push({ id: '', category: 'visual', severity: 'moderate', rule: 'type-scale-consistency', message: `${sizes} distinct font sizes in use; a disciplined scale usually needs ≤ 10.` });
  const families = (metrics.fontFamilies as string[] | undefined) ?? [];
  if (families.length > 3) issues.push({ id: '', category: 'visual', severity: 'moderate', rule: 'font-family-count', message: `${families.length} font families rendered (${families.join(', ')}); keep to 2–3.` });
  const onGrid = Number(metrics.spacingOnGridPct ?? 100);
  if (onGrid < 80) issues.push({ id: '', category: 'visual', severity: 'minor', rule: 'spacing-rhythm', message: `Only ${onGrid}% of spacing values sit on the 4px grid.` });

  return { issues, breakpoints, metrics, logs: page.logs, contrastLevel: opts.contrastLevel };
}

export interface AuditOptions {
  contrastLevel?: 'AA' | 'AAA';
  screenshotsDir?: string;
  screenshotPrefix?: string;
  themes?: Array<'light' | 'dark'>;
}

/** Audits an HTML file (or file/http URL) in a real headless browser. */
export async function auditDesign(target: string, opts: AuditOptions = {}): Promise<DesignAuditReport> {
  return withBrowser(async (browser) => {
    const page = await browser.newPage();
    try {
      const res = await auditOnPage(page, target, {
        contrastLevel: opts.contrastLevel ?? 'AA',
        screenshotsDir: opts.screenshotsDir,
        prefix: opts.screenshotPrefix ?? 'screen-',
        themes: opts.themes,
      });
      const seenLogs = new Set<string>();
      for (const log of res.logs) {
        const key = `${log.source}:${log.text}`;
        if (seenLogs.has(key)) continue;
        seenLogs.add(key);
        if (log.level === 'error') res.issues.push({ id: '', category: 'technical', severity: log.source === 'exception' ? 'serious' : 'moderate', rule: `runtime-${log.source}`, message: log.text.slice(0, 300) });
        else if (log.source === 'network') res.issues.push({ id: '', category: 'technical', severity: 'minor', rule: 'network-failure', message: log.text.slice(0, 300) });
      }
      res.issues.forEach((issue, idx) => {
        issue.id = `${issue.rule}-${idx + 1}`;
      });
      const { score, scores } = scoreIssues(res.issues);
      const blocking = res.issues.some((i) => i.severity === 'critical' || (i.severity === 'serious' && i.category !== 'technical'));
      return {
        target,
        auditedAt: new Date().toISOString(),
        browser: path.basename(browser.executable),
        passed: !blocking && score >= 85,
        score,
        scores,
        ...res,
      };
    } finally {
      await page.close();
    }
  });
}

/**
 * Converts audit issues into a CSS patch + HTML edits. Contrast fixes are solved in OKLCH
 * against the measured background so hue is preserved.
 */
export function buildRemediation(report: DesignAuditReport): { css: string; htmlActions: Set<string>; applied: string[]; manual: string[] } {
  const rules = new Map<string, string>();
  const globals = new Set<string>();
  const htmlActions = new Set<string>();
  const applied: string[] = [];
  const manual: string[] = [];
  for (const issue of report.issues) {
    if (issue.rule === 'color-contrast' && issue.selector && issue.data && !issue.breakpoint?.includes('/')) {
      const { fg, bg, target } = issue.data as { fg: string; bg: string; target: number };
      const fix = ensureContrast(fg, bg, target + 0.05);
      if (fix.met) {
        rules.set(issue.selector, `${rules.get(issue.selector) ?? ''}color:${fix.hex} !important;`);
        applied.push(`Contrast: ${issue.selector} ${fg} → ${fix.hex} (${fix.ratio}:1)`);
      } else manual.push(issue.message);
      continue;
    }
    if (!issue.fix) {
      if (issue.severity === 'serious' || issue.severity === 'critical') manual.push(`${issue.rule}: ${issue.message}`);
      continue;
    }
    if (issue.fix.kind === 'css') {
      rules.set(issue.fix.selector, `${rules.get(issue.fix.selector) ?? ''}${issue.fix.declarations};`);
      applied.push(`${issue.rule}: ${issue.fix.selector}`);
    } else if (issue.fix.kind === 'global-css') {
      globals.add(issue.fix.css);
      applied.push(`${issue.rule}: global rule`);
    } else {
      htmlActions.add(issue.fix.action);
      applied.push(`${issue.rule}: ${issue.fix.action}`);
    }
  }
  const css = [...globals, ...[...rules.entries()].map(([s, d]) => `${s}{${[...new Set(d.split(';').filter(Boolean))].join(';')}}`)].join('\n');
  return { css, htmlActions, applied: [...new Set(applied)], manual: [...new Set(manual)] };
}

/** Applies a remediation to an HTML string (idempotent: replaces a previous DI QA block). */
export function applyRemediationToHtml(html: string, remediation: { css: string; htmlActions: Set<string> }, title = 'Untitled'): string {
  let out = html;
  if (remediation.htmlActions.has('add-lang') && !/<html[^>]*\blang=/i.test(out)) out = out.replace(/<html(\s|>)/i, '<html lang="en"$1');
  if (remediation.htmlActions.has('add-viewport') && !/name=["']viewport["']/i.test(out)) out = out.replace(/<head([^>]*)>/i, '<head$1>\n<meta name="viewport" content="width=device-width, initial-scale=1">');
  if (remediation.htmlActions.has('add-title') && !/<title>[^<]+<\/title>/i.test(out)) out = out.replace(/<head([^>]*)>/i, `<head$1>\n<title>${title}</title>`);
  if (remediation.htmlActions.has('img-alt-empty')) out = out.replace(/<img(?![^>]*\balt=)([^>]*)>/gi, '<img alt=""$1>');
  if (remediation.css.trim()) {
    const block = `<style id="di-qa-fixes">\n/* Automatic QA remediations by DESIGN INTELLIGENCE */\n${remediation.css}\n</style>`;
    if (/<style id="di-qa-fixes">[\s\S]*?<\/style>/.test(out)) out = out.replace(/<style id="di-qa-fixes">[\s\S]*?<\/style>/, block);
    else if (/<\/head>/i.test(out)) out = out.replace(/<\/head>/i, `${block}\n</head>`);
    else out = `${block}\n${out}`;
  }
  return out;
}
