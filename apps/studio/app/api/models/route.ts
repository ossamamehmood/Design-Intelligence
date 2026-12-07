/**
 * POST /api/models { key, provider?, baseUrl? } → which provider the key belongs to, whether it works,
 * and its best models for design work, ranked. Ambiguous keys (a bare `sk-…`) are probed in parallel.
 * The key is used for this one request and never stored or logged. A key that works comes back sealed (keySeal.ts):
 * the Studio saves only that and the last three characters. To check a saved key again, send { sealed } instead.
 */
import { candidatesForKey, providerById, rankModels, type Provider } from '@/lib/providers';
import { listModels, ProviderError } from '@/lib/llm';
import { providerUrlOk } from '@/lib/netGuard';
import { sealKey, unsealKey, keyTail } from '@/lib/keySeal';
import { limiter, overLimit } from '@/lib/rateLimit';

const perMinute = limiter(20, 60_000);

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const limited = overLimit(req, perMinute);
  if (limited) return limited;
  const body = (await req.json().catch(() => ({}))) as { key?: string; sealed?: string; provider?: string; baseUrl?: string };
  const { provider, baseUrl } = body;
  const opened = body.sealed ? unsealKey(body.sealed) : null;
  if (body.sealed && opened == null) return Response.json({ ok: false, error: 'This saved key can no longer be read. Remove it and add it again.' }, { status: 200 });
  const key = opened ?? body.key ?? '';
  const seal = key.trim() ? { sealed: sealKey(key), tail: keyTail(key) } : {};
  if (typeof key !== 'string' || key.length > 400) return Response.json({ ok: false, error: 'Invalid key' }, { status: 400 });
  if (provider === 'custom' && (!baseUrl || !/^https?:\/\//.test(baseUrl))) return Response.json({ ok: false, error: 'A custom provider needs a base URL like http://localhost:11434/v1' }, { status: 400 });
  if (provider === 'custom' && !(await providerUrlOk(baseUrl))) return Response.json({ ok: false, error: 'This server only calls public addresses. To use a model on your own machine, run DI Studio locally (or set DI_ALLOW_PRIVATE_PROVIDERS=1 on your own server).' }, { status: 400 });
  const pool: Provider[] = provider ? [providerById(provider)].filter((p): p is Provider => Boolean(p)) : candidatesForKey(key);
  if (!pool.length) return Response.json({ ok: false, error: 'Unknown provider' }, { status: 400 });

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12_000);
  const results = await Promise.all(
    pool.map(async (p) => {
      try {
        const ids = await listModels(p, key.trim(), baseUrl, ctrl.signal);
        return { p, ids, error: null as null | string, kind: null as null | string };
      } catch (e) {
        return { p, ids: [] as string[], error: (e as Error).message.slice(0, 200), kind: e instanceof ProviderError ? e.kind : 'network' };
      }
    })
  );
  clearTimeout(timer);

  const hit = results.find((r) => r.ids.length);
  if (hit) {
    const ranked = rankModels(hit.ids, hit.p, 8);
    return Response.json({ ok: true, ...seal, provider: hit.p.id, providerName: hit.p.name, models: ranked.length ? ranked : hit.p.defaults, total: hit.ids.length, free: hit.p.free ?? null });
  }
  // Discovery unsupported but the key wasn't rejected: accept with the provider's defaults.
  const soft = results.find((r) => r.kind && !['auth', 'blocked'].includes(r.kind) && pool.length === 1);
  if (soft) return Response.json({ ok: true, ...seal, provider: soft.p.id, providerName: soft.p.name, models: soft.p.defaults, total: 0, free: soft.p.free ?? null, warning: 'Could not list models; using defaults.' });
  const first = results[0];
  return Response.json({ ok: false, provider: pool.length === 1 ? first.p.id : null, error: first.kind === 'auth' ? 'This key was rejected. Check it and its provider.' : first.error ?? 'Could not verify this key.' }, { status: 200 });
}
