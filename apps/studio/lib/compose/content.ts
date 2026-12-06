/**
 * DI Composer, part 1: the content contract. Instead of asking a free model to hand-write 30-40k characters of
 * HTML (slow, fragile, generic), DI asks for a small JSON brief: copy, structure, data and image prompts. DI's
 * own section library (lib/compose/*.ts) turns it into the finished design. The JSON is 5-10x smaller, so any
 * free model writes it in seconds, it can be validated and repaired, and when no model answers at all DI still
 * has a complete design from the plan alone.
 */
import type { StudioConcept, StudioPlan } from '../engine/engine.mjs';
import { inventedFacts } from '../prompt';

export const COMPOSABLE = new Set(['landing', 'social', 'story', 'poster', 'cover', 'thumbnail', 'linkpreview', 'carousel', 'deck']);

export type Visual = 'photo' | 'ui' | 'type';

export interface Stat { value: string; label: string }
export interface Item { title: string; body: string; icon?: string }

export interface LandingContent {
  brand: string;
  visual: Visual;
  /** The living background the art direction chose (see world.ts); unset means the direction's default. */
  world?: string;
  /** Art direction for this brief: hero composition and feature layout; unset keeps the direction's own. */
  art?: { hero?: string; features?: string };
  nav: string[];
  navCta: string;
  hero: { eyebrow: string; headline: string; highlight?: string; sub: string; cta: string; cta2?: string; stats: Stat[]; imagePrompt: string };
  ui?: { title: string; metric: { label: string; value: string; delta: string }; series: number[]; rows: Array<{ name: string; value: string; status: string }> };
  proof: { label: string; names: string[] };
  statement?: string; // one big sentence of belief, set large between the logos and the features
  features: { eyebrow: string; title: string; intro: string; items: Item[] };
  showcase: { eyebrow: string; title: string; body: string; bullets: string[]; imagePrompt: string };
  gallery?: { eyebrow: string; title: string; items: Array<{ caption: string; imagePrompt: string }> };
  steps: { eyebrow: string; title: string; items: Item[] };
  stats: { title: string; items: Stat[] };
  testimonials: { title: string; items: Array<{ quote: string; name: string; role: string }> };
  pricing?: { eyebrow: string; title: string; intro: string; plans: Array<{ name: string; price: string; period: string; desc: string; features: string[]; cta: string; featured?: boolean }> };
  faq: { title: string; items: Array<{ q: string; a: string }> };
  cta: { title: string; body: string; cta: string; note?: string };
  footer: { tagline: string; columns: Array<{ title: string; links: string[] }>; legal: string };
}

export interface GraphicContent {
  brand: string;
  handle: string;
  visual: Visual;
  eyebrow: string;
  headline: string;
  highlight?: string;
  sub: string;
  cta: string;
  imagePrompt: string;
  details: string[]; // poster: date, place, url; social: 0-3 short facts
}

export interface Slide { kicker: string; title: string; body: string; bullets?: string[]; stat?: Stat; data?: number[]; labels?: string[] }
export interface SlidesContent { brand: string; handle: string; visual: Visual; imagePrompt: string; slides: Slide[] }

export type Content = LandingContent | GraphicContent | SlidesContent;

// ------------------------------------------------------------------------------------------------ the prompt

const ICONS = 'spark, leaf, cup, bolt, shield, chart, clock, globe, heart, star, users, lock, layers, compass, truck, check, gift, map, sun, camera, code, cloud, wallet, home, book, music';

const VOICE = `Write like the brand's best copywriter: concrete, specific, true to the brief. Build it on a message ladder: the first screen makes one concrete promise, every later section adds proof (a number, a mechanism, a named result), and every button names what the reader gets, in this business's own words (a café books a table, a shop gets the bag, software starts a trial; never "Submit" or "Learn more"). Headlines use a proven shape: outcome plus time, a surprising number, calling out the reader, before and after, or the objection answered. Use real details from the brief (names, places, numbers, products) exactly as given. People publish what DI makes, so state only facts the brief gives: never make up an offer or promotion (a discount, % off, a sale, a free trial, session or delivery, a gift, a promo code, an early-bird or limited-time deal), a price, a date, year or time, opening hours, a street address, phone number or email, a statistic or customer count, a rating, a testimonial, or a client or press name. Where the brief gives none, use true things from it instead (what the business does, how it works, the city, the product, what is new) and leave those fields empty. Short headlines that state a benefit or a sharp idea, never adjectives strung together. Never use: unlock, empower, seamless, revolutionize, next-gen, elevate, supercharge, cutting-edge, world-class, game-changer, lorem ipsum, [placeholders], emoji. Never name real companies as customers or partners. Prices and figures the brief gives use the currency of the place in the brief (Rs in Pakistan, € in Europe, and so on). Image prompts describe objects, places, materials, food, products, architecture or hands at work, never close-up faces or posed groups of people (generated faces look fake).`;

const SCHEMAS: Record<string, string> = {
  landing: `{
 "visual": "photo" | "ui" | "type",   // photo for physical products, places, food, fashion, people; ui for software, finance, data; type when neither fits
 "art": {"world": "aurora" | "mesh" | "flow" | "grain" | "waves" | "dots" | "topo" | "none", "hero": "centered" | "split" | "editorial" | "bold-type", "features": "bento" | "grid" | "list" | "split"},   // you are also the art director. world is the living background: aurora or mesh for software, AI and finance; flow for bold, creative or sport brands; grain for warm, crafted, food or luxury; waves for calm, wellness and nature; dots for retro or playful; topo for places, travel and outdoors; none for strict, institutional or very minimal brands. hero: centered for one big idea, split when a photo sells it, editorial for story-led brands, bold-type for loud ones. features: bento when one feature leads, grid for equal ones, list for many short ones, split for detailed ones. Pick what fits this brand and the direction, not the first option
 "nav": [4 short labels], "navCta": "2-3 words",
 "hero": {"eyebrow": "2-5 words", "headline": "6-10 words", "highlight": "1-3 words copied exactly from the headline to accent", "sub": "one or two sentences, max 28 words", "cta": "2-4 words", "cta2": "2-4 words", "stats": [0-3 x {"value": "a figure the brief gives", "label": "2-4 words"}], "imagePrompt": "a specific photo description for the hero, subject + setting + light + mood, no text in image"},
 "ui": {"title": "screen title", "metric": {"label","value","delta": "+12.4%"}, "series": [12 numbers trending], "rows": [4 x {"name","value","status": "one word"}]},   // only when visual is ui
 "proof": {"label": "e.g. Trusted by, As featured in", "names": [only clients, press or partners the brief names; [] when it names none]},
 "statement": "one bold sentence, 12-24 words, what this business believes or promises, in its own voice, concrete not abstract",
 "features": {"eyebrow","title": "5-9 words","intro": "one sentence","items": [3-6 x {"title": "2-5 words","body": "one or two sentences, max 24 words","icon": one of ${ICONS}}]},
 "showcase": {"eyebrow","title","body": "2-3 sentences","bullets": [3 short lines],"imagePrompt": "a second, different photo description"},
 "gallery": {"eyebrow","title": "4-8 words","items": [4 x {"caption": "2-5 words","imagePrompt": "a distinct photo: a detail, a place, a product or a moment, each different from the hero"}]},   // only when visual is photo
 "steps": {"eyebrow","title","items": [3 x {"title","body"}]},
 "stats": {"title": "one line","items": [0 or 3-4 x {"value": "a figure the brief gives","label"}]},
 "testimonials": {"title","items": [only quotes the brief gives, word for word; [] when it gives none]},
 "pricing": {"eyebrow","title","intro","plans": [3 x {"name","price": "e.g. $24 or Rs 2,400","period": "/month","desc","features": [4 short lines],"cta","featured": true for one}]},   // omit pricing unless the brief gives the prices
 "faq": {"title","items": [5 x {"q","a": "1-2 sentences"}]},
 "cta": {"title": "5-9 words","body": "one sentence","cta","note": "small reassurance line"},
 "footer": {"tagline","columns": [3 x {"title","links": [3-4 labels]}],"legal": "© 2026 Brand. One short line."}
}`,
  graphic: `{
 "visual": "photo" | "type",   // photo when an image sells it; type for announcements, quotes, numbers
 "handle": "@brandhandle",
 "eyebrow": "2-4 words",
 "headline": "the hook, 3-7 words, readable at thumbnail size",
 "highlight": "1-2 words copied exactly from the headline to accent",
 "sub": "one supporting line, max 16 words",
 "cta": "2-4 words",
 "imagePrompt": "a specific photo description, subject + setting + light, no text in image",
 "details": [0-3 short facts taken from the brief: a date, place, price or website it gives, or a true detail like the city or the product. Never a figure the brief does not give]
}`,
  poster: `{
 "visual": "photo" | "type",
 "handle": "@brandhandle or website",
 "eyebrow": "2-4 words",
 "headline": "the title, 2-6 words",
 "highlight": "1-2 words copied exactly from the headline",
 "sub": "one line, max 14 words",
 "cta": "2-4 words",
 "imagePrompt": "a specific, striking photo description, no text in image",
 "details": [1-3 short info lines taken from the brief: date and time, place, website or price as given. If the brief gives none, use the city, the venue type or the website, never an invented date or price]
}`,
  carousel: `{
 "visual": "photo" | "type",
 "handle": "@brandhandle",
 "imagePrompt": "a photo description for the cover slide, no text in image",
 "slides": [5 x {"kicker": "1-3 words","title": "slide 1 is the hook (max 8 words); slides 2-4 one idea each (max 9 words); slide 5 the call to action","body": "max 26 words"}]
}`,
  deck: `{
 "visual": "photo" | "ui" | "type",
 "handle": "website",
 "imagePrompt": "a photo description for the title slide, no text in image",
 "slides": [8 x {"kicker": "1-3 words","title": "a full-sentence takeaway, max 12 words","body": "max 30 words","bullets": [0-3 short lines],"stat": {"value","label"},"data": [6 numbers, only on the traction slide],"labels": [6 short period labels, traction slide only]}]   // in order: title, problem, insight, solution, product, traction, business model, the ask. Give a hard "stat" on the problem, traction, business model and ask slides, and 3 "bullets" on the solution, product and business model slides
}`,
};

export function schemaFor(kind: string) {
  return kind === 'landing' ? SCHEMAS.landing : kind === 'poster' ? SCHEMAS.poster : kind === 'carousel' ? SCHEMAS.carousel : kind === 'deck' ? SCHEMAS.deck : SCHEMAS.graphic;
}

export function contentSystemPrompt(kind: string, plan: StudioPlan, concept: StudioConcept): string {
  return `You are DI's copywriter and content strategist. DI's design system will lay out and style everything; your job is the words, structure, data and image direction for one ${kind === 'landing' ? 'landing page' : kind === 'deck' ? 'pitch deck' : kind === 'carousel' ? 'social carousel' : kind === 'poster' ? 'poster' : kind === 'story' ? 'vertical story' : kind === 'thumbnail' ? 'video thumbnail (seen at 168x94 px in a feed: the headline is the hook, 2 to 5 words)' : kind === 'linkpreview' ? 'link preview card (the image shown when a link is shared)' : kind === 'cover' ? 'podcast or album cover (the headline is the show or album name)' : 'social post'}.

Brand: ${plan.brandName}. Industry: ${plan.industry}. Audience: ${plan.audience}. Tone: ${plan.tone.join(', ')}.
Creative direction: "${concept.title}" (${concept.archetype}): ${concept.summary} Imagery: ${concept.imagery}.

${VOICE}
If the brief is in a language other than English, write the copy in that language.

Reply with ONE JSON object and nothing else (no markdown fences, no comments), matching this shape:
${schemaFor(kind)}`;
}

export function contentUserPrompt(brief: string, extras: { notes?: string } = {}): string {
  return [`BRIEF (the user's words win; keep every name, fact, colour and line they gave):\n${brief.trim()}`, extras.notes ?? ''].filter(Boolean).join('\n\n');
}

// ------------------------------------------------------------------------------------------------ parsing

/** Pulls a JSON object out of a model reply and repairs the usual damage: fences, comments, trailing commas,
 *  smart quotes and a reply cut off mid-object (closed back up so everything before the cut is kept). */
export function parseJsonLoose(text: string): Record<string, unknown> | null {
  let t = text.replace(/```(?:json)?/gi, '').trim();
  const start = t.indexOf('{');
  if (start < 0) return null;
  t = t.slice(start);
  const tryParse = (s: string) => {
    try {
      const v = JSON.parse(s);
      return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };
  const end = t.lastIndexOf('}');
  const direct = end > 0 ? tryParse(t.slice(0, end + 1)) : null;
  if (direct) return direct;
  const cleaned = clean(t);
  return tryParse(cleaned) ?? tryParse(closeUp(cleaned));
}

function clean(s: string): string {
  let out = '';
  let inStr = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (c === '\\') {
        out += c + (s[i + 1] ?? '');
        i++;
        continue;
      }
      if (c === '"') inStr = false;
      if (c === '\n') {
        out += '\\n';
        continue;
      }
      out += c;
      continue;
    }
    if (c === '"') inStr = true;
    if (c === '/' && s[i + 1] === '/') {
      while (i < s.length && s[i] !== '\n') i++;
      continue;
    }
    out += c;
  }
  return out.replace(/[“”]/g, '"').replace(/,\s*([}\]])/g, '$1');
}

/** Closes a truncated JSON document: drops the dangling partial value and closes open strings, arrays, objects. */
function closeUp(s: string): string {
  const stack: string[] = [];
  let inStr = false;
  let lastSafe = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (c === '\\') i++;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{' || c === '[') stack.push(c === '{' ? '}' : ']');
    else if (c === '}' || c === ']') stack.pop();
    if (!inStr && (c === ',' || c === '{' || c === '[' || c === '}' || c === ']')) lastSafe = c === ',' ? i : i + 1;
  }
  // Recount the stack up to the last safe cut.
  const cut = s.slice(0, lastSafe);
  const st: string[] = [];
  let str = false;
  for (let i = 0; i < cut.length; i++) {
    const c = cut[i];
    if (str) {
      if (c === '\\') i++;
      else if (c === '"') str = false;
      continue;
    }
    if (c === '"') str = true;
    else if (c === '{' || c === '[') st.push(c === '{' ? '}' : ']');
    else if (c === '}' || c === ']') st.pop();
  }
  return cut.replace(/,\s*$/, '').replace(/[:,]\s*$/, '') + st.reverse().join('');
}

// ------------------------------------------------------------------------------------------------ normalising

/** Clip to `max` characters at a word boundary, never mid-word, and without a dangling "and", "of" or comma. */
export function clip(t: string, max: number): string {
  if (t.length <= max) return t;
  const cut = t.slice(0, max + 1);
  const at = cut.lastIndexOf(' ');
  if (at < max * 0.5) return t.slice(0, max).trim();
  return cut.slice(0, at).replace(/[\s,;:\u2013\u2014-]+$/, '').replace(/\s+(?:and|or|of|the|a|an|to|for|with|in|on|at|by|&)$/i, '').trim();
}
const str = (v: unknown, fb: string, max = 400) => (typeof v === 'string' && v.trim() ? clip(v.trim().replace(/\s+/g, ' '), max) : fb);
const arr = <T>(v: unknown, map: (x: unknown, i: number) => T | null, fb: T[], min = 1, max = 8): T[] => {
  const out = Array.isArray(v) ? (v.map(map).filter(Boolean) as T[]).slice(0, max) : [];
  return out.length >= min ? out : fb;
};
const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, any>) : {});
const SLOP = /\b(unlock|empower|seamless(ly)?|revolutioni[sz]e|next-gen|elevate|supercharge|cutting-edge|world-class|game-?changer)\b/gi;
const tidy = (s: string) => s.replace(SLOP, (w) => ({ unlock: 'open', empower: 'help', seamless: 'smooth', seamlessly: 'smoothly', elevate: 'raise', supercharge: 'speed up' } as Record<string, string>)[w.toLowerCase()] ?? '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').replace(/\s{2,}/g, ' ').trim();

function deepTidy<T>(v: T): T {
  if (typeof v === 'string') return tidy(v) as T;
  if (Array.isArray(v)) return v.map(deepTidy) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'imagePrompt' ? x : deepTidy(x)])) as T;
  return v;
}

const stat = (x: unknown): Stat | null => {
  const o = obj(x);
  return o.value && o.label ? { value: str(o.value, '', 16), label: str(o.label, '', 48) } : null;
};
const item = (x: unknown): Item | null => {
  const o = obj(x);
  return o.title ? { title: str(o.title, '', 60), body: str(o.body, '', 220), icon: str(o.icon, '', 20) || undefined } : null;
};
const WORLDS = /^(aurora|mesh|flow|grain|waves|dots|topo|none)$/;
const HEROES = /^(centered|split|editorial|bold-type)$/;
const FEATURES = /^(bento|grid|list|split)$/;
/** The model's art direction, kept only where it names something DI can draw. */
function artOf(r: Record<string, any>): Pick<LandingContent, 'world' | 'art'> {
  const a = obj(r.art);
  const pick = (v: unknown, re: RegExp) => (typeof v === 'string' && re.test(v.trim().toLowerCase()) ? v.trim().toLowerCase() : undefined);
  const world = pick(a.world ?? r.world, WORLDS);
  const art = { hero: pick(a.hero, HEROES), features: pick(a.features, FEATURES) };
  return { ...(world ? { world } : {}), ...(art.hero || art.features ? { art } : {}) };
}
const visualOf = (v: unknown, fb: Visual): Visual => (v === 'photo' || v === 'ui' || v === 'type' ? v : fb);

/** Photos for the gallery: the model's, or variations on the hero and showcase shots built from the features. */
function galleryOf(g: Record<string, any>, fb: LandingContent): LandingContent['gallery'] {
  const items = arr(g.items, (x) => { const o = obj(x); return o.imagePrompt ? { caption: str(o.caption, '', 40), imagePrompt: str(o.imagePrompt, '', 300) } : null; }, [], 3, 6);
  if (items.length >= 3) return { eyebrow: str(g.eyebrow, fb.gallery?.eyebrow ?? 'In pictures', 40), title: str(g.title, fb.gallery?.title ?? fb.showcase.title, 90), items };
  return fb.gallery;
}

export function normalizeLanding(raw: Record<string, unknown> | null, fb: LandingContent, facts?: string): LandingContent {
  const r = obj(raw);
  const h = obj(r.hero);
  const ui = obj(r.ui);
  const f = obj(r.features);
  const sc = obj(r.showcase);
  const st = obj(r.steps);
  const ss = obj(r.stats);
  const t = obj(r.testimonials);
  const p = obj(r.pricing);
  const q = obj(r.faq);
  const c = obj(r.cta);
  const ft = obj(r.footer);
  const headline = str(h.headline, fb.hero.headline, 90);
  const out: LandingContent = {
    brand: fb.brand,
    visual: visualOf(r.visual, fb.visual),
    ...artOf(r),
    nav: arr(r.nav, (x) => (typeof x === 'string' ? str(x, '', 22) : null), fb.nav, 3, 5),
    navCta: str(r.navCta, fb.navCta, 24),
    hero: {
      eyebrow: str(h.eyebrow, fb.hero.eyebrow, 48),
      headline,
      highlight: typeof h.highlight === 'string' && headline.toLowerCase().includes(h.highlight.toLowerCase()) ? h.highlight : undefined,
      sub: str(h.sub, fb.hero.sub, 220),
      cta: str(h.cta, fb.hero.cta, 28),
      cta2: str(h.cta2, fb.hero.cta2 ?? '', 28) || undefined,
      stats: arr(h.stats, stat, fb.hero.stats, 2, 3),
      imagePrompt: str(h.imagePrompt, fb.hero.imagePrompt, 300),
    },
    ui: ui.metric
      ? {
          title: str(ui.title, fb.ui?.title ?? 'Overview', 40),
          metric: { label: str(obj(ui.metric).label, 'Revenue', 30), value: str(obj(ui.metric).value, '$48.2k', 16), delta: str(obj(ui.metric).delta, '+12.4%', 10) },
          series: arr(ui.series, (x) => (Number.isFinite(Number(x)) ? Number(x) : null), fb.ui?.series ?? [], 6, 16),
          rows: arr(ui.rows, (x) => { const o = obj(x); return o.name ? { name: str(o.name, '', 32), value: str(o.value, '', 16), status: str(o.status, '', 14) } : null; }, fb.ui?.rows ?? [], 2, 5),
        }
      : fb.ui,
    proof: { label: str(obj(r.proof).label, fb.proof.label, 40), names: arr(obj(r.proof).names, (x) => (typeof x === 'string' && x.trim().length <= 34 ? str(x, '', 34) : null), fb.proof.names, 3, 6) },
    statement: str(r.statement, fb.statement ?? '', 200) || undefined,
    features: { eyebrow: str(f.eyebrow, fb.features.eyebrow, 40), title: str(f.title, fb.features.title, 90), intro: str(f.intro, fb.features.intro, 200), items: arr(f.items, item, fb.features.items, 3, 6) },
    gallery: galleryOf(obj(r.gallery), fb),
    showcase: { eyebrow: str(sc.eyebrow, fb.showcase.eyebrow, 40), title: str(sc.title, fb.showcase.title, 90), body: str(sc.body, fb.showcase.body, 360), bullets: arr(sc.bullets, (x) => (typeof x === 'string' ? str(x, '', 90) : null), fb.showcase.bullets, 2, 4), imagePrompt: str(sc.imagePrompt, fb.showcase.imagePrompt, 300) },
    steps: { eyebrow: str(st.eyebrow, fb.steps.eyebrow, 40), title: str(st.title, fb.steps.title, 90), items: arr(st.items, item, fb.steps.items, 3, 4) },
    stats: { title: str(ss.title, fb.stats.title, 120), items: arr(ss.items, stat, fb.stats.items, 3, 4) },
    testimonials: { title: str(t.title, fb.testimonials.title, 90), items: arr(t.items, (x) => { const o = obj(x); return o.quote && o.name ? { quote: str(o.quote, '', 280), name: str(o.name, '', 40), role: str(o.role, '', 60) } : null; }, fb.testimonials.items, 2, 3) },
    pricing:
      raw && 'pricing' in r && !p.plans
        ? undefined
        : {
            eyebrow: str(p.eyebrow, fb.pricing?.eyebrow ?? 'Pricing', 40),
            title: str(p.title, fb.pricing?.title ?? '', 90),
            intro: str(p.intro, fb.pricing?.intro ?? '', 200),
            plans: arr(p.plans, (x) => { const o = obj(x); return o.name ? { name: str(o.name, '', 30), price: str(o.price, '', 16), period: str(o.period, '', 16), desc: str(o.desc, '', 120), features: arr(o.features, (y) => (typeof y === 'string' ? str(y, '', 60) : null), [], 0, 6), cta: str(o.cta, 'Choose', 24), featured: !!o.featured } : null; }, fb.pricing?.plans ?? [], 2, 3),
          },
    faq: { title: str(q.title, fb.faq.title, 90), items: arr(q.items, (x) => { const o = obj(x); return o.q && o.a ? { q: str(o.q, '', 120), a: str(o.a, '', 300) } : null; }, fb.faq.items, 3, 6) },
    cta: { title: str(c.title, fb.cta.title, 90), body: str(c.body, fb.cta.body, 200), cta: str(c.cta, fb.cta.cta, 28), note: str(c.note, fb.cta.note ?? '', 80) || undefined },
    footer: { tagline: str(ft.tagline, fb.footer.tagline, 120), columns: arr(ft.columns, (x) => { const o = obj(x); return o.title ? { title: str(o.title, '', 24), links: arr(o.links, (y) => (typeof y === 'string' ? str(y, '', 28) : null), [], 1, 5) } : null; }, fb.footer.columns, 2, 4), legal: str(ft.legal, fb.footer.legal, 120) },
  };
  if (facts !== undefined) truthful(out, facts);
  if (out.pricing && !out.pricing.plans.length) out.pricing = undefined;
  if (out.pricing && !out.pricing.plans.some((x) => x.featured)) out.pricing.plans[Math.min(1, out.pricing.plans.length - 1)].featured = true;
  return deepTidy(out);
}

/**
 * A fresh landing page keeps only proof the brief gave: figures it states, quotes it gives, names it mentions and
 * prices it lists. DI's stock content and a model's made-up stats, testimonials, logos and offers are dropped, and
 * the renderer leaves those sections out.
 */
function truthful(c: LandingContent, facts: string) {
  const low = facts.toLowerCase();
  const ok = (line: string) => !inventedFacts(`<p>${line.replace(/</g, ' ')}</p>`, facts).length;
  const statOk = (s: Stat) => grounded(s.value, facts) && ok(`${s.value} ${s.label}`);
  c.hero.stats = c.hero.stats.filter(statOk);
  c.stats.items = c.stats.items.filter(statOk);
  if (c.stats.items.length < 3) c.stats.items = [];
  c.proof.names = c.proof.names.filter((n) => low.includes(n.toLowerCase()));
  if (c.proof.names.length < 2) c.proof.names = [];
  c.testimonials.items = c.testimonials.items.filter((t) => low.includes(t.quote.toLowerCase().slice(0, 40)));
  if (c.pricing) c.pricing.plans = c.pricing.plans.filter((pl) => grounded(pl.price, facts) && (/\d/.test(pl.price) || ok(pl.price)));
  if (c.pricing) for (const pl of c.pricing.plans) pl.features = pl.features.filter(ok);
  if (c.cta.note && !ok(c.cta.note)) c.cta.note = undefined;
  c.showcase.bullets = c.showcase.bullets.filter(ok).length >= 2 ? c.showcase.bullets.filter(ok) : c.showcase.bullets;
  c.faq.items = c.faq.items.filter((x) => ok(`${x.q} ${x.a}`)).length >= 3 ? c.faq.items.filter((x) => ok(`${x.q} ${x.a}`)) : c.faq.items;
}

/** Numbers as written in a line ("Rs 1,850" -> 1850, "7:30pm" -> 7:30). */
const numbersIn = (s: string) => (s.match(/\d[\d,.:]*/g) ?? []).map((n) => n.replace(/[,.:]+$/, '').replace(/,/g, ''));

/**
 * True when every number in a line is one the brief (or the user's own edits) gave. A post is published as it is,
 * so a price, date or address the model made up would read as fact: those lines are dropped, not shown.
 */
export function grounded(line: string, facts: string): boolean {
  const have = new Set(numbersIn(facts));
  return numbersIn(line).every((n) => have.has(n));
}

export function normalizeGraphic(raw: Record<string, unknown> | null, fb: GraphicContent, facts?: string): GraphicContent {
  const r = obj(raw);
  const sources = facts === undefined ? null : `${facts} ${fb.details.join(' ')}`;
  const headline = str(r.headline, fb.headline, 70);
  return deepTidy({
    brand: fb.brand,
    handle: str(r.handle, fb.handle, 40),
    visual: visualOf(r.visual, fb.visual) === 'ui' ? 'type' : visualOf(r.visual, fb.visual),
    eyebrow: str(r.eyebrow, fb.eyebrow, 40),
    headline,
    highlight: typeof r.highlight === 'string' && headline.toLowerCase().includes(r.highlight.toLowerCase()) ? r.highlight : undefined,
    sub: str(r.sub, fb.sub, 140),
    cta: str(r.cta, fb.cta, 28),
    imagePrompt: str(r.imagePrompt, fb.imagePrompt, 300),
    details: arr(r.details, (x) => (typeof x === 'string' && (sources === null || grounded(x, sources)) ? str(x, '', 48) : null), fb.details, 0, 3),
  });
}

export function normalizeSlides(raw: Record<string, unknown> | null, fb: SlidesContent, count: number): SlidesContent {
  const r = obj(raw);
  const slides = arr(
    r.slides,
    (x) => {
      const o = obj(x);
      if (!o.title) return null;
      return {
        kicker: str(o.kicker, '', 30),
        title: str(o.title, '', 110),
        body: str(o.body, '', 260),
        bullets: arr(o.bullets, (y) => (typeof y === 'string' ? str(y, '', 90) : null), [], 0, 4),
        stat: stat(o.stat) ?? undefined,
        data: Array.isArray(o.data) ? o.data.map(Number).filter(Number.isFinite).slice(0, 8) : undefined,
        labels: Array.isArray(o.labels) ? o.labels.map((l: unknown) => str(l, '', 10)).slice(0, 8) : undefined,
      } as Slide;
    },
    fb.slides,
    Math.min(count, 3),
    count
  );
  // Pad only a reply that is too short to stand on its own: DI's stock slides carry invented figures that could
  // contradict the brief, so a model's 7-slide deck stays 7 slides.
  const min = Math.min(count, count >= 8 ? 5 : 3);
  if (r.slides) while (slides.length < min) slides.push(fb.slides[slides.length] ?? fb.slides[fb.slides.length - 1]);
  return deepTidy({ brand: fb.brand, handle: str(r.handle, fb.handle, 40), visual: visualOf(r.visual, fb.visual), imagePrompt: str(r.imagePrompt, fb.imagePrompt, 300), slides });
}
