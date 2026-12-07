/**
 * DI's design reference library: 155 DESIGN.md files (MIT, from VoltAgent/awesome-design-md, Donald-Edinam/weft and rohitg00/awesome-claude-design,
 * see data/design-refs/NOTICE.md) condensed into cards by scripts/refs/build_refs.py.
 *
 * An agent designs *from* a reference: it borrows the system (type scale, spacing rhythm, density, component
 * treatment, how the accent is used) and never the brand (its name, logo, product names or copy).
 */
import data from './refs.json';
import type { StudioConcept, StudioPlan } from './engine/engine.mjs';

export interface RefCard {
  id: string;
  name: string;
  source: string;
  category: string;
  blurb: string;
  mode: 'light' | 'dark';
  colors: { canvas: string; surface: string; text: string; muted: string; border: string | null; accent: string; onAccent: string | null };
  fonts: { display: string; body: string; mono: string; displayKind: string; original: string };
  radius: Record<string, string>;
  guide: string;
}

const lib = data as unknown as { cards: RefCard[]; directions: Record<string, string[]> };
export const REFS: RefCard[] = lib.cards;
const byId = new Map(REFS.map((c) => [c.id, c]));
export const refById = (id: string) => byId.get(id);

/** Plain names a brief may use for a reference ("like Linear", "Stripe-style", "the Vercel look"). */
const aliases = (c: RefCard) => {
  const base = c.id.replace(/^[\w-]+\//, '').replace(/-x-/g, ' x ').replace(/\.(app|ai|com)$/, '');
  return [...new Set([c.name.replace(/\s*\(.*\)$/, ''), base.replace(/[-.]/g, ' ')].map((s) => s.toLowerCase().trim()).filter((s) => s.length > 2))];
};
const ALIASES = REFS.filter((c) => c.source !== 'weft').map((c) => ({ c, names: aliases(c) }));

/** A reference the brief asks for by name, when it does ("like Linear", "inspired by Stripe", "Nike vibe"). */
export function namedReference(brief: string): RefCard | undefined {
  const b = ` ${brief.toLowerCase()} `;
  if (!/\b(like|inspired|style|styled|vibe|look|feel|similar|as|à la|ala|reference)\b/.test(b)) return undefined;
  // The longest name wins, so "Stripe x A24" picks the remix, not plain Stripe.
  let best: { c: RefCard; len: number } | undefined;
  for (const { c, names } of ALIASES) for (const n of names) {
    if (best && n.length <= best.len) continue;
    const at = b.search(new RegExp(`[^a-z0-9]${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^a-z0-9]`));
    if (at < 0) continue;
    // The name must sit near a "like/style/inspired" word, so "Stripe payments" in a brief is not a style request.
    const near = b.slice(Math.max(0, at - 40), at + n.length + 40);
    if (/\b(like|inspired|style|styled|vibe|look|feel|similar|à la|ala|reference)\b/.test(near)) best = { c, len: n.length };
  }
  return best?.c;
}

// How each library category fits the brief's industry words (DI's engine names the industry).
const FIT: Array<[RegExp, RegExp]> = [
  [/\b(ai|ml|llm|agent|model|data|analytics)\b/i, /AI|Developer|Backend|Productivity/],
  [/\b(dev|developer|api|code|cloud|infra|devtools|database|cyber)\b/i, /Developer|Backend|AI/],
  [/\b(fintech|bank|finance|payment|crypto|invest|insurance|accounting|bookkeeping)\b/i, /Fintech|Enterprise|Principles/],
  [/\b(shop|store|retail|fashion|beauty|jewel|luxury|e-?commerce|apparel)\b/i, /E-commerce|Media|Principles/],
  [/\b(car|auto|automotive|motor|ev|vehicle)\b/i, /Automotive/],
  [/\b(media|news|magazine|publishing|music|film|game|gaming|stream|jazz|band|album|book|novel)\b/i, /Media/],
  [/\b(event|events|party|night|festival|concert|gig|club|dj|wedding|exhibition|market|fair)\b/i, /Media|E-commerce/],
  [/\b(food|restaurant|cafe|café|coffee|bakery|bar|menu|kitchen|ramen|pizza|wine|brewery)\b/i, /E-commerce|Media/],
  [/\b(craft|pottery|ceramics|maker|handmade|florist|interior|home)\b/i, /E-commerce|Media|Principles/],
  [/\b(agency|studio|design|creative|portfolio|architecture)\b/i, /Design|Media|Principles/],
  [/\b(health|wellness|clinic|medical|fitness|care)\b/i, /Principles|Media|Productivity/],
  [/\b(saas|software|app|platform|productivity|startup|b2b)\b/i, /Productivity|Developer|AI/],
];

// Formats change what a good reference is. A poster, post or logo sheet is brand work: it learns from brands that
// live in print and campaigns, not from a product's UI chrome. App screens and dashboards are the opposite.
const GRAPHIC = new Set(['poster', 'social', 'carousel', 'story', 'thumbnail', 'linkpreview', 'cover', 'adset', 'brand', 'logo', 'motion', 'email', 'infographic', 'appstore', 'flyer', 'card']);
const PRODUCT = new Set(['app', 'dashboard', 'system']);
const BRAND_LED = /Media|E-commerce|Automotive|Retro/;
const isProductUi = (c: RefCard) => /Productivity|Developer|Backend|AI & LLM|Design & Creative/.test(c.category) || /dashboard|admin|console/i.test(c.id);
/** How well a reference's kind of design suits the format: brand-led for graphics, product UI for screens. */
const formatFit = (c: RefCard, kindId?: string) => {
  if (kindId && GRAPHIC.has(kindId)) return BRAND_LED.test(c.category) ? 3 : isProductUi(c) ? -3 : 0;
  if (kindId && PRODUCT.has(kindId)) return isProductUi(c) ? 2 : 0;
  return 0;
};

/**
 * The reference for one direction: the brief's named reference wins; otherwise one of the references curated for
 * this direction, preferring those whose kind of design suits the format and whose category fits the industry,
 * rotated by `seed` so variants differ. When a graphic format's direction has no brand-led reference, the whole
 * library's brand-led references in the right mode are used instead, so a poster never learns from a SaaS dashboard.
 */
export function pickReference(brief: string, plan: StudioPlan, concept: StudioConcept, seed = 0, kindId?: string): { card: RefCard; named: boolean } | null {
  const named = namedReference(brief);
  if (named) return { card: named, named: true };
  let pool = (lib.directions[concept.archetypeId] ?? []).map((id) => byId.get(id)).filter((c): c is RefCard => !!c);
  if (kindId && GRAPHIC.has(kindId) && !pool.some((c) => formatFit(c, kindId) > 0)) {
    const wide = REFS.filter((c) => formatFit(c, kindId) > 0 && c.mode === concept.mode);
    if (wide.length) pool = wide;
  }
  if (!pool.length) return null;
  const hay = `${plan.industry} ${brief}`;
  const fits = FIT.filter(([w]) => w.test(hay)).map(([, cat]) => cat);
  const score = (c: RefCard) => formatFit(c, kindId) + (fits.some((cat) => cat.test(c.category)) ? 2 : 0) + (c.mode === concept.mode ? 1 : 0);
  const ranked = [...pool].sort((a, b) => score(b) - score(a));
  const top = ranked.filter((c) => score(c) === score(ranked[0]));
  const shortlist = top.length >= 2 ? top : ranked.slice(0, 3).filter((c) => score(c) >= score(ranked[0]) - 1);
  return { card: shortlist[Math.abs(seed) % shortlist.length], named: false };
}

/** The reference as a prompt block. A named reference may lend its look; a picked one lends only its craft. */
export function referenceBlock(card: RefCard, named: boolean): string {
  const rule = named
    ? `The user asked for this reference's look: follow its colours, type and component treatment closely, but it is THEIR brand: never use ${card.name}'s name, logo, product names or copy.`
    : `Use it for craft, not identity: borrow its type scale ratios, spacing rhythm, density, component treatment, how sparingly it spends its accent and how it handles imagery. Colours and fonts come from DI's tokens below, not from the reference. Never mention ${card.name} or copy its words.`;
  return `DESIGN REFERENCE (a DESIGN.md DI chose for this direction: ${card.name}, ${card.category}). ${rule}\n${card.guide}`;
}
