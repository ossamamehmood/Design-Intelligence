/**
 * Where DI Studio's anonymous learning events go: one JSONL file per batch on the repo's `di-learning` branch,
 * written with the GitHub contents API. Set DI_LEARN_GITHUB_TOKEN (a fine-grained token with Contents: read and
 * write on this repo only) in Vercel. Without it, events are dropped and the Studio still works.
 */
import crypto from 'node:crypto';
import type { FeedbackEvent } from './engine/learning';

const REPO = process.env.DI_LEARN_REPO ?? 'ossamamehmood/Design-Intelligence';
const BRANCH = process.env.DI_LEARN_BRANCH ?? 'di-learning';
const API = (process.env.DI_LEARN_API ?? 'https://api.github.com').replace(/\/$/, '');

export const learningEnabled = () => Boolean(process.env.DI_LEARN_GITHUB_TOKEN) && process.env.DI_LEARNING !== 'off';

const gh = (token: string) => ({ authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'di-studio', 'x-github-api-version': '2022-11-28' });

/**
 * Every stored batch is a commit, and Vercel builds every commit it sees. A one-line vercel.json on the learning
 * branch turns that off, so learning never uses up the site's daily deploy allowance. Checked once per server.
 */
const NO_DEPLOY = 'apps/studio/vercel.json';
let noDeploy: Promise<void> | null = null;
export function ensureNoDeploy(token: string): Promise<void> {
  noDeploy ??= (async () => {
    const url = `${API}/repos/${REPO}/contents/${NO_DEPLOY}`;
    const has = await fetch(`${url}?ref=${encodeURIComponent(BRANCH)}`, { headers: gh(token), signal: AbortSignal.timeout(5000) });
    if (has.status !== 404) return;
    const content = Buffer.from('{ "git": { "deploymentEnabled": false } }\n').toString('base64');
    await fetch(url, { method: 'PUT', headers: gh(token), body: JSON.stringify({ message: 'Keep Vercel from building the learning branch', content, branch: BRANCH }), signal: AbortSignal.timeout(8000) });
  })().catch(() => {
    noDeploy = null; // try again with the next batch
  });
  return noDeploy;
}

export async function storeEvents(events: FeedbackEvent[]): Promise<boolean> {
  const token = process.env.DI_LEARN_GITHUB_TOKEN;
  if (!token || !events.length || process.env.DI_LEARNING === 'off') return false;
  await ensureNoDeploy(token);
  const now = new Date();
  const day = now.toISOString().slice(0, 10).replace(/-/g, '/');
  const file = `events/${day}/${now.getTime()}-${crypto.randomBytes(4).toString('hex')}.jsonl`;
  const content = Buffer.from(events.map((e) => JSON.stringify(e)).join('\n') + '\n').toString('base64');
  try {
    const res = await fetch(`${API}/repos/${REPO}/contents/${file}`, {
      method: 'PUT',
      headers: gh(token),
      body: JSON.stringify({ message: `learn: ${events.length} event${events.length > 1 ? 's' : ''}`, content, branch: BRANCH }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      lastError = `${res.status} ${(await res.text().catch(() => '')).slice(0, 120)}`;
      console.warn(`[di-learn] storing ${events.length} event(s) failed: ${lastError}`);
    } else lastError = null;
    return res.ok;
  } catch (e) {
    lastError = (e as Error).message.slice(0, 120);
    console.warn(`[di-learn] storing events failed: ${lastError}`);
    return false;
  }
}

let lastError: string | null = null;
let health: { at: number; status: string } | null = null;

/**
 * Can the store write right now? Checks the token against the learning branch (read-only call, cached 10 minutes).
 * Says only "ok", "no-token", "auth" (token rejected), "forbidden" (no write access), "missing-branch" or "error".
 */
export async function storeHealth(): Promise<{ status: string; lastError: string | null }> {
  const token = process.env.DI_LEARN_GITHUB_TOKEN;
  if (!token) return { status: 'no-token', lastError };
  if (health && Date.now() - health.at < 600_000) return { status: health.status, lastError };
  let status = 'error';
  try {
    const res = await fetch(`${API}/repos/${REPO}`, { headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'di-studio' }, signal: AbortSignal.timeout(5000) });
    if (res.status === 401) status = 'auth';
    else if (!res.ok) status = res.status === 404 ? 'forbidden' : `http-${res.status}`;
    else {
      const repo = (await res.json()) as { permissions?: { push?: boolean } };
      if (repo.permissions && !repo.permissions.push) status = 'forbidden';
      else {
        const b = await fetch(`${API}/repos/${REPO}/branches/${BRANCH}`, { headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'di-studio' }, signal: AbortSignal.timeout(5000) });
        status = b.ok ? 'ok' : b.status === 404 ? 'missing-branch' : `http-${b.status}`;
      }
    }
  } catch {
    status = 'error';
  }
  health = { at: Date.now(), status };
  return { status, lastError };
}

/** An anonymous, daily-rotating source id (for per-source caps only): no IP or user agent is stored. */
export function sourceId(req: Request): string {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  const ua = req.headers.get('user-agent') ?? '';
  return crypto.createHash('sha256').update(`${ip}|${ua}|${new Date().toISOString().slice(0, 10)}|${process.env.DI_LEARN_SALT ?? 'di'}`).digest('hex').slice(0, 16);
}

const hits = new Map<string, number[]>();
/** Best-effort per-source rate limit (per server instance): 12 batches a minute. */
export function allow(sid: string): boolean {
  const now = Date.now();
  const recent = (hits.get(sid) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 12) return false;
  recent.push(now);
  hits.set(sid, recent);
  if (hits.size > 5000) hits.clear();
  return true;
}
