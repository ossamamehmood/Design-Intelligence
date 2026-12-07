/**
 * A fast, DOM-free quality score for a finished design (0..100), run on the server for every generation.
 * It mirrors the in-browser audit where it can without rendering (slop tells, placeholders, structure, tokens,
 * accessibility basics) and adds what the browser can't judge from one frame: did the model finish the job,
 * follow DI's design system, and deliver the structure the format needs. DI uses it to rank free models per
 * kind of job, to reject broken output and move on, and as a learning signal.
 */

import { findTells } from './tells';
import { emptyPriceSlots } from './contentMend';

export interface QualityReport {
  score: number;
  issues: string[];
}

const SECTIONS: Record<string, number> = { landing: 6, system: 5, email: 3, deck: 8, carousel: 5, brand: 4, app: 2, dashboard: 3, mobile: 3 };

export function scoreDesign(html: string, kind: string, expectChars = 0): QualityReport {
  const issues: string[] = [];
  let score = 100;
  const hit = (pts: number, why: string) => {
    score -= pts;
    issues.push(why);
  };
  const lower = html.toLowerCase();
  const text = html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

  // Finished, well-formed, one document.
  if (!/<\/html>\s*$/i.test(html.trim())) hit(30, 'Document is not finished (no closing </html>).');
  if (!/<!doctype html/i.test(html)) hit(4, 'Missing <!DOCTYPE html>.');
  if ((lower.match(/<html/g) ?? []).length > 1) hit(20, 'More than one HTML document in the reply.');
  // Effort: a format delivered at a fraction of its usual size is a sketch, not a design.
  const own = html.replace(/<style id="di-tokens">[\s\S]*?<\/style>/, '');
  if (expectChars) {
    const r = own.length / expectChars;
    if (r < 0.25) hit(25, `Very thin for this format (${own.length} characters).`);
    else if (r < 0.45) hit(14, `Thin for this format (${own.length} characters).`);
    else if (r < 0.65) hit(5, `A little thin for this format (${own.length} characters).`);
  }

  // Craft visible in the CSS: real layout, enough styling, interactive states, styled navigation.
  const css = (own.match(/<style\b[^>]*>([\s\S]*?)<\/style>/gi) ?? []).join('\n');
  const decls = (css.match(/:[^;{}]+;/g) ?? []).length;
  const wantDecls = expectChars ? Math.min(160, Math.max(40, expectChars / 120)) : 60;
  if (decls < wantDecls * 0.35) hit(14, `Barely styled (${decls} CSS declarations).`);
  else if (decls < wantDecls * 0.7) hit(6, `Lightly styled (${decls} CSS declarations).`);
  if (!/display\s*:\s*(grid|flex|inline-flex|inline-grid)/i.test(own)) hit(10, 'No grid or flex layout.');
  if (/<(a|button)\b/i.test(own) && !/:hover/i.test(css)) hit(4, 'No hover states.');
  if (/<nav\b[\s\S]*?<ul\b/i.test(own) && !/list-style\s*:\s*none|list-style-type\s*:\s*none/i.test(css)) hit(6, 'Navigation left as a bulleted list.');

  // A responsive page built for the phone only: mobile-first columns (1fr, flex-direction:column) and no desktop
  // breakpoint or auto-fit grid to widen them, so a laptop shows one long column under a hamburger menu.
  if ((kind === 'landing' || kind === 'system') && css) {
    const wide = wideBlocks(css);
    const fluid = /repeat\(\s*auto-(fit|fill)/i.test(css) || /@container/i.test(css);
    const baseCss = css.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
    const singles = (baseCss.match(/grid-template-columns\s*:\s*(1fr|minmax\(0,\s*1fr\)|100%)\s*[;}]/gi) ?? []).length;
    const hiddenNav = /nav[\w-]*\s*(ul|ol)?\s*\{[^}]*display\s*:\s*none/i.test(baseCss) && /menu|burger|hamburger|toggle/i.test(own);
    const widens = /grid-template-columns|flex-direction\s*:\s*row/i.test(wide);
    const showsNav = /display\s*:\s*(flex|block|grid|inline)/i.test(wide);
    if ((singles >= 2 && !widens && !fluid) || (hiddenNav && !showsNav)) hit(14, 'Phone layout only: no desktop breakpoint widens the single-column grids or shows the nav links, so laptops get one long column under a menu button.');
  }

  // A product screen ordered from the image model comes back as smudged fake UI text: draw it in HTML instead.
  const fakeUi = (own.match(/data-di-photo="[^"]*\b(screenshot|user interface|\bui\b|interface|dashboard|app screen|software screen)\b[^"]*"/gi) ?? []).length;
  if (fakeUi) hit(Math.min(16, 8 * fakeUi), 'A product screen ordered as a photo; draw product UI in HTML/CSS/SVG.');
  const noPrice = emptyPriceSlots(own);
  if (noPrice) hit(Math.min(12, 4 * noPrice), 'Price slots with no price ("/month" alone); write honest words such as "Custom quote".');

  // Broken leftovers that show on the page (bad stitching or a model talking inside the document).
  const visible = own.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<svg[\s\S]*?<\/svg>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[a-z!/][^>]*>/gi, ' ');
  if (/(^|\s)<(\s|$)|```|<\/?[a-z]+\s*$/im.test(visible)) hit(10, 'Broken markup visible on the page (stray tags or code fences).');

  // DI's design system.
  const tokenUses = (html.match(/var\(--(color|font|space|text|radius|shadow|duration|ease|brand|neutral|leading|tracking|section|container|gutter|measure)/g) ?? []).length;
  if (tokenUses < 5) hit(16, 'Ignores the DI design tokens (hard-coded colours, type and spacing).');
  else if (tokenUses < 20) hit(6, 'Uses the DI design tokens only lightly.');
  const hexes = new Set((html.replace(/<style id="di-tokens">[\s\S]*?<\/style>/, '').match(/#[0-9a-f]{6}\b/gi) ?? []).map((h) => h.toLowerCase()));
  if (hexes.size > 14) hit(5, `${hexes.size} hard-coded hex colours outside the system.`);

  // Structure the format needs.
  const need = SECTIONS[kind];
  const sections = (html.match(/data-di-section=|<section\b/gi) ?? []).length;
  if (need && sections < Math.ceil(need / 2)) hit(12, `Only ${sections} sections; this format needs about ${need}.`);
  else if (need && sections < need) hit(4, `${sections} sections; this format usually has ${need}.`);
  if (['deck', 'carousel', 'appstore', 'card'].includes(kind) && !/class="[^"]*di-slide/.test(html)) hit(10, 'Slides are not marked as <section class="di-slide">.');
  if (!/<h1\b/i.test(html) && !['logo', 'brand', 'motion'].includes(kind)) hit(5, 'No h1.');
  if (!/<style\b/i.test(html)) hit(12, 'No stylesheet.');
  if ((kind === 'dashboard' || kind === 'deck') && !/<svg\b/i.test(html)) hit(8, 'No SVG charts.');
  if ((kind === 'logo' || kind === 'brand') && (html.match(/<svg\b/gi) ?? []).length < 3) hit(10, 'Too few SVG marks for a logo or brand board.');
  if (kind === 'motion' && !/@keyframes/i.test(html)) hit(15, 'No CSS animation in a motion piece.');

  // Slop tells and content.
  if (/lorem ipsum|dolor sit amet|\[your [a-z ]+\]|placeholder text/i.test(text)) hit(14, 'Placeholder copy (lorem ipsum or [your ...]).');
  // The tells of AI-made design, in redline order (lib/tells.ts): each is named, so a fix can target it.
  let tellPts = 0;
  for (const t of findTells(html, kind)) {
    const pts = t.id === 'emoji-icons' ? 7 : t.id === 'hype-words' ? 5 : 3;
    if (tellPts + pts > 18) break;
    tellPts += pts;
    hit(pts, `${t.pass[0].toUpperCase()}${t.pass.slice(1)}: ${t.sign}. ${t.fix}`);
  }

  // Accessibility and self-containment.
  const imgs = html.match(/<img\b[^>]*>/gi) ?? [];
  const noAlt = imgs.filter((i) => !/\balt=/i.test(i)).length;
  if (noAlt) hit(Math.min(8, noAlt * 2), `${noAlt} image(s) without alt text.`);
  if (/<img\b[^>]*\ssrc=["']https?:/i.test(html)) hit(6, 'External images (they break offline and in exports).');
  if (/<script\b[^>]*src=/i.test(html)) hit(6, 'External scripts.');
  if (!/:focus(-visible)?/i.test(html) && /<(a|button)\b/i.test(html)) hit(4, 'No visible focus styles.');
  if (/@keyframes|animation:/i.test(html) && !/prefers-reduced-motion/i.test(html)) hit(4, 'Motion without a prefers-reduced-motion fallback.');
  if (text.trim().length < (['social', 'story', 'poster', 'cover', 'adset', 'flyer', 'appstore', 'infographic'].includes(kind) ? 60 : ['thumbnail', 'linkpreview', 'card'].includes(kind) ? 12 : 200) && kind !== 'logo') hit(20, 'Almost no real copy.');

  return { score: Math.max(0, Math.min(100, Math.round(score))), issues };
}

/** The rules inside min-width media queries of 600px or more (and max-width ones of 700px or more): the desktop CSS. */
function wideBlocks(css: string): string {
  let out = '';
  const re = /@media([^{]*)\{/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css))) {
    const q = m[1];
    const wide = [...q.matchAll(/(min|max)-width\s*:\s*(\d+(?:\.\d+)?)(px|em|rem)/gi)].some((x) => {
      const px = parseFloat(x[2]) * (x[3].toLowerCase() === 'px' ? 1 : 16);
      return x[1].toLowerCase() === 'min' ? px >= 600 : px >= 700;
    });
    let depth = 1;
    let i = re.lastIndex;
    for (; i < css.length && depth > 0; i++) depth += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0;
    if (wide) out += css.slice(re.lastIndex, i) + '\n';
    re.lastIndex = i;
  }
  return out;
}
