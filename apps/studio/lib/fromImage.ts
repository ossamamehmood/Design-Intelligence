/**
 * Image to design: a flat picture (a flyer, a screenshot, a social post) in, an editable design out. A free vision
 * model rebuilds it as HTML with every word as live text, every shape as its own element, and every photo marked
 * with where it sits in the original, so the Studio cuts the real photo out of the upload instead of inventing one.
 * The result opens in the Studio like any design: text edits, select & change, and the Figma, Photoshop,
 * Illustrator and PowerPoint exports all see separate layers.
 */
import { askVision } from './vision';
import { extractHtml, KINDS, type Kind } from './prompt';

/** The fixed formats an image can land in, by shape; very tall images are web pages. */
const SHAPES = ['social', 'story', 'poster', 'cover', 'thumbnail', 'linkpreview', 'app', 'card'] as const;

/** The format whose canvas is closest in shape to an image. */
export function kindForImage(width: number, height: number): Kind {
  const ar = width / height;
  if (ar < 0.45) return KINDS.find((k) => k.id === 'landing')!;
  let best: Kind = KINDS[0];
  let gap = Infinity;
  for (const id of SHAPES) {
    const k = KINDS.find((x) => x.id === id)!;
    const d = Math.abs(Math.log(ar / (k.width / k.height!)));
    if (d < gap) (gap = d), (best = k);
  }
  return best;
}

export function fromImagePrompt(k: Kind, imgW?: number, imgH?: number): string {
  const scale = imgW ? (k.width / imgW) : 1;
  const size = k.height ? `exactly ${k.width}x${k.height} px (html and body that size, overflow hidden; scale the picture's layout to fill it)` : `${k.width} px wide, as a responsive page from 360 px to 1920 px`;
  const measure = imgW && imgH ? `\nThe picture is ${imgW}x${imgH} px${Math.abs(scale - 1) > 0.01 ? `; multiply every position and size you read from it by ${scale.toFixed(3)} to place it on the canvas` : ', the same size as the canvas'}. Every element must sit fully inside the canvas: nothing may run past its right or bottom edge.` : '';
  return `Rebuild this image as ONE editable HTML document at ${size}. It must look like the image, as close as you can get, and every part must be editable.${measure}
Rules:
- Every word in the image is real text in the HTML, spelled exactly as shown (same language, same case, same line breaks). Never paint text into an image or invent text that isn't there.
- Match the type: the closest Google Fonts (load them with one @import url(https://fonts.googleapis.com/css2?...) at the top of <style>), the sizes, weights, letter-spacing and colours you see.
- Match the colours with exact hex values, and the layout: positions, sizes, alignment, spacing. Use absolute positioning in px where it is the most faithful way to place things.
- Shapes, lines, icons, logos and simple illustrations: build them with HTML and inline SVG, each its own element.
- Photos and complex pictures: <img alt="what it shows" data-di-crop="x,y,w,h" data-di-photo="a description of the photo"> where x,y,w,h are the photo's box in the ORIGINAL image in percent (0 to 100). Size and place the <img> where the photo sits, with object-fit:cover. DI cuts the real photo out of the original.
- Give every block a short data-di-layer name (headline, logo, photo, button, background...).
- Output the HTML document only: start with <!DOCTYPE html>, end with </html>. No markdown, no explanation.`;
}

/** Words of a text, lowercased, letters and digits only (any script). */
const words = (t: string) => (t.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 1 || /\p{N}|[぀-鿿가-힯]/u.test(w));

/** Visible text of an HTML document (no tags, scripts or styles). */
export const textOf = (html: string) =>
  html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

/** Share of the source's words that the rebuild carries as live text (each word counted as often as it appears). */
export function textRecall(sourceText: string, rebuiltHtml: string): number {
  const want = words(sourceText);
  if (!want.length) return 1;
  const have = new Map<string, number>();
  for (const w of words(textOf(rebuiltHtml))) have.set(w, (have.get(w) ?? 0) + 1);
  let hit = 0;
  for (const w of want) {
    const n = have.get(w) ?? 0;
    if (n > 0) hit++, have.set(w, n - 1);
  }
  return hit / want.length;
}

export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Reads a data-di-crop value ("x,y,w,h" in percent) into a box clamped to the image. Null when unusable. */
export function readCrop(v: string | null | undefined): Crop | null {
  const n = (v ?? '').split(/[\s,]+/).map(Number);
  if (n.length !== 4 || n.some((x) => !Number.isFinite(x))) return null;
  let [x, y, w, h] = n;
  // Some models answer in 0-1 fractions instead of percent.
  if (Math.max(x, y, w, h) <= 1) [x, y, w, h] = [x * 100, y * 100, w * 100, h * 100];
  x = Math.max(0, Math.min(100, x));
  y = Math.max(0, Math.min(100, y));
  w = Math.min(100 - x, w);
  h = Math.min(100 - y, h);
  return w >= 2 && h >= 2 ? { x, y, w, h } : null;
}

/** A usable rebuild: a whole document with some real text in it. */
export function acceptRebuild(text: string): string | null {
  const html = extractHtml(text);
  if (!html || !/<html[\s>]/i.test(html) || !/<\/html>/i.test(html)) return null;
  if (textOf(html).length < 3 && !/<svg|<img/i.test(html)) return null;
  return html;
}

/** Rebuilds an image as an editable design with the free vision models. */
export async function rebuildImage(image: string, width: number, height: number, signal?: AbortSignal) {
  const kind = kindForImage(width, height);
  const started = Date.now();
  const got = await askVision(fromImagePrompt(kind, width, height), image, {
    maxTokens: 12_000,
    temperature: 0.2,
    signal,
    accept: (text, model) => {
      const html = acceptRebuild(text);
      return html ? { html, model } : null;
    },
  });
  if (!got) return null;
  return { ...got, kind: kind.id, width: kind.width, height: kind.height ?? null, seconds: Math.round((Date.now() - started) / 1000), photos: (got.html.match(/data-di-crop=/g) ?? []).length };
}
