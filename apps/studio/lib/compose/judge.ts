/**
 * DI Composer: the copy judge. When several free models write the same design (Best mode), the first complete
 * answer is not always the best one. This scores content JSON on what separates sharp copy from filler, without
 * another model call: specifics from the brief, real figures, tight headlines, no stock phrases, no repeats.
 * Returns 0..1. Cheap enough to run on every answer in a race.
 */

const STOCK = /\b(unlock|empower|seamless(ly)?|revolutioni[sz]e|next[- ]gen(eration)?|elevate|supercharge|cutting[- ]edge|world[- ]class|game[- ]?changer|all[- ]in[- ]one|take (it|your \w+) to the next level|in today'?s|state[- ]of[- ]the[- ]art|best[- ]in[- ]class|robust|leverage|synerg\w*|innovative|transformative|streamline|effortless(ly)?|harness|delve|tapestry|look no further|one[- ]stop)\b/gi;
const FILLER = /\b(lorem|ipsum|placeholder|company name|your (company|brand|business) name|example\.com|tbd|xxx)\b|\[[^\]]{0,30}\]/gi;

/** Every string in a JSON value, except image prompts (those are briefs for the image model, not copy). */
function strings(v: unknown, out: string[] = [], key = ''): string[] {
  if (typeof v === 'string') {
    if (!/imagePrompt|^style$|^art$|^visual$|^world$|^icon$/.test(key)) out.push(v);
  } else if (Array.isArray(v)) v.forEach((x) => strings(x, out, key));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (!/^(art|style)$/.test(k)) strings(x, out, k);
  return out;
}

const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];

export function copyScore(raw: Record<string, unknown> | null, brief = ''): number {
  if (!raw) return 0;
  const all = strings(raw);
  if (all.length < 8) return 0;
  const text = all.join(' \n ');
  const n = Math.max(1, words(text).length);
  let s = 1;

  // Stock phrases and placeholders read as AI filler: each one costs.
  s -= Math.min(0.35, (text.match(STOCK)?.length ?? 0) * 0.05);
  s -= Math.min(0.4, (text.match(FILLER)?.length ?? 0) * 0.12);
  // Em dashes and exclamation marks: house style says neither.
  s -= Math.min(0.1, ((text.match(/—/g)?.length ?? 0) + (text.match(/!/g)?.length ?? 0)) * 0.015);

  // Specifics: figures and the brief's own words (names, places, products) carried into the copy.
  const digits = all.filter((x) => /\d/.test(x)).length;
  s += Math.min(0.12, digits * 0.008);
  const key = [...new Set(words(brief).filter((w) => w.length >= 5))];
  if (key.length) {
    const have = new Set(words(text));
    s += 0.12 * (key.filter((w) => have.has(w)).length / key.length) - 0.04;
  }

  // The headline carries the page: 3 to 10 words, no trailing punctuation fuss, not a string of adjectives.
  const hero = (raw.hero ?? raw) as Record<string, unknown>;
  const head = typeof hero.headline === 'string' ? hero.headline : typeof (raw as { title?: unknown }).title === 'string' ? String((raw as { title?: unknown }).title) : '';
  const hw = words(head).length;
  if (head) s += hw >= 3 && hw <= 10 ? 0.05 : -0.08;
  if (/,\s*\w+,\s*(and|&)\s*\w+\.?$/i.test(head)) s -= 0.05; // "Fast, simple and secure."

  // Repetition: the same sentence (or near) reused across sections is a tell of a model running out of ideas.
  const seen = new Map<string, number>();
  for (const x of all) if (x.length > 24) { const k = x.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); seen.set(k, (seen.get(k) ?? 0) + 1); }
  s -= Math.min(0.2, [...seen.values()].filter((v) => v > 1).length * 0.05);

  // Very thin copy (short everywhere) gives the layout nothing to work with.
  if (n / all.length < 3) s -= 0.08;

  return Math.max(0, Math.min(1, s));
}
