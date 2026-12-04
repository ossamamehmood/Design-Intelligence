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

export async function storeEvents(events: FeedbackEvent[]): Promise<boolean> {
  const token = process.env.DI_LEARN_GITHUB_TOKEN;
  if (!token || !events.length || process.env.DI_LEARNING === 'off') return false;
  const now = new Date();
  const day = now.toISOString().slice(0, 10).replace(/-/g, '/');
  const file = `events/${day}/${now.getTime()}-${crypto.randomBytes(4).toString('hex')}.jsonl`;
  const content = Buffer.from(events.map((e) => JSON.stringify(e)).join('\n') + '\n').toString('base64');
  try {
    const res = await fetch(`${API}/repos/${REPO}/contents/${file}`, {
      method: 'PUT',
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'di-studio', 'x-github-api-version': '2022-11-28' },
      body: JSON.stringify({ message: `learn: ${events.length} event${events.length > 1 ? 's' : ''}`, content, branch: BRANCH }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch {
    return false;
  }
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
