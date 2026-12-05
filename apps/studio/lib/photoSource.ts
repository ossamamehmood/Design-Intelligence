/**
 * Watermark-free photos for DI's designs, from free sources the site's owner enables with a key:
 *
 *   PEXELS_API_KEY  real stock photos, searched by subject (free key, generous hourly limit, no credit line needed)
 *   HF_TOKEN        FLUX.1 Schnell on Hugging Face's free GPUs (the token's free daily allowance)
 *
 * The design keeps asking for its photo the old way (an image.pollinations.ai URL). The Studio's image queue offers
 * that URL to /api/photo first; this file reads the prompt, size and seed back out of it and tries each source in
 * turn. Nothing here takes a URL from the visitor: every request goes to a fixed host DI builds itself.
 */
const FLUX = 'https://black-forest-labs-flux-1-schnell.hf.space';
const MAX_BYTES = 8 * 1024 * 1024;

export type PhotoAsk = { prompt: string; subject: string; width: number; height: number; seed: number };
export type Photo = { bytes: ArrayBuffer; type: string; source: 'pexels' | 'flux' };

/** Reads a Pollinations photo URL that DI built (lib/compose/kit.ts photoUrl) back into a request, or null. */
export function parsePhotoUrl(raw: string): PhotoAsk | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' || u.hostname !== 'image.pollinations.ai' || !u.pathname.startsWith('/prompt/')) return null;
  const prompt = decodeURIComponent(u.pathname.slice('/prompt/'.length)).replace(/\s+/g, ' ').trim().slice(0, 500);
  if (prompt.length < 3) return null;
  const num = (k: string, d: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number(u.searchParams.get(k)) || d)));
  // The part before DI's style suffix ("... Soft natural light, editorial photography, ...") and before the first
  // comma is the subject: "handmade stoneware mug, oak table, ..." searches as "handmade stoneware mug".
  const subject = prompt.split('. ')[0].split(',')[0].replace(/[^\p{L}\p{N}\s'-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return { prompt, subject, width: num('width', 1200, 256, 2048), height: num('height', 800, 256, 2048), seed: num('seed', 1, 0, 2_147_483_647) };
}

const orientation = (w: number, h: number) => (w > h * 1.15 ? 'landscape' : h > w * 1.15 ? 'portrait' : 'square');

async function readImage(res: Response): Promise<{ bytes: ArrayBuffer; type: string } | null> {
  const type = res.headers.get('content-type') ?? '';
  if (!res.ok || !type.startsWith('image/')) return null;
  const len = Number(res.headers.get('content-length') ?? 0);
  if (len > MAX_BYTES) return null;
  const bytes = await res.arrayBuffer();
  return bytes.byteLength > 1000 && bytes.byteLength <= MAX_BYTES ? { bytes, type } : null;
}

/** Pexels: the best of the first results for the subject, picked by the design's seed so a design keeps its photo. */
export async function fromPexels(ask: PhotoAsk, key: string, signal?: AbortSignal): Promise<Photo | null> {
  if (!ask.subject) return null;
  const q = new URL('https://api.pexels.com/v1/search');
  q.searchParams.set('query', ask.subject);
  q.searchParams.set('orientation', orientation(ask.width, ask.height));
  q.searchParams.set('per_page', '8');
  const r = await fetch(q, { headers: { authorization: key }, signal });
  if (!r.ok) return null;
  const data = (await r.json()) as { photos?: Array<{ src?: Record<string, string> }> };
  const photos = (data.photos ?? []).filter((p) => p.src?.original);
  if (!photos.length) return null;
  const src = new URL(photos[ask.seed % Math.min(photos.length, 4)].src!.original);
  if (src.hostname !== 'images.pexels.com') return null;
  src.search = '';
  src.searchParams.set('auto', 'compress');
  src.searchParams.set('cs', 'tinysrgb');
  src.searchParams.set('fit', 'crop');
  src.searchParams.set('w', String(Math.min(ask.width, 1600)));
  src.searchParams.set('h', String(Math.min(ask.height, 1600)));
  const img = await readImage(await fetch(src, { signal }));
  return img ? { ...img, source: 'pexels' } : null;
}

/** FLUX.1 Schnell keeps its size a multiple of 32 and, for speed, its long side at 1024 at most. */
export function fluxSize(w: number, h: number): { width: number; height: number } {
  const k = Math.min(1, 1024 / Math.max(w, h));
  const r32 = (x: number) => Math.max(256, Math.round((x * k) / 32) * 32);
  return { width: r32(w), height: r32(h) };
}

/** FLUX.1 Schnell on Hugging Face's free GPUs, billed to the token's free allowance. */
export async function fromFlux(ask: PhotoAsk, token: string, signal?: AbortSignal): Promise<Photo | null> {
  const auth = { authorization: `Bearer ${token}` };
  const { width, height } = fluxSize(ask.width, ask.height);
  const start = await fetch(`${FLUX}/gradio_api/call/infer`, {
    method: 'POST',
    headers: { ...auth, 'content-type': 'application/json' },
    body: JSON.stringify({ data: [ask.prompt, ask.seed, false, width, height, 4] }),
    signal,
  });
  if (!start.ok) return null;
  const { event_id } = (await start.json()) as { event_id?: string };
  if (!event_id || !/^[\w-]+$/.test(event_id)) return null;
  const stream = await fetch(`${FLUX}/gradio_api/call/infer/${event_id}`, { headers: auth, signal });
  if (!stream.ok) return null;
  const text = await stream.text();
  const done = text.match(/event: complete\ndata: (.*)/);
  if (!done) return null;
  const out = JSON.parse(done[1]) as Array<{ url?: string } | number>;
  const file = typeof out[0] === 'object' ? out[0]?.url : undefined;
  if (!file || !file.startsWith(`${FLUX}/`)) return null;
  const img = await readImage(await fetch(file, { headers: auth, signal }));
  return img ? { ...img, source: 'flux' } : null;
}

/** Every source the server has a key for, best first. Each failure moves on to the next. */
export async function findPhoto(ask: PhotoAsk, env: Record<string, string | undefined> = process.env, signal?: AbortSignal): Promise<Photo | null> {
  const first = (v?: string) => v?.split(',').map((x) => x.trim()).find(Boolean);
  const pexels = first(env.PEXELS_API_KEY);
  const hf = first(env.HF_TOKEN) ?? first(env.HUGGINGFACE_API_KEY);
  for (const attempt of [pexels && (() => fromPexels(ask, pexels, signal)), hf && (() => fromFlux(ask, hf, signal))]) {
    if (!attempt) continue;
    try {
      const photo = await attempt();
      if (photo) return photo;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return null;
      console.warn(`[di-photo] ${(e as Error).message.slice(0, 160)}`);
    }
  }
  return null;
}
