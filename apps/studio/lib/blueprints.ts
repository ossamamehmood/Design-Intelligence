/**
 * DI's layout library: compositions that are known to look high end, written as a designer's wireframe (grid, zones,
 * proportions, type levels) instead of a one-line mood. The art director gives each direction one blueprint, so the
 * model fills a proven structure with the brand's content and style rather than inventing the layout from nothing.
 * Free models are good at styling and copy and weak at composition; this moves the composition out of their hands.
 *
 * Every blueprint keeps the same three type levels (a focal display size, one supporting display size, body) and an
 * 8 px spacing rhythm, which DI also enforces after the fact (lib/typeScale.ts).
 */

export type Shape = 'portrait' | 'square' | 'landscape' | 'wide' | 'page';
export interface Blueprint {
  id: string;
  name: string;
  /** Shapes it is drawn for. */
  shapes: Shape[];
  /** Only for these colour modes (a dark-first composition, say); any mode when absent. */
  modes?: Array<'light' | 'dark'>;
  spec: string;
}

/** The rules every blueprint shares: what makes a layout read as organised. */
export const GRID_RULES = {
  fixed: 'Grid: 12 columns, outer margins 7% of the canvas width, gutters 24px, every edge aligned to a column. Three type levels only: the focal display size, one supporting display size about half of it, and body; labels are body size or smaller in caps. Space in multiples of 8px. Nothing centred unless the blueprint says so.',
  page: 'Grid: 12 columns inside a 1240px container (padding clamp(20px,5vw,64px)), every block starting and ending on a column. Section padding clamp(80px,10vw,160px) top and bottom. Type: body 17-18px at 1.6, h3 about 1.3x body, h2 clamp(2.2rem,4.5vw,3.6rem), h1 clamp(3rem,7.5vw,6.5rem); no other display sizes. Space in multiples of 8px. Text left-aligned; reading width 60-72ch.',
};

export const BLUEPRINTS: Blueprint[] = [
  // ---- Fixed canvases (social, story, poster, cover, flyer, thumbnail, link preview) ----
  {
    id: 'type-as-image',
    name: 'Type as image',
    shapes: ['portrait', 'square', 'landscape'],
    spec: 'The headline is the picture. Set 2-4 words in the display face across columns 1-12, at the size where the longest word spans 85-95% of the content width, line-height 0.88, tracking -0.03em, filling the top 55-65% of the canvas. One word may switch to the accent colour. Below it a 1px rule across the full width, then a footer band split 7/5: left the one support line (max 34ch), right the brand mark and the call to action aligned to the right edge. No photo; a quiet texture or tone shift on the canvas is enough.',
  },
  {
    id: 'split-field',
    name: 'Split field',
    shapes: ['portrait', 'square', 'landscape', 'wide'],
    spec: 'Split the canvas into two fields: on landscape and square a vertical split at 50% (or 58/42), on portrait a horizontal split at 56% from the top. One field is a full-bleed photo (object-fit:cover) or a solid accent field carrying a single drawn mark; it touches three canvas edges with no padding. The other field holds the words with 7% padding: brand mark at its top, then eyebrow (caps, body size), headline (focal size, 2-4 words per line), one support line, and the call to action, all on one left edge, pushed to the bottom of the field with the brand mark at the top.',
  },
  {
    id: 'photo-scrim',
    name: 'Full-bleed photo with scrim',
    shapes: ['portrait', 'square', 'landscape', 'wide'],
    spec: 'A photo covers the whole canvas. A linear-gradient scrim from the text corner (var(--color-text) at 72% opacity fading to transparent) covers the 50% of the canvas the words sit in. The text block is anchored bottom-left inside the scrim with 7% margins: headline at the focal size (at least twice anything else), one support line, the call to action. The brand mark sits small in the top-left corner. Text colours are light and sit only on the scrim, never on the raw photo.',
  },
  {
    id: 'big-number',
    name: 'One big word or number',
    shapes: ['portrait', 'square', 'landscape'],
    spec: 'One short word or number from the brief (at most 5 characters) owns the canvas, set huge (45-60% of the canvas height) on columns 1-12 so it fits inside the margins. In the opposite corner sits a compact block: eyebrow, a one-line headline at the supporting size, the call to action. A 1px rule or a small drawn arrow links the two. Everything else is empty canvas on purpose.',
  },
  {
    id: 'spec-sheet',
    name: 'Spec sheet',
    shapes: ['portrait', 'square', 'landscape'],
    spec: 'Structure it like a ticket, label or spec sheet. A top band across the full width holds the brand mark left and a short tag right. Below, the headline spans columns 1-12 at the focal size. The lower 40% is a grid of 4-6 cells with 1px borders (var(--color-border-strong)), each a small caps label over a value, using only facts the brief gives; one cell is filled with the accent and holds the call to action. Monospace or tabular figures for the values.',
  },
  {
    id: 'framed-card',
    name: 'Framed card on a field',
    shapes: ['portrait', 'square'],
    spec: 'The canvas is a toned field (var(--color-surface-sunken) or the accent at low strength, with a subtle CSS grain or line pattern). A card about 78% of the canvas width sits slightly above centre with the large radius token and a soft long shadow: a photo fills its top 55%, the headline and support line sit in its lower part with 6% padding. Outside the card, the brand mark sits top-left in the margin and the call to action bottom-right, so the composition feels placed rather than centred.',
  },
  {
    id: 'editorial-cover',
    name: 'Editorial cover',
    shapes: ['portrait', 'square'],
    spec: 'Treat it as a magazine cover. A masthead across the top: the brand name in the display face spanning columns 1-12 at the supporting size, with a hairline rule and a one-line meta row (topic, place) under it. A photo fills the middle 50% edge to edge. The headline sits on a solid canvas band directly below the photo at the focal size, 2-3 lines, with the call to action as an underlined text link at its end.',
  },
  {
    id: 'stacked-bands',
    name: 'Stacked bands',
    shapes: ['portrait', 'landscape', 'wide'],
    spec: 'Three horizontal bands in golden proportion (62%, 24%, 14% of the height; on landscape split columns instead). The big band carries the headline at the focal size on the canvas colour; the middle band is the accent colour or a photo strip holding a single short line; the small band at the bottom holds the brand mark, one fact from the brief and the call to action, spaced across the width. Bands meet edge to edge with no gaps.',
  },
  {
    id: 'thumb-punch',
    name: 'Bold thumbnail',
    shapes: ['landscape', 'wide'],
    spec: 'Readable at 160px wide. Left 55%: a 2-4 word title in the heaviest display weight at the focal size, very high contrast, maybe one word in the accent on a solid highlight block. Right 45%: one clear subject (a photo cut against the canvas or a big drawn object) that overlaps the title column by a few percent. No more than 6 words in total, no small print except the brand mark.',
  },
  {
    id: 'aurora-dark',
    name: 'Dark aurora',
    shapes: ['portrait', 'square', 'landscape', 'wide'],
    modes: ['dark'],
    spec: 'A dark canvas lit from one corner: two or three soft radial-gradients of the accent and secondary colours at 18-30% opacity, blurred, plus a faint 1px grid or dot pattern at 6% opacity that fades out toward the text. The headline sits on columns 1-9 at the focal size with tight tracking; an eyebrow in a small monospace caps line above it; a glass chip (translucent surface, 1px light border, backdrop blur) holds one fact or the call to action. One thin accent line or glowing ring is the signature detail.',
  },

  // ---- Pages (landing) ----
  {
    id: 'page-editorial',
    name: 'Editorial',
    shapes: ['page'],
    spec: 'Hero: headline on columns 1-8 at the h1 size, support paragraph on columns 1-6, primary and secondary buttons side by side; a tall photo on columns 9-12 offset 64px down so it breaks the hero baseline. Then: a numbered list of 3-4 features where each row puts a huge index number (01, 02...) in columns 1-2, the title in 3-6 and the text in 7-12, rows divided by hairlines; a full-bleed photo band with one pull quote set in the display face; a simple comparison or pricing table with hairline rows; a FAQ with the h2 sticky on columns 1-4 and the accordion on 6-12; a footer whose last element is the brand name set very large across the full width.',
  },
  {
    id: 'page-bento',
    name: 'Bento',
    shapes: ['page'],
    spec: 'Hero: headline and support on columns 1-6 with the buttons; on columns 7-12 a drawn product card (real UI fragment in HTML and CSS, not a screenshot) slightly rotated or overlapping a soft accent shape. Features as a bento grid on 4 columns: one 2x2 tile, two 2x1 tiles and two or three 1x1 tiles, each with a real mini visual (a chart, a list, a toggle, a calendar strip drawn in HTML/SVG) above a short title and one line, tiles in var(--color-surface) with the medium radius and 1px border. Then a stats or proof strip of 3-4 facts from the brief in large numerals, a testimonial or use-case row only if the brief gives one, the pricing as 2-3 cards with the recommended one in the accent, a FAQ accordion, and a full-width call to action band in the accent.',
  },
  {
    id: 'page-tour',
    name: 'Product tour',
    shapes: ['page'],
    spec: 'Hero: centred headline at the h1 size with the support line and buttons under it, then a wide product visual (drawn UI in HTML/CSS, framed like a browser or device) spanning columns 2-11. Then a tour of 3 steps as alternating rows: visual on columns 1-7 and text on 8-12, then swapped, each step with a small numbered label and an h3, rows spaced 120px apart. Then features as a two-column list with small drawn icons, pricing, FAQ and a closing call to action that repeats the hero promise in fewer words.',
  },
  {
    id: 'page-manifesto',
    name: 'Manifesto',
    shapes: ['page'],
    spec: 'Few images, big statements. Hero: a statement headline across columns 1-11 at the h1 size, one support line, one button. Then 3-4 statement sections, one idea each, alternating the canvas and the inverse colour (dark text on light, then light on dark): a short h2 sentence on columns 1-9 and a supporting paragraph on columns 6-12 underneath, offset to the right. Then a tight features list, the pricing, a FAQ, and a closing statement in the display face. Photos only as one full-bleed band in the middle.',
  },
  {
    id: 'page-dark-tech',
    name: 'Dark tech',
    shapes: ['page'],
    modes: ['dark'],
    spec: 'Dark canvas. Hero: monospace eyebrow, headline on columns 1-8 at the h1 size with tight tracking, buttons, and behind it a soft radial glow of the accent (20% opacity) and a faint 1px grid that fades out at the edges. On columns 7-12, or below on narrow screens, a drawn product UI panel with a 1px light border, inner glow and a subtle perspective tilt. Features as cards with 1px var(--color-border-subtle) borders that gain an accent border glow on hover; one wide card shows a real drawn chart or code block. Then proof in large numerals, pricing with the recommended plan outlined in the accent, a FAQ and a closing band with the glow repeated.',
  },
];

const hash = (x: string) => [...x].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);

/** The canvas shape a kind is drawn on. */
export function shapeOf(k: { id: string; width: number; height?: number; responsive: boolean }): Shape | null {
  if (k.id === 'landing') return 'page';
  if (!k.height || !GRAPHIC_KINDS.has(k.id)) return null;
  const r = k.width / k.height;
  return r >= 2.2 ? 'wide' : r >= 1.25 ? 'landscape' : r >= 0.9 ? 'square' : 'portrait';
}

/** Kinds made of one composed canvas, where the blueprint decides most of the result. */
export const GRAPHIC_KINDS = new Set(['social', 'story', 'poster', 'cover', 'flyer', 'thumbnail', 'linkpreview', 'carousel', 'adset']);

/**
 * The blueprint for one direction: picked by the brand and the direction so three directions get three different
 * structures, and the same brief keeps its structure on a re-run. Dark-only compositions join for dark directions.
 */
export function pickBlueprint(shape: Shape, brand: string, conceptId: string, mode?: string): Blueprint {
  const list = BLUEPRINTS.filter((b) => b.shapes.includes(shape) && (!b.modes || b.modes.includes(mode === 'dark' ? 'dark' : 'light')));
  const i = Math.max(0, 'ABC'.indexOf(conceptId));
  return list[(hash(brand.toLowerCase()) + i) % list.length];
}
