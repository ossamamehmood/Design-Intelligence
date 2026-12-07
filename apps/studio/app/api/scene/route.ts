/**
 * POST /api/scene: a product photo and a scene description in, the product placed and relit in that scene out, from
 * a free relight Space (IC-Light). Tries the site's HF_TOKEN first, then anonymously. On a miss it answers 503 with
 * x-di-scene-miss and the Studio builds a simpler composite in the browser instead.
 */
import { sceneSpaces, relight, scenePrompt, sceneSize } from '@/lib/images/scene';
import { SpaceBusy } from '@/lib/images/gradio';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const MAX_BYTES = 6 * 1024 * 1024;
const recent = new Map<string, number[]>();
const PER_MINUTE = 4;

function allowed(ip: string): boolean {
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (hits.length >= PER_MINUTE) return false;
  hits.push(now);
  recent.set(ip, hits);
  if (recent.size > 5000) recent.clear();
  return true;
}

const miss = (status: number, error: string, trace: string[] = []) => Response.json({ error, trace: trace.slice(0, 8) }, { status, headers: { 'cache-control': 'no-store', 'x-di-scene-miss': '1' } });

export async function POST(req: Request) {
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return Response.json({ error: 'Forbidden' }, { status: 403 });
  let body: { image?: unknown; prompt?: unknown; width?: unknown; height?: unknown; seed?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const image = String(body.image ?? '');
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) return Response.json({ error: 'Send a PNG, JPEG or WebP picture.' }, { status: 400 });
  if (image.length > (MAX_BYTES * 4) / 3) return Response.json({ error: 'That picture is too large (6 MB at most).' }, { status: 413 });
  const w = Number(body.width) || 1024;
  const h = Number(body.height) || 1024;
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'local';
  if (!allowed(ip)) return miss(429, 'Too many scenes in a minute. Wait a moment.');
  const ask = { image, prompt: scenePrompt(String(body.prompt ?? '')), ...sceneSize(w, h), seed: Math.abs(Math.floor(Number(body.seed) || 12345)) % 2 ** 31 };
  const token = (process.env.HF_TOKEN ?? process.env.HUGGINGFACE_API_KEY ?? '').split(',')[0].trim();
  const trace: string[] = [];
  const signal = AbortSignal.any([req.signal, AbortSignal.timeout(110_000)]);
  for (const space of sceneSpaces()) {
    for (const t of token ? [token, ''] : ['']) {
      try {
        const res = await relight(space, ask, { token: t || undefined, signal, trace: (s) => trace.push(s) });
        if (res) {
          const bytes = new Uint8Array(await res.arrayBuffer());
          if (bytes.length > 12 * 1024 * 1024) continue;
          return new Response(bytes, { headers: { 'content-type': res.headers.get('content-type') ?? 'image/png', 'cache-control': 'no-store', 'x-di-scene-source': `${space.id}${t ? '' : ' (anonymous)'}`, 'x-content-type-options': 'nosniff' } });
        }
      } catch (e) {
        trace.push(e instanceof SpaceBusy ? `${space.id}: ${e.quota ? 'out of free GPU time' : 'busy'}` : `${space.id}: ${(e as Error).name}`);
        if (signal.aborted) break;
      }
    }
  }
  return miss(503, 'The free scene model is busy right now.', trace);
}
