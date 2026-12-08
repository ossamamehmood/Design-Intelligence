/**
 * How DI orders free models for a whole-page design, learning as it goes. Four signals, each in "points":
 *
 *  1. Prior: DI's hand-ranked list of models that design well (lib/agentJudge). A starting point, not a verdict.
 *  2. Measured: the daily test of every free model on real designs (free-models.json on the learning branch),
 *     per format: quality of the finished design and how long it took. Older than 4 days fades out.
 *  3. Live: every generation on this server instance, as it happens. Successes, failures and timeouts move a model
 *     up or down within minutes (exponential moving averages, so recent runs count most).
 *  4. Learned: what the evolve job distilled from everyone's events (reliability, quality per job, ratings).
 *
 * Speed counts because people watch the design being written: a model that takes over a minute loses to one
 * that is nearly as good in 15 seconds. Models with few observations get a small exploration bonus so a new free
 * model gets its chance instead of being buried under the old favourites.
 */
import { designRank } from './agentJudge';
import { measuredFor } from './freePool';

type Live = { n: number; ok: number; q: number; s: number; fails: number; at: number };
const live = new Map<string, Live>();
const key = (model: string, kind: string) => `${model.toLowerCase()}|${kind}`;
const A = 0.3; // weight of the newest run in the moving averages

/** Record one finished attempt on this instance. q is the design score (0..100) when it succeeded. */
export function recordRun(model: string, kind: string, r: { ok: boolean; q?: number; ms: number }) {
  for (const k of [key(model, kind), key(model, '*')]) {
    const cur = live.get(k) ?? { n: 0, ok: 0, q: 70, s: 30, fails: 0, at: 0 };
    cur.n++;
    cur.at = Date.now();
    if (r.ok) {
      cur.ok++;
      cur.fails = 0;
      if (typeof r.q === 'number') cur.q = cur.n === 1 ? r.q : cur.q + A * (r.q - cur.q);
      cur.s = cur.ok === 1 ? r.ms / 1000 : cur.s + A * (r.ms / 1000 - cur.s);
    } else cur.fails++;
    live.set(k, cur);
  }
  if (live.size > 4000) live.clear();
}

export const liveStats = (model: string, kind: string) => live.get(key(model, kind)) ?? live.get(key(model, '*'));

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

/** Points for speed: quick models are what makes DI feel real-time. */
export function speedPoints(seconds: number): number {
  if (seconds <= 12) return 4;
  if (seconds <= 20) return 2;
  if (seconds <= 35) return 0;
  if (seconds <= 60) return -4;
  return -9;
}

const WEAK_FOR_PAGES = new Set(['chat-at:default']);
const WEAK_EVERYWHERE = new Set(['ovh:Meta-Llama-3_3-70B-Instruct']);
const PAGE_KINDS = new Set(['landing', 'app', 'dashboard', 'mobile', 'email', 'deck', 'system']);

export interface RankParts { prior: number; measured: number; live: number; learned: number; explore: number; total: number }

/** A free model that measures far below the rest for this format. It still serves as a fallback, but it never takes a
 *  race lane while a stronger model is free: being the fastest, it finished first and won races it should not
 *  (di-bench 3.6: about a third of designs, the lowest scores of any model). */
export const WEAK_QUALITY = 65;
export function isWeakModel(provider: string, model: string, kind: string): boolean {
  // Measured weak in every format on di-bench (2026-12-08: about 40 to 63 against about 72 for the others).
  if (WEAK_FOR_PAGES.has(`${provider}:${model}`) || WEAK_EVERYWHERE.has(`${provider}:${model}`)) return true;
  const m = measuredFor(provider, model);
  const q = m?.kinds?.[kind]?.quality ?? m?.quality;
  return q != null && q < WEAK_QUALITY;
}

/** Score one free model for one format. Higher is better. */
export function rankModel(provider: string, model: string, kind: string, learnedBonus = 0, now = Date.now()): RankParts {
  const r = designRank(model);
  // A model behind a generic name ("default") gets no prior from its name. These were measured: on di-bench page
  // briefs (2026-12-07, director A/B) chat-at's default model averaged about 59 against about 75 for the others,
  // with empty canvases and floating heroes, so it starts where the plain models do and spills in only under load.
  const weak = WEAK_FOR_PAGES.has(`${provider}:${model}`) && PAGE_KINDS.has(kind);
  const prior = weak ? -10 : r >= 100 ? -14 : r >= 80 ? -10 : r >= 50 ? 0 : 24 - 2.5 * r;

  let measured = 0;
  let observed = 0;
  const m = measuredFor(provider, model);
  if (m) {
    const age = m.testedAt ? (now - Date.parse(m.testedAt)) / 86_400_000 : 99;
    const fade = age <= 1 ? 1 : age <= 4 ? 0.6 : 0.2;
    const k = m.kinds?.[kind] ?? m.kinds?.social ?? m.kinds?.landing;
    if (k?.error || m.ok === false) measured = -10 * fade;
    else if (k?.quality != null) measured = fade * (clamp((k.quality - 70) / 2, -10, 10) + (k.seconds != null ? speedPoints(k.seconds) : 0));
    else if (m.quality != null) measured = fade * clamp((m.quality - 70) / 3, -6, 6);
    observed += 1;
  }

  let liveP = 0;
  const l = liveStats(`${provider}:${model}`, kind);
  if (l) {
    const fresh = now - l.at < 6 * 3600_000 ? 1 : 0.4;
    const rate = (l.ok + 1) / (l.n + 2); // Laplace-smoothed success rate
    liveP = fresh * (clamp((rate - 0.75) * 24, -14, 5) + (l.ok ? clamp((l.q - 75) / 2.5, -8, 8) + speedPoints(l.s) : 0) - Math.min(3, l.fails) * 3);
    observed += l.n;
  }

  const learned = clamp(learnedBonus * 1.5, -12, 9);
  const explore = observed < 3 ? 3 - observed : 0;
  const total = prior + measured + liveP + learned + explore;
  return { prior, measured: Math.round(measured * 10) / 10, live: Math.round(liveP * 10) / 10, learned, explore, total: Math.round(total * 10) / 10 };
}

/** Order DI's free candidates for a whole-page design, best first (stable for ties). */
export function rankForDesign<T extends { provider: { id: string }; model: string }>(cands: T[], kind: string, bonus: (p: string, m: string) => number = () => 0): T[] {
  return cands
    .map((c, i) => ({ c, i, s: rankModel(c.provider.id, c.model, kind, bonus(c.provider.id, c.model)).total }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.c);
}
