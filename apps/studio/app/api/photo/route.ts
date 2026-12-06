/**
 * GET /api/photo?u=<a Pollinations photo URL DI built> → the same photo without a watermark, from the free sources
 * the site has keys for (lib/images), or 404 so the Studio falls back to the original URL.
 *
 * Results are cached on the CDN for a year (same prompt, size and seed, same photo), so a design that is opened again
 * costs no GPU time. Only DI's own pages may ask, and each visitor gets a modest per-minute allowance, because every
 * miss spends the owner's free quota.
 */
import { availableSources, findPhoto, parsePhotoUrl } from '@/lib/images';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const recent = new Map<string, number[]>();
const PER_MINUTE = 20;
const OUTSIDE_PER_MINUTE = 6;

function allowed(ip: string, limit: number): boolean {
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (hits.length >= limit) return false;
  hits.push(now);
  recent.set(ip, hits);
  if (recent.size > 5000) recent.clear();
  return true;
}

// `x-di-photo-miss` tells the Studio this site can serve photos and just missed this one (keep asking for others).
const miss = (status: number, tried = false) => new Response(null, { status, headers: { 'cache-control': 'no-store', 'access-control-allow-origin': '*', ...(tried ? { 'x-di-photo-miss': '1' } : {}) } });

export async function GET(req: Request) {
  // DI's own pages get the full allowance. A DI design opened elsewhere (saved HTML, a design made over MCP) may ask too,
  // at a smaller rate: the same photo is cached on the CDN for a year, so only the first view of each one costs GPU time.
  const site = req.headers.get('sec-fetch-site');
  const outside = !!site && site !== 'same-origin';
  const ask = parsePhotoUrl(new URL(req.url).searchParams.get('u') ?? '');
  if (!ask) return miss(400);
  if (!availableSources().length) return miss(404);
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'local';
  if (!allowed(outside ? `x:${ip}` : ip, outside ? OUTSIDE_PER_MINUTE : PER_MINUTE)) return miss(429, true);

  const photo = await findPhoto(ask, process.env, AbortSignal.any([req.signal, AbortSignal.timeout(55_000)]));
  if (!photo) return miss(404, true);
  return new Response(photo.bytes, {
    headers: {
      'content-type': photo.type,
      'cache-control': 'public, max-age=86400, s-maxage=31536000, immutable',
      'x-di-photo-source': photo.source,
      'x-content-type-options': 'nosniff',
      'access-control-allow-origin': '*',
    },
  });
}
