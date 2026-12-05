/**
 * POST /api/cutout: a picture in (a data URL), the same picture with its background removed out (transparent PNG),
 * from free BiRefNet Spaces on the site's HF_TOKEN. Without a token, or when its free GPU time is spent, it answers
 * 404 with x-di-cutout-miss and the Studio asks the Spaces from the visitor's browser instead.
 */
import { CUTOUT_SPACES, cutout, SpaceBusy } from '@/lib/images/gradio';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 90;

const MAX_BYTES = 6 * 1024 * 1024;
const recent = new Map<string, number[]>();
const PER_MINUTE = 6;
let restUntil = 0;

function allowed(ip: string): boolean {
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (hits.length >= PER_MINUTE) return false;
  hits.push(now);
  recent.set(ip, hits);
  if (recent.size > 5000) recent.clear();
  return true;
}

const miss = (status: number, error?: string) => Response.json({ error: error ?? 'No cut-out right now.' }, { status, headers: { 'cache-control': 'no-store', 'x-di-cutout-miss': '1' } });

export async function POST(req: Request) {
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return Response.json({ error: 'Forbidden' }, { status: 403 });
  let image = '';
  try {
    image = String(((await req.json()) as { image?: unknown }).image ?? '');
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) return Response.json({ error: 'Send a PNG, JPEG or WebP picture.' }, { status: 400 });
  if (image.length > (MAX_BYTES * 4) / 3) return Response.json({ error: 'That picture is too large (6 MB at most).' }, { status: 413 });
  const token = (process.env.HF_TOKEN ?? process.env.HUGGINGFACE_API_KEY ?? '').split(',')[0].trim();
  if (!token || Date.now() < restUntil) return miss(404);
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'local';
  if (!allowed(ip)) return miss(429, 'Too many cut-outs in a minute. Wait a moment.');
  const signal = AbortSignal.any([req.signal, AbortSignal.timeout(80_000)]);
  for (const space of CUTOUT_SPACES) {
    try {
      const res = await cutout(space, image, { token, signal });
      if (res) {
        const bytes = new Uint8Array(await res.arrayBuffer());
        if (bytes.length > 12 * 1024 * 1024) continue;
        return new Response(bytes, { headers: { 'content-type': res.headers.get('content-type') ?? 'image/png', 'cache-control': 'no-store', 'x-di-cutout-source': space.id, 'x-content-type-options': 'nosniff' } });
      }
    } catch (e) {
      // The site's free GPU time is spent: stop spending requests on it for a while.
      if (e instanceof SpaceBusy && e.quota) {
        restUntil = Date.now() + 30 * 60_000;
        break;
      }
    }
  }
  return miss(404);
}
