/** A small per-address limiter: n hits per window, held in memory per server instance. */
export function limiter(n: number, windowMs: number, maxKeys = 5000) {
  const hits = new Map<string, number[]>();
  return (key: string): boolean => {
    const now = Date.now();
    const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (list.length >= n) return false;
    list.push(now);
    hits.delete(key);
    hits.set(key, list);
    // Never wipe the whole table: a flood of new addresses would reset every limit. Drop expired entries, then
    // addresses still under their limit (oldest first), and only then blocked ones.
    if (hits.size > maxKeys) {
      for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] >= windowMs) hits.delete(k);
      for (const [k, v] of hits) {
        if (hits.size <= maxKeys) break;
        if (v.length < n && k !== key) hits.delete(k);
      }
      for (const k of hits.keys()) {
        if (hits.size <= maxKeys) break;
        hits.delete(k);
      }
    }
    return true;
  };
}
export const clientIp = (req: Request) => (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'local';

/** A 429 when this address is over the limit, else null. */
export function overLimit(req: Request, allow: (key: string) => boolean, headers: Record<string, string> = {}): Response | null {
  if (allow(clientIp(req))) return null;
  return Response.json({ error: 'Too many requests. Wait a minute and try again.' }, { status: 429, headers: { 'retry-after': '60', ...headers } });
}
