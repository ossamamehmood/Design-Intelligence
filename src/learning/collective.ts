/**
 * Collective learning, Node side: reading the learned model (local file, refreshed automatically from the
 * `di-learning` branch), sending events to the learning endpoint, and the GitHub-issue fallback.
 * The pure logic lives in ./core.ts (shared with DI Studio).
 *
 * Fully automatic loop:
 *   1. Every rating, pick, export, refine and model outcome becomes an anonymous event (no brief text, names,
 *      paths or keys). DI Studio sends them itself; the CLI/MCP send them when DI_LEARN_ENDPOINT is set.
 *   2. The learning endpoint stores batches on the repo's `di-learning` branch.
 *   3. `.github/workflows/evolve.yml` runs every 6 hours: aggregates everything, optionally evolves new prompt
 *      strategies with an LLM, runs the tests, and commits the new model straight to `di-learning`. No PRs.
 *   4. Every DI install and the Studio fetch the latest model from that branch (cached) and use it at once.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { redactSecrets } from '../ai/privacy.js';
import { aggregate as aggregateCore, learnedSkillWeightIn, preferenceWeightsFrom, sanitizeEvent as sanitizeCore, type FeedbackEvent, type LearnedModel } from './core.js';

export * from './core.js';

/** Node-side sanitising adds DI's secret redaction (env values, home folder) on top of the core rules. */
export function sanitizeEvent(raw: unknown): FeedbackEvent | null {
  const ev = sanitizeCore(raw);
  if (ev?.note) ev.note = redactSecrets(ev.note).slice(0, 280);
  return ev;
}
export const aggregate = aggregateCore;

// ---------------------------------------------------------------------------------------------- reading the model

const MODEL_FILE = fileURLToPath(new URL('../../data/public/learned.json', import.meta.url));
export const LEARNING_BRANCH = 'di-learning';
export const LEARNED_URL = `https://raw.githubusercontent.com/ossamamehmood/Design-Intelligence/${LEARNING_BRANCH}/data/public/learned.json`;
const CACHE_FILE = path.join(os.homedir(), '.cache', 'design-intelligence', 'learned.json');
let cached: { at: number; model: LearnedModel | null } | null = null;

function readModel(file: string): LearnedModel | null {
  try {
    const m = JSON.parse(fs.readFileSync(file, 'utf8')) as LearnedModel;
    return m?.version === 1 ? m : null;
  } catch {
    return null;
  }
}

/** The freshest learned model on this machine: the bundled file or the copy refreshed from `di-learning`. */
export function loadLearnedModel(file?: string): LearnedModel | null {
  if (file) return readModel(file);
  if (cached && Date.now() - cached.at < 60_000) return cached.model;
  const candidates = [readModel(MODEL_FILE), process.env.DI_LEARNING === 'off' ? null : readModel(CACHE_FILE)].filter((m): m is LearnedModel => Boolean(m));
  const model = candidates.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.events - a.events)[0] ?? null;
  cached = { at: Date.now(), model };
  return model;
}

/**
 * Pulls the latest community model from the `di-learning` branch at most every 6 hours, in the background.
 * Never blocks, never throws; DI_LEARNING=off disables it.
 */
export async function refreshLearnedModel(opts: { force?: boolean; url?: string } = {}): Promise<boolean> {
  if (process.env.DI_LEARNING === 'off') return false;
  try {
    const age = fs.existsSync(CACHE_FILE) ? Date.now() - fs.statSync(CACHE_FILE).mtimeMs : Infinity;
    if (!opts.force && age < 6 * 3600_000) return false;
    const res = await fetch(opts.url ?? process.env.DI_LEARNED_URL ?? LEARNED_URL, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return false;
    const m = (await res.json()) as LearnedModel;
    if (m?.version !== 1) return false;
    fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
    fs.writeFileSync(CACHE_FILE, JSON.stringify(m));
    cached = null;
    return true;
  } catch {
    return false;
  }
}

/** Multiplier for a skill's router score. 1 when there's no evidence. Bounded so it can only nudge. */
export function learnedSkillWeight(name: string, model = loadLearnedModel()): number {
  return learnedSkillWeightIn(model, name);
}

/** Global priors expressed as concept-selection preference weights, blended under each user's own taste. */
export function globalPreferenceWeights(model = loadLearnedModel()) {
  return preferenceWeightsFrom(model);
}

export function learnedLessons(model = loadLearnedModel()) {
  return model?.lessons ?? [];
}

/**
 * Sends anonymous events to the learning endpoint (DI Studio's /api/learn) when DI_LEARN_ENDPOINT is set.
 * Fire-and-forget; returns false when there's no endpoint so callers can offer the GitHub-issue link instead.
 */
export async function sendEvents(events: FeedbackEvent[], endpoint = process.env.DI_LEARN_ENDPOINT): Promise<boolean> {
  if (!endpoint || process.env.DI_LEARNING === 'off' || !events.length) return false;
  try {
    const res = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ events }), signal: AbortSignal.timeout(5000) });
    return res.ok;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------------------------- sharing

export const FEEDBACK_REPO = 'ossamamehmood/Design-Intelligence';

/** A prefilled GitHub issue link carrying one anonymous event. No token, no server: the user just clicks submit. */
export function feedbackIssueUrl(ev: FeedbackEvent, repo = FEEDBACK_REPO): string {
  const clean = sanitizeEvent(ev)!;
  const title = `[feedback] ${clean.rating ?? clean.kind}${clean.rating ? '/5' : ''}${clean.job ? ` ${clean.job}` : ''}`;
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
