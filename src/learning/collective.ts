/**
 * Collective learning: DI improves from every user's ratings, not just yours.
 *
 * The loop (no server needed; GitHub is the backend until the Studio runs on Vercel):
 *   1. A rating anywhere (CLI, MCP, Studio) becomes an anonymous FeedbackEvent. Nothing personal: no brief text,
 *      no names, no paths. Notes are redacted and capped. Sharing is opt-in (DI_SHARE_FEEDBACK=1 or a Studio toggle).
 *   2. Shared events arrive as GitHub issues (label `di-feedback`, made from a prefilled link, no token needed) or,
 *      later, from the Studio's API. `.github/workflows/evolve.yml` harvests them weekly into data/feedback/*.jsonl.
 *   3. `aggregate()` turns all events into data/public/learned.json: Bayesian skill weights, archetype/font/hue
 *      priors, tag statistics and lessons. Spam-resistant: schema-validated, per-source caps, Bayesian shrinkage,
 *      bounded weights (0.75x-1.3x) so no crowd can push DI off its verified system.
 *   4. The evolve workflow runs the tests and opens a PR. The owner merges. Every install picks it up on update:
 *      the router multiplies skill scores by learned weights, concept selection blends the global priors with each
 *      user's own taste, and lessons are injected as rules (see skills/di-learning/LESSONS.md).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { redactSecrets } from '../ai/privacy.js';

export const TAGS = {
  // Positive
  'great-type': 'Typography felt intentional',
  'great-color': 'Colour felt ownable',
  'great-layout': 'Layout felt authored',
  'great-motion': 'Motion felt crafted',
  'on-brand': 'Matched the brand brief',
  // Negative
  'too-generic': 'Looks like a template or AI default',
  'weak-type': 'Type hierarchy weak or fonts bland',
  'bad-color': 'Colours clash or feel off-brand',
  'cramped': 'Too dense or tight',
  'too-empty': 'Too sparse, lacks substance',
  'repetitive': 'Sections repeat the same pattern',
  'too-much-motion': 'Motion distracting',
  'broken-mobile': 'Breaks on phones',
  'low-contrast': 'Hard to read',
  'ignored-brief': 'Did not follow the request',
  'bad-copy': 'Copy generic or clichéd',
} as const;
export type FeedbackTag = keyof typeof TAGS;

/** What each negative tag teaches when it recurs on low ratings. Lessons become rules in every skill plan. */
const LESSON_FOR: Partial<Record<FeedbackTag, { topic: string; rule: string }>> = {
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

export interface FeedbackEvent {
  v: 1;
  ts: string; // ISO date (day precision is enough)
  source: 'cli' | 'mcp' | 'studio' | 'issue';
  rating: number; // 1..5
  job?: string; // landing-page, brand-identity, poster…
  archetype?: string;
  fontPairing?: string;
  hue?: number;
  skills?: string[];
  model?: string; // provider/model family, never a key
  qa?: number; // 0..100
  tags?: FeedbackTag[];
  note?: string; // ≤ 280 chars, redacted
  sid?: string; // anonymous source id (hash), used only for per-source caps
}

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const SLUG = /^[a-z0-9][a-z0-9._/-]{0,79}$/i;

/** Strict validation + anonymisation. Returns null for anything malformed (silently dropped by the aggregator). */
export function sanitizeEvent(raw: unknown): FeedbackEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const rating = Number(r.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return null;
  const source = ['cli', 'mcp', 'studio', 'issue'].includes(String(r.source)) ? (r.source as FeedbackEvent['source']) : 'issue';
  const ts = typeof r.ts === 'string' && !Number.isNaN(Date.parse(r.ts)) ? new Date(r.ts).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
  const slug = (v: unknown) => (typeof v === 'string' && SLUG.test(v) ? v.toLowerCase() : undefined);
  const ev: FeedbackEvent = { v: 1, ts, source, rating };
  if (slug(r.job)) ev.job = slug(r.job);
  if (slug(r.archetype)) ev.archetype = slug(r.archetype);
  if (slug(r.fontPairing)) ev.fontPairing = slug(r.fontPairing);
  if (typeof r.hue === 'number' && Number.isFinite(r.hue)) ev.hue = Math.round(((r.hue % 360) + 360) % 360);
  if (Array.isArray(r.skills)) ev.skills = [...new Set(r.skills.map(slug).filter((s): s is string => Boolean(s)))].slice(0, 12);
  if (slug(r.model)) ev.model = slug(r.model);
  if (typeof r.qa === 'number' && Number.isFinite(r.qa)) ev.qa = Math.round(clamp(r.qa, 0, 100));
  if (Array.isArray(r.tags)) ev.tags = [...new Set(r.tags.filter((t): t is FeedbackTag => typeof t === 'string' && t in TAGS))];
  if (typeof r.note === 'string' && r.note.trim()) {
    ev.note = redactSecrets(r.note)
      .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]')
      .replace(/https?:\/\/\S+/g, '[link]')
      .replace(/(\/Users\/|\/home\/|[A-Z]:\\Users\\)\S*/g, '[path]')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 280);
  }
  if (typeof r.sid === 'string' && /^[a-f0-9]{8,64}$/.test(r.sid)) ev.sid = r.sid.slice(0, 16);
  return ev;
}

export interface Stat { n: number; mean: number; bayes: number; weight: number }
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
  models: Record<string, Stat>;
  tags: Record<string, { n: number; lowShare: number }>;
  lessons: Array<{ topic: string; rule: string; support: number; tag: string }>;
}

const PRIOR_STRENGTH = 8; // pseudo-ratings at the global mean; a skill needs real evidence to move
const MIN_WEIGHT = 0.75;
const MAX_WEIGHT = 1.3;
const PER_SOURCE_CAP = 25; // events per anonymous source per aggregation window

function stats(values: number[], globalMean: number): Stat {
  const n = values.length;
  const mean = n ? values.reduce((a, b) => a + b, 0) / n : globalMean;
  // Trim one extreme each side once there's enough data: one angry or one fake-perfect rating can't dominate.
  const sorted = [...values].sort((a, b) => a - b);
  const trimmed = n >= 6 ? sorted.slice(1, -1) : sorted;
  const tSum = trimmed.reduce((a, b) => a + b, 0);
  const bayes = (PRIOR_STRENGTH * globalMean + tSum) / (PRIOR_STRENGTH + trimmed.length);
  const weight = clamp(1 + (bayes - globalMean) / 4, MIN_WEIGHT, MAX_WEIGHT);
  const r = (x: number) => Number(x.toFixed(3));
  return { n, mean: r(mean), bayes: r(bayes), weight: r(weight) };
}

export function aggregate(rawEvents: unknown[], now = new Date()): LearnedModel {
  const perSource = new Map<string, number>();
  const events: FeedbackEvent[] = [];
  for (const raw of rawEvents) {
    const ev = sanitizeEvent(raw);
    if (!ev) continue;
    const key = ev.sid ?? `anon-${ev.source}`;
    const count = perSource.get(key) ?? 0;
    if (ev.sid && count >= PER_SOURCE_CAP) continue;
    perSource.set(key, count + 1);
    events.push(ev);
  }
  const globalMean = events.length ? events.reduce((a, e) => a + e.rating, 0) / events.length : 3.5;
  const group = (key: (e: FeedbackEvent) => string[] | string | undefined) => {
    const m = new Map<string, number[]>();
    for (const e of events) {
      const k = key(e);
      for (const kk of Array.isArray(k) ? k : k ? [k] : []) m.set(kk, [...(m.get(kk) ?? []), e.rating]);
    }
    return Object.fromEntries([...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, stats(v, globalMean)]));
  };
  const hueBuckets = group((e) => (typeof e.hue === 'number' ? String(Math.round(e.hue / 30) * 30 % 360) : undefined));
  const tags: LearnedModel['tags'] = {};
  for (const t of Object.keys(TAGS)) {
    const withTag = events.filter((e) => e.tags?.includes(t as FeedbackTag));
    if (withTag.length) tags[t] = { n: withTag.length, lowShare: Number((withTag.filter((e) => e.rating <= 2).length / withTag.length).toFixed(3)) };
  }
  const lessons = Object.entries(tags)
    .filter(([t, s]) => LESSON_FOR[t as FeedbackTag] && s.n >= 3 && s.lowShare >= 0.5)
    .sort((a, b) => b[1].n - a[1].n)
    .map(([t, s]) => ({ ...LESSON_FOR[t as FeedbackTag]!, support: s.n, tag: t }));
  return {
    version: 1,
    updatedAt: now.toISOString().slice(0, 10),
    events: events.length,
    prior: { mean: Number(globalMean.toFixed(3)), strength: PRIOR_STRENGTH },
    skills: group((e) => e.skills),
    archetypes: group((e) => e.archetype),
    fontPairings: group((e) => e.fontPairing),
    hues: Object.entries(hueBuckets).map(([h, s]) => ({ hue: Number(h), ...s })).sort((a, b) => a.hue - b.hue),
    jobs: group((e) => e.job),
    models: group((e) => e.model),
    tags,
    lessons,
  };
}

// ---------------------------------------------------------------------------------------------- reading the model

const MODEL_FILE = fileURLToPath(new URL('../../data/public/learned.json', import.meta.url));
let cached: { at: number; model: LearnedModel | null } | null = null;

export function loadLearnedModel(file = MODEL_FILE): LearnedModel | null {
  if (cached && Date.now() - cached.at < 60_000 && file === MODEL_FILE) return cached.model;
  let model: LearnedModel | null = null;
  try {
    model = JSON.parse(fs.readFileSync(file, 'utf8')) as LearnedModel;
    if (model?.version !== 1) model = null;
  } catch {
    model = null;
  }
  if (file === MODEL_FILE) cached = { at: Date.now(), model };
  return model;
}

/** Multiplier for a skill's router score. 1 when there's no evidence. Bounded so it can only nudge. */
export function learnedSkillWeight(name: string, model = loadLearnedModel()): number {
  return model?.skills[name.toLowerCase()]?.weight ?? 1;
}

/** Global priors expressed as concept-selection preference weights (-1..1), blended under each user's own taste. */
export function globalPreferenceWeights(model = loadLearnedModel()) {
  const toSignal = (s: Stat) => Number(clamp((s.bayes - (model?.prior.mean ?? 3.5)) / 2, -0.5, 0.5).toFixed(3));
  return {
    archetypes: Object.fromEntries(Object.entries(model?.archetypes ?? {}).map(([k, s]) => [k, toSignal(s)])),
    fontPairings: Object.fromEntries(Object.entries(model?.fontPairings ?? {}).map(([k, s]) => [k, toSignal(s)])),
    hues: (model?.hues ?? []).map((h) => ({ hue: h.hue, weight: toSignal(h) })),
  };
}

export function learnedLessons(model = loadLearnedModel()) {
  return model?.lessons ?? [];
}

// ---------------------------------------------------------------------------------------------- sharing

export const FEEDBACK_REPO = 'ossamamehmood/Design-Intelligence';

/** A prefilled GitHub issue link carrying one anonymous event. No token, no server: the user just clicks submit. */
export function feedbackIssueUrl(ev: FeedbackEvent, repo = FEEDBACK_REPO): string {
  const clean = sanitizeEvent(ev)!;
  const title = `[feedback] ${clean.rating}/5${clean.job ? ` ${clean.job}` : ''}`;
  const body = [
    'Thanks for helping DI learn. This issue only contains the anonymous data below. Edit or delete anything before submitting.',
    '',
    '```di-feedback',
    JSON.stringify(clean),
    '```',
  ].join('\n');
  const q = new URLSearchParams({ title, body, labels: 'di-feedback' });
  return `https://github.com/${repo}/issues/new?${q.toString()}`;
}

/** Pull every ```di-feedback``` JSON block out of an issue body. */
export function parseIssueEvents(body: string): FeedbackEvent[] {
  const out: FeedbackEvent[] = [];
  for (const m of body.matchAll(/```di-feedback\s*\n([\s\S]*?)```/g)) {
    try {
      const ev = sanitizeEvent({ ...JSON.parse(m[1]), source: 'issue' });
      if (ev) out.push(ev);
    } catch {
      /* malformed block: ignored */
    }
  }
  return out.slice(0, 1); // one rating per issue
}

export function readFeedbackDir(dir: string): unknown[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.jsonl'))
    .sort()
    .flatMap((f) =>
      fs
        .readFileSync(path.join(dir, f), 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => {
          try {
            return JSON.parse(line);
          } catch {
            return null;
          }
        })
    );
}
