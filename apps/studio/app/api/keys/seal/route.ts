/**
 * POST /api/keys/seal { keys: [{ id, key }] } → [{ id, sealed, tail }]. Upgrades keys saved in the browser before
 * keys were sealed: the Studio swaps each plain key for its sealed form and forgets the plain one. Nothing is stored
 * or logged here.
 */
import { sealKey, keyTail } from '@/lib/keySeal';
import { limiter, overLimit } from '@/lib/rateLimit';

const perMinute = limiter(30, 60_000);

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const limited = overLimit(req, perMinute);
  if (limited) return limited;
  const body = (await req.json().catch(() => ({}))) as { keys?: Array<{ id?: unknown; key?: unknown }> };
  const list = Array.isArray(body.keys) ? body.keys.slice(0, 20) : [];
  const out = list
    .filter((k): k is { id: string; key: string } => typeof k?.id === 'string' && typeof k?.key === 'string' && k.key.trim().length > 0 && k.key.length <= 400)
    .map((k) => ({ id: k.id, sealed: sealKey(k.key), tail: keyTail(k.key) }));
  return Response.json({ keys: out }, { headers: { 'cache-control': 'no-store' } });
}
