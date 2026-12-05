/**
 * A fast, DOM-free quality score for a finished design (0..100), run on the server for every generation.
 * It mirrors the in-browser audit where it can without rendering (slop tells, placeholders, structure, tokens,
 * accessibility basics) and adds what the browser can't judge from one frame: did the model finish the job,
 * follow DI's design system, and deliver the structure the format needs. DI uses it to rank free models per
 * kind of job, to reject broken output and move on, and as a learning signal.
 */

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
  if ((kind === 'deck' || kind === 'carousel') && !/class="[^"]*di-slide/.test(html)) hit(10, 'Slides are not marked as <section class="di-slide">.');
  if (!/<h1\b/i.test(html) && !['logo', 'brand', 'motion'].includes(kind)) hit(5, 'No h1.');
  if (!/<style\b/i.test(html)) hit(12, 'No stylesheet.');
  if ((kind === 'dashboard' || kind === 'deck') && !/<svg\b/i.test(html)) hit(8, 'No SVG charts.');
  if ((kind === 'logo' || kind === 'brand') && (html.match(/<svg\b/gi) ?? []).length < 3) hit(10, 'Too few SVG marks for a logo or brand board.');
  if (kind === 'motion' && !/@keyframes/i.test(html)) hit(15, 'No CSS animation in a motion piece.');

  // Slop tells and content.
  if (/lorem ipsum|dolor sit amet|\[your [a-z ]+\]|placeholder text/i.test(text)) hit(14, 'Placeholder copy (lorem ipsum or [your ...]).');
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(text)) hit(7, 'Emoji used as icons.');
  const cliches = text.match(/\b(unlock|empower|seamless(ly)?|revolutioni[sz]e|next-gen(eration)?|supercharge|elevate your|cutting-edge|game-?changer|leverage)\b/gi) ?? [];
  if (cliches.length > 1) hit(Math.min(10, cliches.length * 3), `Clichéd copy: ${[...new Set(cliches.map((c) => c.toLowerCase()))].slice(0, 4).join(', ')}.`);
  if ((html.replace(/<style id="di-tokens">[\s\S]*?<\/style>/, '').match(/gradient\(/gi) ?? []).length > 10) hit(5, 'Gradient overuse.');
  if ((html.match(/backdrop-filter/gi) ?? []).length > 4) hit(3, 'Glass overuse.');

  // Accessibility and self-containment.
  const imgs = html.match(/<img\b[^>]*>/gi) ?? [];
  const noAlt = imgs.filter((i) => !/\balt=/i.test(i)).length;
  if (noAlt) hit(Math.min(8, noAlt * 2), `${noAlt} image(s) without alt text.`);
  if (/<img\b[^>]*\ssrc=["']https?:/i.test(html)) hit(6, 'External images (they break offline and in exports).');
  if (/<script\b[^>]*src=/i.test(html)) hit(6, 'External scripts.');
  if (!/:focus(-visible)?/i.test(html) && /<(a|button)\b/i.test(html)) hit(4, 'No visible focus styles.');
  if (/@keyframes|animation:/i.test(html) && !/prefers-reduced-motion/i.test(html)) hit(4, 'Motion without a prefers-reduced-motion fallback.');
  if (text.trim().length < (['social', 'story', 'poster'].includes(kind) ? 60 : 200) && kind !== 'logo') hit(20, 'Almost no real copy.');

  return { score: Math.max(0, Math.min(100, Math.round(score))), issues };
}
