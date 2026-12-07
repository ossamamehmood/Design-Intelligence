/**
 * POST /api/from-image { image: data URL, width, height }: a flat picture in, an editable design out
 * ({ html, kind, width, height, model, photos, seconds }). Photos in the result carry data-di-crop: the Studio cuts
 * them from the original picture. Counts against the free daily limit like a design.
 */
import { allowFree } from '@/lib/freePool';
import { sourceId } from '@/lib/learnStore';
import { rebuildImage } from '@/lib/fromImage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const MAX_CHARS = 4_500_000; // about 3.3 MB of picture

export async function POST(req: Request) {
  let body: { image?: unknown; width?: unknown; height?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const image = String(body.image ?? '');
  const width = Number(body.width), height = Number(body.height);
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) return Response.json({ error: 'Send a PNG, JPEG or WebP picture as a data URL.' }, { status: 400 });
  if (image.length > MAX_CHARS) return Response.json({ error: 'That picture is too large. Scale it to 1600 px or less.' }, { status: 413 });
  if (!(width > 16 && height > 16 && width < 20000 && height < 40000)) return Response.json({ error: 'Send the picture\'s width and height in pixels.' }, { status: 400 });
  if (!allowFree(sourceId(req))) return Response.json({ error: "You've used today's free designs." }, { status: 429 });
  const r = await rebuildImage(image, width, height, AbortSignal.any([req.signal, AbortSignal.timeout(110_000)]));
  if (!r) return Response.json({ error: 'No free vision model could rebuild that picture right now. Try again in a minute.' }, { status: 503 });
  return Response.json(r, { headers: { 'cache-control': 'no-store' } });
}
