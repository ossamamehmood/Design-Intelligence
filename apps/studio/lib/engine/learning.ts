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
 *   - a health check that rolls strategy statistics and the design memory back to the last good model if
 *     satisfaction drops sharply (a circuit breaker);
 *   - a design memory: content-free blueprints (section order and craft techniques, never text) of the designs
 *     that scored best on DI's own checks, the visual critic and what people exported. It is elitist (a blueprint
 *     only enters by beating what is there), tracks how designs that used each blueprint turned out, and drops
 *     any blueprint that measurably makes designs worse. Whether blueprints are used at all is itself tested
 *     against designs made without one, so the memory only steers as much as it has earned.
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

export type EventKind = 'rating' | 'pick' | 'export' | 'refine' | 'model' | 'critic' | 'exemplar';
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
  did?: string; // a design's random id (12 hex), so later signals about it (critic, export, rating) find it
  bpid?: string; // model events: the blueprint the design was given (its did), or "off" when it had none
  bp?: Blueprint; // exemplar events (server only): the design's structure, in DI's fixed vocabulary
}

/** Section roles and craft techniques a blueprint may name. Nothing outside these lists is ever stored. */
export const BP_SECTIONS = ['header', 'hero', 'logos', 'features', 'benefits', 'product', 'steps', 'stats', 'testimonial', 'pricing', 'faq', 'gallery', 'team', 'story', 'cta', 'contact', 'footer', 'kpi', 'chart', 'table', 'sidebar', 'cover', 'slide', 'section'] as const;
export const BP_FEATURES = ['grid', 'bento', 'clamp-type', 'full-bleed', 'svg-art', 'photos', 'motion', 'scroll-reveal', 'glass', 'gradient', 'sticky-nav', 'tabular-nums', 'mono-labels', 'marquee', 'split-hero', 'big-number', 'dark', 'light'] as const;
export interface Blueprint { s: string[]; f: string[] }
const isHex = (v: unknown, n = 12): v is string => typeof v === 'string' && new RegExp(`^[a-f0-9]{${n}}$`).test(v);

/** One remembered design: how it was built (never what it said) and how well it did. */
export interface Exemplar {
  id: string; // the design's did
  job: string;
  archetype?: string;
  fontPairing?: string;
  model?: string;
  s: string[];
  f: string[];
  qa: number; // DI's automatic score when it was made
  vq?: number; // mean visual critic score, when the critic saw it
  exports: number;
  score: number; // the ranking score: quality, critic, exports and ratings
  uses: number; // later designs that were given this blueprint
  useMean: number | null; // their mean automatic score
  at: string;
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
  const kind: EventKind = ['rating', 'pick', 'export', 'refine', 'model', 'critic', 'exemplar'].includes(String(r.kind)) ? (r.kind as EventKind) : 'rating';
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
  if (isHex(r.did)) ev.did = r.did;
  if (kind === 'model' && (isHex(r.bpid) || r.bpid === 'off')) ev.bpid = r.bpid as string;
  if (kind === 'exemplar') {
    // Only DI's own server writes design memories, and only in its fixed vocabulary.
    if (source !== 'server' || !ev.did || !ev.job || typeof ev.qa !== 'number') return null;
    const b = (r.bp ?? {}) as { s?: unknown; f?: unknown };
    const s = (Array.isArray(b.s) ? b.s : []).filter((x): x is string => (BP_SECTIONS as readonly string[]).includes(x as string)).slice(0, 16);
    const f = [...new Set((Array.isArray(b.f) ? b.f : []).filter((x): x is string => (BP_FEATURES as readonly string[]).includes(x as string)))];
    if (s.length < 1) return null;
    ev.bp = { s, f };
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
  /** The design memory, per job, best first. */
  exemplars?: Record<string, Exemplar[]>;
  /** Blueprints on vs off: whether giving a design a blueprint has made designs better, and how often to use one. */
  blueprint?: { on: ArmStat; off: ArmStat; p: number };
  /** Blueprints dropped because designs that used them did worse: they never come back. */
  retired?: string[];
}

const PRIOR_STRENGTH = 8;
// One person's rating, pick or export counts as much as this many automatic scores.
const HUMAN_WEIGHT = 3;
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
  // A refine is not a verdict: people polish designs they are keeping. Counting it as a low score used to
  // penalise whatever was used most. What a refine asks to fix can still become a lesson (see `tags`).
  return null;
}
/** Bandit reward: 1 = success, 0 = failure, in between for automatic scores, null = no signal. */
function rewardOf(e: FeedbackEvent): number | null {
  if (e.kind === 'rating') return (e.rating ?? 3) >= 4 ? 1 : (e.rating ?? 3) <= 2 ? 0 : null;
  if (e.kind === 'pick' || e.kind === 'export') return 1;
  // The visual critic rewards strategies on its own, so they improve between human ratings.
  if (e.kind === 'critic') return (e.vq ?? 6) >= 8 ? 1 : (e.vq ?? 6) <= 5 ? 0 : null;
  // Every finished design is scored by DI on the server. Graded, because almost every design clears a pass mark:
  // 70 or less is a loss and 100 a full win, so a strategy that scores 98 is told apart from one that scores 86.
  if (e.kind === 'model' && e.outcome === 'ok' && typeof e.qa === 'number') return clamp((e.qa - 70) / 30, 0, 1);
  return null;
}

const MEMORY_PER_JOB = 8;
const MIN_QA = 85; // a design must score at least this on DI's own checks to be remembered
const MIN_VQ = 7; // and, when the critic saw it, at least this
/** "A hero and nothing else" teaches a model nothing (and crowds out better advice). */
const substantial = (b: Blueprint) => b.s.length + b.f.length >= 3;
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/**
 * The design memory. Candidates are the server's exemplar events (designs that scored MIN_QA or more), joined with
 * everything people and the critic later said about the same design. The archive is elitist: it merges with the
 * previous memory and keeps the best per job (and the best per direction, for variety), so a weak design can
 * never push out a strong one. A blueprint that later designs used and did measurably worse with than designs
 * made without one is retired for good.
 */
function buildMemory(events: FeedbackEvent[], previous: LearnedModel | null | undefined, frozen: boolean) {
  const by = (kind: EventKind) => {
    const m = new Map<string, FeedbackEvent[]>();
    for (const e of events) if (e.kind === kind && e.did) m.set(e.did, [...(m.get(e.did) ?? []), e]);
    return m;
  };
  const critics = by('critic');
  const exports = by('export');
  const ratings = by('rating');
  const picks = by('pick');
  // How designs did with each blueprint, and without one (per job).
  const uses = new Map<string, number[]>();
  const off = new Map<string, number[]>();
  const on: number[] = [];
  const onByJob = new Map<string, number[]>();
  const offAll: number[] = [];
  for (const e of events) {
    if (e.kind !== 'model' || e.outcome !== 'ok' || typeof e.qa !== 'number' || !e.bpid) continue;
    if (e.bpid === 'off') {
      off.set(e.job ?? '*', [...(off.get(e.job ?? '*') ?? []), e.qa]);
      offAll.push(e.qa);
    } else {
      uses.set(e.bpid, [...(uses.get(e.bpid) ?? []), e.qa]);
      on.push(e.qa);
      onByJob.set(e.job ?? '*', [...(onByJob.get(e.job ?? '*') ?? []), e.qa]);
    }
  }
  const retired = new Set(previous?.retired ?? []);
  const fresh: Exemplar[] = [];
  const failed = new Set<string>(); // remembered before, but the critic or a person has since judged it weak
  for (const e of events) {
    if (e.kind !== 'exemplar' || !e.did || !e.bp || !e.job || (e.qa ?? 0) < MIN_QA || !substantial(e.bp)) continue;
    const vq = mean((critics.get(e.did) ?? []).map((c) => c.vq!).filter(Boolean));
    const rt = mean((ratings.get(e.did) ?? []).map((r) => r.rating!));
    if ((vq !== null && vq < MIN_VQ) || (rt !== null && rt <= 2)) {
      failed.add(e.did);
      continue;
    }
    const ex = Math.min(3, (exports.get(e.did) ?? []).length);
    const qa = e.qa!;
    const u = uses.get(e.did) ?? [];
    const score = qa * 0.5 + (vq !== null ? vq * 10 : qa * 0.9) * 0.5 + ex * 4 + (rt !== null ? (rt - 3) * 8 : 0) + Math.min(2, (picks.get(e.did) ?? []).length) * 2;
    fresh.push({ id: e.did, job: e.job, archetype: e.archetype, fontPairing: e.fontPairing, model: e.model, s: e.bp.s, f: e.bp.f, qa, ...(vq !== null ? { vq: r3(vq) } : {}), exports: ex, score: r3(score), uses: u.length, useMean: u.length ? r3(mean(u)!) : null, at: e.ts });
  }
  const pool = new Map<string, Exemplar>();
  for (const list of Object.values(previous?.exemplars ?? {})) for (const x of list) if (substantial(x)) pool.set(x.id, x);
  if (!frozen) for (const x of fresh) pool.set(x.id, x); // fresh joins replace the stored copy
  for (const id of failed) pool.delete(id);
  // Utility: a blueprint used 6+ times whose designs score 5+ points below designs made without one goes.
  for (const x of pool.values()) {
    const base = mean(off.get(x.job) ?? []) ?? mean(offAll);
    if (x.uses >= 6 && x.useMean !== null && base !== null && x.useMean < base - 5) retired.add(x.id);
  }
  const exemplars: Record<string, Exemplar[]> = {};
  const jobs = new Set([...pool.values()].map((x) => x.job));
  for (const job of jobs) {
    const ranked = [...pool.values()].filter((x) => x.job === job && !retired.has(x.id)).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
    // One copy of each structure, then the best few overall plus the best of each direction, for variety.
    const seen = new Set<string>();
    const unique = ranked.filter((x) => {
      const k = `${x.s.join('>')}|${[...x.f].sort().join(',')}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    const keep: Exemplar[] = unique.slice(0, 3);
    for (const x of unique) if (keep.length < MEMORY_PER_JOB && !keep.includes(x) && !keep.some((k) => k.archetype === x.archetype)) keep.push(x);
    if (keep.length) exemplars[job] = keep.sort((a, b) => b.score - a.score);
  }
  // Blueprints on vs off, as a two-armed test: the memory is used as often as it has earned (never always, never
  // never, so the test keeps running and the memory can win its place back).
  const arm = (xs: number[]): ArmStat => {
    const a = 1 + xs.filter((q) => q >= MIN_QA).length;
    const b = 1 + xs.filter((q) => q < 70).length;
    return { n: xs.length, a, b, mean: r3(a / (a + b)) };
  };
  const onJobs = new Set([...onByJob.keys()].filter((j) => off.has(j)));
  const onS = arm(onJobs.size ? [...onJobs].filter((j) => off.has(j)).flatMap((j) => onByJob.get(j)!) : on);
  // Compared on the same formats, so an easy format on one side can't decide it.
  const offS = arm(onJobs.size ? [...onJobs].flatMap((j) => off.get(j) ?? []) : offAll);
  const p = onS.n >= 20 && offS.n >= 20 ? (onS.mean >= offS.mean ? 0.8 : 0.2) : 0.5;
  return { exemplars, blueprint: { on: onS, off: offS, p }, retired: [...retired].slice(-200) };
}

export function aggregate(rawEvents: unknown[], now = new Date(), last?: LearnedModel | null): LearnedModel {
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
  const bump = (job: string, arm: string, reward: number, weight = HUMAN_WEIGHT) => {
    const s = ((arms[job] ??= {})[arm] ??= { n: 0, a: 1, b: 1, mean: 0.5 });
    s.n++;
    s.a = r3(s.a + reward * weight);
    s.b = r3(s.b + (1 - reward) * weight);
    s.mean = r3(s.a / (s.a + s.b));
  };
  for (const e of events) {
    const rw = rewardOf(e);
    if (rw !== null && e.arm) {
      const weight = e.kind === 'model' || e.kind === 'critic' ? 1 : HUMAN_WEIGHT;
      bump(e.job ?? '*', e.arm, rw, weight);
      bump('*', e.arm, rw, weight);
    }
    if (e.kind === 'pick')
      for (const r of e.rejected ?? [])
        if (r.arm) {
          bump(e.job ?? '*', r.arm, 0);
          bump('*', r.arm, 0);
        }
  }

  // Circuit breaker: the last 7 days against the 7 before, or against up to 60 days before when that week was too
  // quiet to judge (otherwise a low-traffic week would switch the guard off).
  const day = (s: string) => (now.getTime() - Date.parse(s)) / 86_400_000;
  const rate = (from: number, to: number) => {
    const xs = events.filter((e) => day(e.ts) >= from && day(e.ts) < to).map(rewardOf).filter((x): x is number => x !== null);
    return xs.length >= 30 ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  };
  const recent = rate(0, 7);
  const previousRate = rate(7, 14) ?? rate(7, 60);
  const degraded = recent !== null && previousRate !== null && previousRate - recent > 0.15;

  const tags: LearnedModel['tags'] = {};
  for (const t of Object.keys(TAGS)) {
    const withTag = events.filter((e) => e.tags?.includes(t as FeedbackTag));
    const rated = withTag.filter((e) => e.kind !== 'refine');
    if (withTag.length) tags[t] = { n: withTag.length, lowShare: r3(rated.filter((e) => (e.rating ?? 3) <= 2).length / (rated.length || 1)) };
  }
  // What people ask refine to fix is a complaint too. It becomes a lesson only when it keeps coming up (8+ times
  // and 15% of refines), and drops out again once designs stop needing it.
  const refines = events.filter((e) => e.kind === 'refine');
  const asked = (t: string) => refines.filter((e) => e.tags?.includes(t as FeedbackTag)).length;
  const lessons = Object.entries(tags)
    .map(([t, s]) => ({ t, s, fixes: asked(t) }))
    .filter(({ t, s, fixes }) => LESSON_FOR[t as FeedbackTag] && ((s.n - fixes >= 3 && s.lowShare >= 0.5) || (fixes >= 8 && fixes >= refines.length * 0.15)))
    .sort((a, b) => b.s.n - a.s.n)
    .map(({ t, s }) => ({ ...LESSON_FOR[t as FeedbackTag]!, support: s.n, tag: t }));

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
    // Satisfaction fell sharply: go back to the last good strategy statistics (or to none), and stop adding to
    // the design memory until it recovers.
    arms: degraded ? last?.arms ?? {} : arms,
    tags,
    lessons,
    health: { status: degraded ? 'degraded' : 'ok', recent: recent === null ? null : r3(recent), previous: previousRate === null ? null : r3(previousRate) },
    ...buildMemory(events, last, degraded),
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

// ------------------------------------------------------------------------------------------ the design memory

const SECTION_WORDS: Record<string, string> = {
  header: 'header with nav', hero: 'hero', logos: 'logo or proof strip', features: 'features', benefits: 'benefits', product: 'product close-up', steps: 'how it works (steps)', stats: 'numbers band', testimonial: 'testimonial', pricing: 'pricing', faq: 'FAQ', gallery: 'gallery or work', team: 'team', story: 'story or about', cta: 'closing call to action', contact: 'contact', footer: 'footer', kpi: 'KPI row', chart: 'chart panel', table: 'data table', sidebar: 'sidebar', cover: 'cover', slide: 'slide', section: 'content section',
};
const FEATURE_WORDS: Record<string, string> = {
  grid: 'CSS grid layouts', bento: 'a bento grid with mixed tile sizes', 'clamp-type': 'fluid clamp() type sizes', 'full-bleed': 'at least one full-bleed band', 'svg-art': 'drawn SVG art or diagrams', photos: 'real photography', motion: 'CSS keyframe motion', 'scroll-reveal': 'reveals on scroll', glass: 'frosted glass surfaces', gradient: 'gradients', 'sticky-nav': 'a sticky header', 'tabular-nums': 'tabular figures for numbers', 'mono-labels': 'mono labels and captions', marquee: 'a moving marquee', 'split-hero': 'a split hero (words beside the visual)', 'big-number': 'one oversized number or word', dark: 'a dark canvas', light: 'a light canvas',
};

const ROLES: Array<[string, RegExp]> = [
  ['footer', /\bfooter\b|site[- ]?foot/],
  ['logos', /logo[- ]?(strip|wall|cloud|row|s\b)|\bclients\b|trusted|partners|\bpress\b|as-seen/],
  ['pricing', /pric|\bplans?\b|\btiers?\b/],
  ['faq', /\bfaq|questions/],
  ['testimonial', /testimonial|\bquotes?\b|reviews?|voices|what (people|customers|clients) say/],
  ['steps', /\bsteps?\b|how[- ]?it[- ]?works|how it works|\bprocess\b|workflow|timeline/],
  ['stats', /\bstats?\b|metrics|numbers|impact|results/],
  ['kpi', /\bkpis?\b|summary-cards|stat-cards/],
  ['chart', /chart|graph|trend/],
  ['table', /\btable\b|ledger|transactions/],
  ['sidebar', /sidebar|side[- ]?nav|\brail\b/],
  ['gallery', /gallery|portfolio|\bwork\b|projects|case-stud/],
  ['team', /\bteam\b|founders|our people/],
  ['product', /product|\bdemo\b|showcase|screens?\b|preview|mockup/],
  ['features', /features?|capabilit|services|what you get/],
  ['benefits', /benefit|\bwhy\b|advantages/],
  ['story', /\babout\b|\bstory\b|mission|manifesto/],
  ['contact', /contact|visit us|location|find us/],
  ['cta', /\bcta\b|sign[- ]?up|get[- ]?started|subscribe|newsletter|\bjoin\b|\bbook\b|download/],
  ['hero', /\bhero\b|masthead|splash|above[- ]?fold/],
];

/**
 * A design's blueprint: its top-level sections as roles and the craft techniques it uses, in DI's fixed
 * vocabulary. The page's words are only matched against that vocabulary to name a section, never kept.
 */
export function blueprintOf(html: string): Blueprint {
  const s: string[] = [];
  const tag = /<(\/?)(section|header|footer|nav|aside|article)\b([^>]*)>/gi;
  let depth = 0;
  let m: RegExpExecArray | null;
  while ((m = tag.exec(html)) && s.length < 16) {
    const [, close, name, attrs] = m;
    const n = name.toLowerCase();
    const boxy = n === 'section' || n === 'article';
    if (close) {
      if (boxy) depth = Math.max(0, depth - 1);
      continue;
    }
    if (boxy) depth++;
    if (depth > (boxy ? 1 : 0)) continue;
    let role: string | undefined;
    if (n === 'footer') role = 'footer';
    else if (n === 'header' || n === 'nav') role = s.includes('header') ? undefined : 'header';
    else if (n === 'aside') role = 'sidebar';
    else {
      const a = attrs.toLowerCase();
      if (/di-slide/.test(a)) role = s.filter((x) => x === 'slide' || x === 'cover').length ? 'slide' : 'cover';
      else {
        const near = html.slice(tag.lastIndex, tag.lastIndex + 1500);
        const heading = (near.match(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i)?.[1] ?? '').replace(/<[^>]+>/g, ' ').toLowerCase();
        const words = `${(a.match(/(class|id|aria-label|data-section|data-role)\s*=\s*"[^"]*"/g) ?? []).join(' ')}`;
        role = ROLES.find(([, re]) => re.test(words))?.[0] ?? ROLES.find(([, re]) => re.test(heading))?.[0];
        if (!role) role = !s.some((x) => x !== 'header') ? 'hero' : 'section';
      }
    }
    if (role && s[s.length - 1] !== role) s.push(role);
  }
  const css = html;
  const f: string[] = [];
  const has = (k: string, re: RegExp) => re.test(css) && f.push(k);
  has('grid', /display\s*:\s*grid/i);
  has('bento', /grid-template-areas|grid-(column|row)\s*:\s*span\s*[2-9]/i);
  has('clamp-type', /font-size\s*:\s*clamp\(/i);
  has('full-bleed', /100vw|full-?bleed/i);
  if ((css.match(/<svg\b/gi) ?? []).length >= 3) f.push('svg-art');
  if ((css.match(/data-di-src=|<img\b/gi) ?? []).length >= 2) f.push('photos');
  has('motion', /@keyframes/i);
  has('scroll-reveal', /IntersectionObserver|animation-timeline|view-timeline/);
  has('glass', /backdrop-filter/i);
  has('gradient', /(linear|radial|conic)-gradient/i);
  has('sticky-nav', /position\s*:\s*sticky/i);
  has('tabular-nums', /tabular-nums/i);
  has('mono-labels', /monospace|JetBrains Mono|IBM Plex Mono|Space Mono|DM Mono|Geist Mono/i);
  has('marquee', /marquee/i);
  has('split-hero', /\.hero[\w-]*\s*\{[^}]*grid-template-columns\s*:\s*[^;]*\s[^;]*;/i);
  has('big-number', /font-size\s*:\s*(clamp\([^;]*\b(1[2-9]|[2-9]\d)vw|(1[6-9]\d|[2-9]\d\d)px)/i);
  return { s, f };
}

/**
 * Picks a remembered blueprint for this job, or null. Used as often as the on/off test says it has earned
 * (half the time until there is evidence); prefers one from the same direction, else one of the best three.
 */
export function pickExemplar(model: LearnedModel | null | undefined, job: string, archetype?: string, rand = Math.random): Exemplar | null {
  const list = model?.exemplars?.[job];
  if (!list?.length) return null;
  if (rand() >= (model?.blueprint?.p ?? 0.5)) return null;
  const same = list.find((x) => archetype && x.archetype === archetype);
  if (same) return same;
  const top = list.slice(0, 3);
  return top[Math.floor(rand() * top.length)] ?? null;
}

/** The blueprint as prompt text: a skeleton to adapt, never content to copy. */
export function blueprintText(ex: Exemplar): string {
  const steps = ex.s.map((x) => SECTION_WORDS[x] ?? x);
  const order = ex.s.every((x) => x === 'slide' || x === 'cover') ? `${ex.s.length} frames` : steps.join(' → ');
  const craft = ex.f.filter((f) => FEATURE_WORDS[f] && f !== 'dark' && f !== 'light').map((f) => FEATURE_WORDS[f]);
  return `One of the best ${ex.job} designs DI has made (scored ${Math.round(ex.qa)}/100${ex.vq ? `, critic ${Math.round(ex.vq * 10) / 10}/10` : ''}) was built like this: ${order}.${craft.length ? ` It used ${craft.join(', ')}.` : ''} Treat it as a proven skeleton: adapt the order and techniques to this brief and direction, drop what doesn't fit, and write all content fresh.`;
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
