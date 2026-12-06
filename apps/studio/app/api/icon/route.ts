/**
 * POST /api/icon { prompt, format?: 'svg' | 'lottie', color? } → { svg?, lottie?, source }
 *   An icon (SVG) or a small animation (Lottie) from a sentence, on free models only (see lib/icon.ts).
 */
import { makeIcon } from '@/lib/icon';
import { allowFree } from '@/lib/freePool';
import { sourceId } from '@/lib/learnStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function POST(req: Request) {
  let body: { prompt?: string; format?: string; color?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 300) : '';
  if (prompt.length < 2) return Response.json({ error: 'Describe the icon in a few words.' }, { status: 400 });
  if (!allowFree(sourceId(req))) return Response.json({ error: "You've used today's free designs." }, { status: 429 });
  const format = body.format === 'lottie' ? 'lottie' : 'svg';
  const color = typeof body.color === 'string' && /^#[0-9a-f]{6}$/i.test(body.color) ? body.color : null;
  const r = await makeIcon(prompt, format, color, AbortSignal.any([req.signal, AbortSignal.timeout(110_000)]));
  if (!r) return Response.json({ error: 'The icon models are busy. Try again in a minute.' }, { status: 503 });
  const { note, ...rest } = r;
  return Response.json(note ? { ...rest, error: note } : rest);
}
