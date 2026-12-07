/**
 * The tells of AI-made design, found in a design's HTML without rendering it, and grouped by the order a designer
 * fixes them in a redline review: spacing, colour, icons, copy, type, layout, details, visuals, motion.
 *
 * The list comes from DI's redline-review skill (skill-library/interface/redline-review/references/signs.md).
 * DI uses it three ways: the server quality score names each tell it finds, the critic is asked to name tells
 * instead of saying "generic", and the fix loop works through the passes one at a time, in order, so a fix for
 * colour never undoes a fix for spacing.
 */

export const REDLINE_PASSES = ['spacing', 'colour', 'icons', 'copy', 'type', 'layout', 'details', 'visuals', 'motion'] as const;
export type RedlinePass = (typeof REDLINE_PASSES)[number];

export interface Tell {
  pass: RedlinePass;
  id: string;
  sign: string; // what was found, in a few words
  fix: string; // what a designer would do instead
}

const own = (html: string) => html.replace(/<style id="di-tokens">[\s\S]*?<\/style>/, '');
const cssOf = (html: string) => (own(html).match(/<style\b[^>]*>([\s\S]*?)<\/style>/gi) ?? []).join('\n') + '\n' + (html.match(/\sstyle="[^"]*"/gi) ?? []).join('\n');
const visibleText = (html: string) =>
  own(html)
    .replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ');

/** Hue (0-360) of a #rrggbb or rgb()/rgba() colour, or null for greys and unparseable values. */
export function hueOf(c: string): number | null {
  let r: number, g: number, b: number;
  const hex = c.match(/^#([0-9a-f]{6}|[0-9a-f]{3})$/i);
  const rgb = c.match(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].split('').map((x) => x + x).join('') : hex[1];
    [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  } else if (rgb) [r, g, b] = [rgb[1], rgb[2], rgb[3]].map(Number);
  else return null;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max - min < 28) return null; // grey enough to have no real hue
  const d = max - min;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return Math.round((h * 60 + 360) % 360);
}

const COLOR = /#[0-9a-f]{6}\b|#[0-9a-f]{3}\b|rgba?\([^)]*\)/gi;
/** Violet, purple and magenta: the heart of the default "AI gradient" family. With blue (200+) it makes the classic pair. */
const violet = (h: number | null) => h != null && h >= 250 && h <= 335;
const coolOrViolet = (h: number | null) => h != null && h >= 200 && h <= 335;

const HYPE = /\b(supercharge[sd]?|seamless(ly)?|unlock(s|ing)?|revolutioni[sz]e[sd]?|game-?changer|next-gen(eration)?|magic(al)?ly|effortless(ly)?|empower(s|ing)?|cutting-edge|elevate your|leverage)\b/gi;

/** Every tell found in a design, in redline order. `kind` relaxes checks that a format legitimately needs (posters set type heavy). */
export function findTells(html: string, kind = 'landing'): Tell[] {
  const out: Tell[] = [];
  const css = cssOf(html);
  const text = visibleText(html);
  const graphic = ['poster', 'social', 'story', 'carousel', 'thumbnail', 'linkpreview', 'cover', 'adset', 'motion', 'logo', 'brand', 'infographic', 'appstore', 'flyer', 'card'].includes(kind);
  const add = (pass: RedlinePass, id: string, sign: string, fix: string) => out.push({ pass, id, sign, fix });

  // Spacing: arbitrary values off the 4 px scale.
  const odd = (css.match(/(?:margin|padding|gap)[\w-]*\s*:\s*[^;}"]+/gi) ?? [])
    .flatMap((d) => d.match(/\b(\d{1,3})px\b/g) ?? [])
    .map((v) => parseInt(v, 10))
    .filter((n) => n > 2 && n % 4 !== 0 && n % 2 !== 0);
  if (odd.length >= 6) add('spacing', 'off-scale-spacing', `${odd.length} spacing values off the 4px scale (${[...new Set(odd)].slice(0, 4).join('px, ')}px)`, 'Snap every margin, padding and gap to the spacing tokens on the 4px scale.');

  // Colour: the AI gradient, gradient text, coloured glows, colour washes.
  const gradients = css.match(/(linear|radial|conic)-gradient\([^;{}]*\)/gi) ?? [];
  const aiGradients = gradients.filter((gr) => {
    const hues = (gr.match(COLOR) ?? []).map(hueOf).filter((h) => h != null);
    return hues.length >= 2 && hues.every(coolOrViolet) && hues.some(violet);
  });
  if (aiGradients.length >= 2) add('colour', 'ai-gradient', `${aiGradients.length} purple-to-blue or violet-to-pink gradients`, 'One calm surface; keep the accent for the one thing that matters, and drop the purple gradients.');
  if (/background-clip\s*:\s*text|-webkit-background-clip\s*:\s*text/i.test(css) && !graphic) add('colour', 'gradient-text', 'gradient text in headings', 'Set headings in solid text colour.');
  const glows = (css.match(/(?:box-shadow|drop-shadow|text-shadow)[^;{}]*/gi) ?? []).filter((s) => {
    const blur = Math.max(0, ...(s.match(/\b(\d{2,3})px\b/g) ?? []).map((v) => parseInt(v, 10)));
    return blur >= 16 && (s.match(COLOR) ?? []).some((c) => hueOf(c) != null);
  });
  if (glows.length >= 3) add('colour', 'coloured-glow', `${glows.length} coloured glows`, 'Remove the glows; build depth from surface steps and hairline borders.');
  const blobs = (css.match(/filter\s*:\s*blur\(\s*(\d+)px/gi) ?? []).filter((f) => parseInt(f.replace(/\D+/g, ''), 10) >= 40);
  if (blobs.length >= 2 || (css.match(/radial-gradient\(/gi) ?? []).length >= 4) add('colour', 'colour-wash', 'blurred blobs or radial colour washes behind content', 'Remove the washes; let one image, shape or type idea carry the page.');

  // Icons: emoji standing in for icons, the AI sparkle.
  const emoji = text.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu) ?? [];
  if (emoji.length) add('icons', 'emoji-icons', `${emoji.length} emoji used as icons or decoration`, 'Use one line-icon family (inline SVG, same stroke) or no icon.');
  if (/✨/u.test(text)) add('icons', 'sparkle', 'a sparkle for anything AI', 'Remove the sparkle.');

  // Copy: shouting, hype, greetings, wordy placeholders.
  const bangs = (text.match(/!/g) ?? []).length;
  if (bangs >= 3) add('copy', 'exclamations', `${bangs} exclamation marks`, 'State things plainly, without exclamation marks.');
  const hype = text.match(HYPE) ?? [];
  if (hype.length) add('copy', 'hype-words', `hype words: ${[...new Set(hype.map((h) => h.toLowerCase()))].slice(0, 3).join(', ')}`, 'Say what the thing actually does, in specific words.');
  if (/\bwelcome back\b|\bhey there\b|\bhello there\b/i.test(text)) add('copy', 'greeting', 'a greeting as the headline', 'Title the screen with the page or period, not a greeting.');
  if (/\btrusted by (?:over |more than )?(?:\d|teams|leading|thousands|millions|the (?:world|best))|\bloved by (?:\d|teams|thousands)|\bjoin (?:over |more than )?\d[\d,.]*k?\+? (?:users|teams|customers|people|creators)/i.test(text)) add('copy', 'vague-proof', 'vague social proof ("Trusted by leading teams")', 'Show proof the brief gives, or leave the row out.');
  if (/search anything|type anything|ask me anything/i.test(html)) add('copy', 'wordy-placeholder', 'a wordy placeholder', 'Use a one-word placeholder, like "Search".');

  // Type: shouty uppercase labels with wide tracking, too many weights.
  const tracked = (css.match(/text-transform\s*:\s*uppercase[^}]*letter-spacing\s*:\s*(0\.(1[5-9]|[2-9]\d*)em|[2-9]px|\d{2}px)|letter-spacing\s*:\s*(0\.(1[5-9]|[2-9]\d*)em|[3-9]px)[^}]*text-transform\s*:\s*uppercase/gi) ?? []).length;
  // The one italic word dropped into a roman headline, repeated down the page: the default "designed" move.
  const italicHeads = (own(html).match(/<h[12]\b[^>]*>(?:(?!<\/h[12]>)[\s\S]){0,400}?<(em|i)\b/gi) ?? []).length;
  if (italicHeads >= 2 && !graphic) add('type', 'italic-accent', `${italicHeads} headings with one italic word dropped in`, 'Set each heading in one style; get emphasis from size, weight or placement.');
  if (tracked >= 4 && !graphic) add('type', 'tracked-caps', `${tracked} uppercase labels with wide tracking`, 'Sentence case at normal or slightly open tracking for labels.');
  const weights = new Set((css.match(/font-weight\s*:\s*(\d00)/gi) ?? []).map((w) => w.replace(/\D/g, '')));
  if (weights.size >= 5) add('type', 'weight-soup', `${weights.size} different font weights`, 'Use two or three weights from the type scale.');

  // Layout: three identical cards in a row is the template look.
  const cardRows = html.match(/(<(div|article|li)\b[^>]*class="([^"]*card[^"]*)"[^>]*>)(?:(?!<\/section>)[\s\S]){0,1600}?\1(?:(?!<\/section>)[\s\S]){0,1600}?\1/gi) ?? [];
  if (cardRows.length >= 2 && !graphic) add('layout', 'card-grid', 'rows of identical cards', 'Vary the widths: one lead item, then compact supporting ones.');

  // Details: pills on everything.
  const pills = (css.match(/border-radius\s*:\s*(9{3,}px|999em|50vh|100px|200px)/gi) ?? []).length;
  if (pills >= 6) add('details', 'pill-everything', `${pills} full pills`, 'Size the radius to the element; not everything is a pill.');

  // Visuals: glass everywhere.
  const glass = (css.match(/backdrop-filter/gi) ?? []).length;
  if (glass >= 4) add('visuals', 'glass', `${glass} glass panels`, 'Plain raised surfaces with a hairline; keep glass for one moment at most.');

  // Motion: layout properties animated (janky on every device), and loops everywhere.
  const layoutMoves = (css.match(/transition(?:-property)?\s*:[^;{}]*\b(?:width|height|top|left|right|bottom|margin(?:-\w+)?|padding(?:-\w+)?)\b[^;{}]*/gi) ?? []).filter((d) => !/max-height|grid-template/i.test(d)).length
    + (css.match(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\b(?:width|height|top|left)\s*:[^{}]*\})+/gi) ?? []).length;
  if (layoutMoves >= 2) add('motion', 'layout-animation', `${layoutMoves} animations of width, height or position`, 'Animate transform and opacity instead; layout properties stutter.');
  // Motion: loops everywhere.
  const loops = (css.match(/animation[^;{}]*infinite/gi) ?? []).length;
  if (loops >= 4 && kind !== 'motion') add('motion', 'motion-everywhere', `${loops} looping animations`, 'One signature motion moment; everything else still.');

  return out.sort((a, b) => REDLINE_PASSES.indexOf(a.pass) - REDLINE_PASSES.indexOf(b.pass));
}

/** The next redline pass to fix: every tell of the earliest pass that has any, as one instruction. */
export function nextRedlinePass(tells: Tell[]): { pass: RedlinePass; instruction: string } | null {
  if (!tells.length) return null;
  const pass = tells[0].pass;
  const these = tells.filter((t) => t.pass === pass);
  const n = REDLINE_PASSES.indexOf(pass) + 1;
  return { pass, instruction: `Redline pass ${n} of 9 (${pass}): ${these.map((t) => `${t.sign}. ${t.fix}`).join(' ')} Change only what this pass needs; keep everything else exactly as it is.` };
}

/** The tells as a compact list for prompts and the critic. */
export const TELL_NAMES = 'purple-to-blue gradients, gradient text, coloured glows, blurred colour blobs, emoji as icons, the AI sparkle, exclamation marks, hype words, greeting headlines, uppercase labels with wide tracking, too many font weights, rows of identical cards, pills on everything, glass everywhere, looping motion everywhere, spacing off the scale, one italic word dropped into headlines, vague "trusted by" proof, animating width, height or position';
