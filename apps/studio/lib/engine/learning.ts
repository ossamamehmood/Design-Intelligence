// Copied from src/learning/core.ts by scripts/build-brain.mjs. Do not edit here.
/**
 * The pure core of DI's collective learning (no Node APIs, so DI Studio bundles it too).
 *
 * DI learns from two kinds of signal, both anonymous:
 *   - explicit: a 1-5 rating with tags;
 *   - implicit: which of three directions a person picked (and which they passed over), what they exported,
 *     when they kept refining, and how every model performed (success, failure kind, latency).
 *
 * aggregate() turns every event into one LearnedModel:
 *   - Bayesian, trimmed, bounded weights (0.75x-1.3x) for skills, directions, font pairings, hues and jobs;
 *   - a reliability score per AI model, used to order candidates before rotation kicks in;
 *   - Thompson-sampling statistics for prompt strategies ("arms"), so the Studio keeps trying variations and
 *     shifts traffic to whatever people actually keep: evolution of the prompt, never of the code;
 *   - lessons from recurring complaints;
 *   - a health check that resets strategy statistics if satisfaction drops sharply (a circuit breaker).
 * Per-source caps and shrinkage toward the global mean mean that no single person or bot can steer it.
 */

export const TAGS = {
  'great-type': 'Typography felt intentional',
  'great-color': 'Colour felt ownable',
  'great-layout': 'Layout felt authored',
  'great-motion': 'Motion felt crafted',
  'on-brand': 'Matched the brand brief',
  'too-generic': 'Looks like a template or AI default',
  'weak-type': 'Type hierarchy weak or fonts bland',
  'bad-color': 'Colours clash or feel off-brand',
  cramped: 'Too dense or tight',
  'too-empty': 'Too sparse, lacks substance',
  repetitive: 'Sections repeat the same pattern',
  'too-much-motion': 'Motion distracting',
  'broken-mobile': 'Breaks on phones',
  'low-contrast': 'Hard to read',
  'ignored-brief': 'Did not follow the request',
  'bad-copy': 'Copy generic or clichéd',
} as const;
export type FeedbackTag = keyof typeof TAGS;

/** What each negative tag teaches when it recurs on low ratings. Lessons become rules in every skill plan. */
export const LESSON_FOR: Partial<Record<FeedbackTag, { topic: string; rule: string }>> = {
  'too-generic': { topic: 'anti-slop', rule: 'Commit to one distinctive direction; replace the default hero (centred headline + gradient + mockup) with a concept tied to the brand truth.' },
  'weak-type': { topic: 'typography', rule: 'Use a display face with character and a hierarchy leap of at least 2.5x body for the main heading.' },
  'bad-color': { topic: 'color', rule: 'Keep one accent at about 10% of the surface; neutrals tinted toward the brand hue; never more than two saturated hues.' },
  cramped: { topic: 'ui-craft', rule: 'Increase section padding to clamp(64px, 10vw, 160px) and group with space before adding borders or cards.' },
  'too-empty': { topic: 'ui-craft', rule: 'Every section needs proof or product: a real UI crop, number, quote or example, not decoration.' },
  repetitive: { topic: 'ui-craft', rule: 'Vary macrostructure between sections; no more than two consecutive sections may share a layout pattern.' },
  'too-much-motion': { topic: 'motion', rule: 'Keep one signature motion moment per page; everything else animates under 300 ms or not at all.' },
  'broken-mobile': { topic: 'layout', rule: 'Design at 390 px first and verify no horizontal overflow at 320 px.' },
  'low-contrast': { topic: 'accessibility', rule: 'Solve every text pair to WCAG AA (4.5:1 body, 3:1 large text), including text over images and gradients.' },
  'ignored-brief': { topic: 'precedence', rule: "Re-read the user's exact words before delivery; their names, colours, fonts and copy are verbatim requirements." },
  'bad-copy': { topic: 'copy', rule: 'Write headlines from a concrete brand fact; ban "unlock", "empower", "seamless", "next-gen", "revolutionize".' },
};

export type EventKind = 'rating' | 'pick' | 'export' | 'refine' | 'model' | 'critic';
export type Outcome = 'ok' | 'auth' | 'quota' | 'rate' | 'model' | 'context' | 'server' | 'network' | 'blocked';

export interface FeedbackEvent {
  v: 1;
  ts: string;
  source: 'cli' | 'mcp' | 'studio' | 'issue' | 'server';
  kind: EventKind;
  rating?: number; // 1..5 (rating events)
  job?: string;
  archetype?: string;
  fontPairing?: string;
  hue?: number;
  skills?: string[];
  model?: string; // provider/model id, never a key
  arm?: string; // prompt strategy id
  qa?: number;
  tags?: FeedbackTag[];
  note?: string;
  sid?: string; // anonymous source hash, only for per-source caps
  rejected?: Array<{ archetype?: string; fontPairing?: string; arm?: string }>; // pick events
  format?: string; // export events
  outcome?: Outcome; // model events
  ms?: number; // model events
  vq?: number; // critic events: DI's visual critic, 1-10 (5 = generic template, 8 = portfolio-worthy)
}

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const SLUG = /^[a-z0-9][a-z0-9._:/-]{0,79}$/i;
const slug = (v: unknown) => (typeof v === 'string' && SLUG.test(v) ? v.toLowerCase() : undefined);
const OUTCOMES: Outcome[] = ['ok', 'auth', 'quota', 'rate', 'model', 'context', 'server', 'network', 'blocked'];

export function redactNote(s: string): string {
  return s
    .replace(/\b(sk|gsk|xai|nvapi|hf|csk|fw|pplx|tgp|ghp|github_pat)[-_][A-Za-z0-9_-]{8,}/g, '[key]')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[key]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]')
    .replace(/https?:\/\/\S+/g, '[link]')
    .replace(/(\/Users\/|\/home\/|[A-Z]:\\Users\\)\S*/g, '[path]')
    .replace(/\+?\d[\d\s().-]{8,}\d/g, '[number]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 280);
}

/** Strict validation + anonymisation. Returns null for anything malformed (silently dropped). */
export function sanitizeEvent(raw: unknown): FeedbackEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const kind: EventKind = ['rating', 'pick', 'export', 'refine', 'model', 'critic'].includes(String(r.kind)) ? (r.kind as EventKind) : 'rating';
  const rating = Number(r.rating);
  if (kind === 'rating' && (!Number.isInteger(rating) || rating < 1 || rating > 5)) return null;
  const source = ['cli', 'mcp', 'studio', 'issue', 'server'].includes(String(r.source)) ? (r.source as FeedbackEvent['source']) : 'issue';
  const ts = typeof r.ts === 'string' && !Number.isNaN(Date.parse(r.ts)) ? new Date(r.ts).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
  const ev: FeedbackEvent = { v: 1, ts, source, kind };
  if (kind === 'rating') ev.rating = rating;
  for (const k of ['job', 'archetype', 'fontPairing', 'model', 'arm', 'format'] as const) {
    const v = slug(r[k]);
    if (v) ev[k] = v;
  }
  if (typeof r.hue === 'number' && Number.isFinite(r.hue)) ev.hue = Math.round(((r.hue % 360) + 360) % 360);
  if (Array.isArray(r.skills)) ev.skills = [...new Set(r.skills.map(slug).filter((s): s is string => Boolean(s)))].slice(0, 12);
  if (typeof r.qa === 'number' && Number.isFinite(r.qa)) ev.qa = Math.round(clamp(r.qa, 0, 100));
  if (Array.isArray(r.tags)) ev.tags = [...new Set(r.tags.filter((t): t is FeedbackTag => typeof t === 'string' && t in TAGS))];
  if (typeof r.note === 'string' && r.note.trim()) ev.note = redactNote(r.note);
  if (typeof r.sid === 'string' && /^[a-f0-9]{8,64}$/.test(r.sid)) ev.sid = r.sid.slice(0, 16);
  if (kind === 'pick' && Array.isArray(r.rejected))
    ev.rejected = r.rejected.slice(0, 4).map((x) => {
      const o = (x ?? {}) as Record<string, unknown>;
      return { archetype: slug(o.archetype), fontPairing: slug(o.fontPairing), arm: slug(o.arm) };
    });
  if (kind === 'model') {
    if (!ev.model) return null;
    ev.outcome = OUTCOMES.includes(r.outcome as Outcome) ? (r.outcome as Outcome) : 'server';
    if (typeof r.ms === 'number' && Number.isFinite(r.ms)) ev.ms = Math.round(clamp(r.ms, 0, 900_000));
  }
  if (kind === 'critic') {
    const vq = Number(r.vq);
    if (!Number.isFinite(vq) || vq < 1 || vq > 10) return null;
    ev.vq = Math.round(vq);
  }
  if (kind === 'pick' && !ev.archetype && !ev.arm) return null;
  return ev;
}

export interface Stat { n: number; mean: number; bayes: number; weight: number }
export interface ArmStat { n: number; a: number; b: number; mean: number }
export interface ModelStat {
  n: number;
  ok: number;
  rate: number;
  reliability: number;
  p50ms: number | null;
  fails: Partial<Record<Outcome, number>>;
  /** Mean automatic quality score (0-100) of the designs it finished, overall and per job. */
  quality?: number | null;
  jobs?: Record<string, { n: number; quality: number }>;
}

export interface LearnedModel {
  version: 1;
  updatedAt: string;
  events: number;
  prior: { mean: number; strength: number };
  skills: Record<string, Stat>;
  archetypes: Record<string, Stat>;
  fontPairings: Record<string, Stat>;
  hues: Array<{ hue: number } & Stat>;
  jobs: Record<string, Stat>;
  models: Record<string, ModelStat>;
  arms: Record<string, Record<string, ArmStat>>; // job → arm → stats ('*' = all jobs)
  tags: Record<string, { n: number; lowShare: number }>;
  lessons: Array<{ topic: string; rule: string; support: number; tag: string }>;
  health: { status: 'ok' | 'degraded'; recent: number | null; previous: number | null };
}

const PRIOR_STRENGTH = 8;
const MIN_WEIGHT = 0.75;
const MAX_WEIGHT = 1.3;
export const PER_SOURCE_CAP = 40;
const r3 = (x: number) => Number(x.toFixed(3));

function stats(values: number[], globalMean: number): Stat {
  const n = values.length;
  const mean = n ? values.reduce((a, b) => a + b, 0) / n : globalMean;
  const sorted = [...values].sort((a, b) => a - b);
  const trimmed = n >= 6 ? sorted.slice(1, -1) : sorted;
  const bayes = (PRIOR_STRENGTH * globalMean + trimmed.reduce((a, b) => a + b, 0)) / (PRIOR_STRENGTH + trimmed.length);
  return { n, mean: r3(mean), bayes: r3(bayes), weight: r3(clamp(1 + (bayes - globalMean) / 4, MIN_WEIGHT, MAX_WEIGHT)) };
}

/** Implicit signals as pseudo-ratings: what a person keeps counts nearly as much as what they rate. */
function scoreOf(e: FeedbackEvent): number | null {
  if (e.kind === 'rating') return e.rating ?? null;
  if (e.kind === 'pick' || e.kind === 'export') return 4.5;
  if (e.kind === 'refine') return 3.2;
  return null;
}
/** Bandit reward: 1 = success, 0 = failure, null = no signal. */
function rewardOf(e: FeedbackEvent): number | null {
  if (e.kind === 'rating') return (e.rating ?? 3) >= 4 ? 1 : (e.rating ?? 3) <= 2 ? 0 : null;
  if (e.kind === 'pick' || e.kind === 'export') return 1;
  // The visual critic rewards strategies on its own, so they improve between human ratings.
  if (e.kind === 'critic') return (e.vq ?? 6) >= 8 ? 1 : (e.vq ?? 6) <= 5 ? 0 : null;
  return null;
}

export function aggregate(rawEvents: unknown[], now = new Date()): LearnedModel {
  const perSource = new Map<string, number>();
  const events: FeedbackEvent[] = [];
  for (const raw of rawEvents) {
    const ev = sanitizeEvent(raw);
    if (!ev) continue;
    if (ev.sid) {
      const count = perSource.get(ev.sid) ?? 0;
      if (count >= PER_SOURCE_CAP) continue;
      perSource.set(ev.sid, count + 1);
    }
    events.push(ev);
  }
  const scored = events.map((e) => ({ e, s: scoreOf(e) })).filter((x): x is { e: FeedbackEvent; s: number } => x.s !== null);
  // Passed-over directions in a pick count as mild negatives.
  const negatives = events.filter((e) => e.kind === 'pick').flatMap((e) => (e.rejected ?? []).map((r) => ({ e: { ...e, ...r, skills: undefined } as FeedbackEvent, s: 2.6 })));
  const all = [...scored, ...negatives];
  const globalMean = all.length ? all.reduce((a, x) => a + x.s, 0) / all.length : 3.5;

  const group = (key: (e: FeedbackEvent) => string[] | string | undefined) => {
    const m = new Map<string, number[]>();
    for (const { e, s } of all) {
      const k = key(e);
      for (const kk of Array.isArray(k) ? k : k ? [k] : []) m.set(kk, [...(m.get(kk) ?? []), s]);
    }
    return Object.fromEntries([...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, stats(v, globalMean)]));
  };
  const hueBuckets = group((e) => (typeof e.hue === 'number' ? String((Math.round(e.hue / 30) * 30) % 360) : undefined));

  // Model reliability: Beta(ok+4, fail+1) mean, so a new model starts optimistic (0.8) and earns its place.
  const models: Record<string, ModelStat> = {};
  const lat = new Map<string, number[]>();
  const qa = new Map<string, number[]>();
  for (const e of events.filter((x) => x.kind === 'model' && x.model)) {
    const m = (models[e.model!] ??= { n: 0, ok: 0, rate: 0, reliability: 0, p50ms: null, fails: {} });
    m.n++;
    if (e.outcome === 'ok') {
      m.ok++;
      if (e.ms) lat.set(e.model!, [...(lat.get(e.model!) ?? []), e.ms]);
      if (typeof e.qa === 'number') {
        qa.set(e.model!, [...(qa.get(e.model!) ?? []), e.qa]);
        if (e.job) {
          const j = ((m.jobs ??= {})[e.job] ??= { n: 0, quality: 0 });
          j.quality = r3((j.quality * j.n + e.qa) / (j.n + 1));
          j.n++;
        }
      }
    } else if (e.outcome) m.fails[e.outcome] = (m.fails[e.outcome] ?? 0) + 1;
  }
  // The visual critic's verdicts count toward each model's quality, per job (they don't change reliability).
  for (const e of events.filter((x) => x.kind === 'critic' && x.model && x.vq)) {
    const m = models[e.model!];
    if (!m) continue;
    const v = e.vq! * 10;
    qa.set(e.model!, [...(qa.get(e.model!) ?? []), v]);
    if (e.job) {
      const j = ((m.jobs ??= {})[e.job] ??= { n: 0, quality: 0 });
      j.quality = r3((j.quality * j.n + v) / (j.n + 1));
      j.n++;
    }
  }
  // People count most: a rating (1-5) or an export of a design names the model that made it. A rating of 5 or an
  // export reads as 95, a 1 as 20. Each counts twice, because a person looked at the actual design.
  const human = (e: FeedbackEvent) => (e.kind === 'rating' ? (e.rating ?? 3) * 18.75 + 1.25 : e.kind === 'export' ? 95 : null);
  for (const e of events.filter((x) => (x.kind === 'rating' || x.kind === 'export') && x.model)) {
    const v = human(e);
    const id = e.model!.toLowerCase();
    const m = models[id];
    if (v == null || !m) continue;
    qa.set(id, [...(qa.get(id) ?? []), v, v]);
    if (e.job) {
      const j = ((m.jobs ??= {})[e.job] ??= { n: 0, quality: 0 });
      j.quality = r3((j.quality * j.n + 2 * v) / (j.n + 2));
      j.n += 2;
    }
  }
  for (const [id, m] of Object.entries(models)) {
    m.rate = r3(m.ok / m.n);
    m.reliability = r3((m.ok + 4) / (m.n + 5));
    const l = (lat.get(id) ?? []).sort((a, b) => a - b);
    m.p50ms = l.length ? l[Math.floor(l.length / 2)] : null;
    const q = qa.get(id) ?? [];
    m.quality = q.length ? r3(q.reduce((a, b) => a + b, 0) / q.length) : null;
  }

  // Strategy arms: Beta(successes+1, failures+1) per job and overall.
  const arms: LearnedModel['arms'] = {};
  const bump = (job: string, arm: string, reward: number) => {
    const s = ((arms[job] ??= {})[arm] ??= { n: 0, a: 1, b: 1, mean: 0.5 });
    s.n++;
    if (reward) s.a++;
    else s.b++;
    s.mean = r3(s.a / (s.a + s.b));
  };
  for (const e of events) {
    const rw = rewardOf(e);
    if (rw !== null && e.arm) {
      bump(e.job ?? '*', e.arm, rw);
      bump('*', e.arm, rw);
    }
    if (e.kind === 'pick')
      for (const r of e.rejected ?? [])
        if (r.arm) {
          bump(e.job ?? '*', r.arm, 0);
          bump('*', r.arm, 0);
        }
  }

  // Circuit breaker: satisfaction in the last 7 days vs the 7 before.
  const day = (s: string) => (now.getTime() - Date.parse(s)) / 86_400_000;
  const rate = (from: number, to: number) => {
    const xs = events.filter((e) => day(e.ts) >= from && day(e.ts) < to).map(rewardOf).filter((x): x is number => x !== null);
    return xs.length >= 30 ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  };
  const recent = rate(0, 7);
  const previous = rate(7, 14);
  const degraded = recent !== null && previous !== null && previous - recent > 0.15;

  const tags: LearnedModel['tags'] = {};
  for (const t of Object.keys(TAGS)) {
    const withTag = events.filter((e) => e.tags?.includes(t as FeedbackTag));
    if (withTag.length) tags[t] = { n: withTag.length, lowShare: r3(withTag.filter((e) => (e.rating ?? 3) <= 2).length / withTag.length) };
  }
  const lessons = Object.entries(tags)
    .filter(([t, s]) => LESSON_FOR[t as FeedbackTag] && s.n >= 3 && s.lowShare >= 0.5)
    .sort((a, b) => b[1].n - a[1].n)
    .map(([t, s]) => ({ ...LESSON_FOR[t as FeedbackTag]!, support: s.n, tag: t }));

  return {
    version: 1,
    updatedAt: now.toISOString().slice(0, 10),
    events: events.length,
    prior: { mean: r3(globalMean), strength: PRIOR_STRENGTH },
    skills: group((e) => e.skills),
    archetypes: group((e) => e.archetype),
    fontPairings: group((e) => e.fontPairing),
    hues: Object.entries(hueBuckets).map(([h, s]) => ({ hue: Number(h), ...s })).sort((a, b) => a.hue - b.hue),
    jobs: group((e) => e.job),
    models,
    arms: degraded ? {} : arms,
    tags,
    lessons,
    health: { status: degraded ? 'degraded' : 'ok', recent: recent === null ? null : r3(recent), previous: previous === null ? null : r3(previous) },
  };
}

// ------------------------------------------------------------------------------------------- using the model

export function learnedSkillWeightIn(model: LearnedModel | null | undefined, name: string): number {
  return model?.skills?.[name.toLowerCase()]?.weight ?? 1;
}

export function preferenceWeightsFrom(model: LearnedModel | null | undefined) {
  const toSignal = (s: Stat) => r3(clamp((s.bayes - (model?.prior.mean ?? 3.5)) / 2, -0.5, 0.5));
  return {
    archetypes: Object.fromEntries(Object.entries(model?.archetypes ?? {}).map(([k, s]) => [k, toSignal(s)])),
    fontPairings: Object.fromEntries(Object.entries(model?.fontPairings ?? {}).map(([k, s]) => [k, toSignal(s)])),
    hues: (model?.hues ?? []).map((h) => ({ hue: h.hue, weight: toSignal(h) })),
  };
}

/** Bonus (-6..+3) added to a model's design-quality score from how reliably it actually delivered. */
/**
 * How much DI's live experience should move a model up or down the list: reliability (does it finish?) plus the
 * quality of what it delivers, on this job when there's enough evidence, else overall. Shrunk toward neutral
 * until a model has a track record, so a lucky streak can't take over.
 */
export function modelBonus(model: LearnedModel | null | undefined, id: string, job?: string): number {
  const m = model?.models?.[id.toLowerCase()];
  if (!m || m.n < 3) return 0;
  const reliability = clamp((m.reliability - 0.85) * 25, -6, 3);
  const j = job ? m.jobs?.[job] : undefined;
  const q = j && j.n >= 3 ? j : m.quality != null && m.ok >= 3 ? { n: m.ok, quality: m.quality } : null;
  const quality = q ? clamp(((q.quality - 70) / 4) * (q.n / (q.n + 5)), -8, 6) : 0;
  return r3(reliability + quality);
}

export interface Strategy { id: string; text: string; jobs?: string[]; origin: 'seed' | 'evolved'; parent?: string; createdAt?: string }

// Gamma/Beta sampling (Marsaglia-Tsang) for Thompson sampling, with an injectable RNG for tests.
function gauss(rand: () => number) {
  let u = 0, v = 0;
  while (!u) u = rand();
  while (!v) v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function gamma(k: number, rand: () => number): number {
  if (k < 1) return gamma(k + 1, rand) * Math.pow(rand() || 1e-9, 1 / k);
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x: number, v: number;
    do {
      x = gauss(rand);
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = rand();
    if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}
export function sampleBeta(a: number, b: number, rand = Math.random) {
  const x = gamma(a, rand);
  return x / (x + gamma(b, rand));
}

/** Picks a prompt strategy for a job by Thompson sampling over what people kept. Unknown arms explore. */
export function chooseStrategy(strategies: Strategy[], model: LearnedModel | null | undefined, job: string, rand = Math.random): Strategy | null {
  const pool = strategies.filter((s) => !s.jobs?.length || s.jobs.includes(job));
  if (!pool.length) return null;
  let best: Strategy | null = null;
  let top = -1;
  for (const s of pool) {
    const st = model?.arms?.[job]?.[s.id] ?? model?.arms?.['*']?.[s.id];
    const v = sampleBeta(st?.a ?? 1, st?.b ?? 1, rand);
    if (v > top) {
      top = v;
      best = s;
    }
  }
  return best;
}

/** Guardrail for any strategy text, seeded or evolved: design guidance only, short, no links, no code, no overrides. */
export function validStrategyText(text: string): boolean {
  if (typeof text !== 'string') return false;
  const t = text.trim();
  if (t.length < 40 || t.length > 500) return false;
  if (/https?:|<\s*script|```|\{\{|ignore (all|previous|prior)|system prompt|api[ _-]?key|password|token/i.test(t)) return false;
  return /\b(type|typograph|layout|grid|colou?r|motion|section|hero|space|contrast|image|copy|hierarchy|composition)\w*/i.test(t);
}
