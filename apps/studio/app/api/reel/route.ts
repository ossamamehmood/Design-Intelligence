/**
 * POST /api/reel { html, brief?, aspect?: '9:16' | '16:9' | '1:1', seconds?, voice? } → { plan, before, after, model }
 *   A 15 to 30 second storyboard for a finished design: a free model writes it, DI's reel critic checks pacing,
 *   time to read, voice fit and the ending, then fixes the timing. The design's own words are the only facts used.
 */
import { planReel } from '@/lib/reelServer';
import { designFacts, type ReelAspect } from '@/lib/reel';
import { allowFree } from '@/lib/freePool';
import { sourceId } from '@/lib/learnStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 90;

export async function POST(req: Request) {
  let body: { html?: unknown; brief?: unknown; aspect?: unknown; seconds?: unknown; voice?: unknown; brand?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  if (typeof body.html !== 'string' || body.html.length < 40 || body.html.length > 600_000) return Response.json({ error: 'Send the design as html.' }, { status: 400 });
  if (!allowFree(sourceId(req))) return Response.json({ error: "You've used today's free designs." }, { status: 429 });
  const aspect: ReelAspect = body.aspect === '16:9' || body.aspect === '1:1' ? body.aspect : '9:16';
  const seconds = typeof body.seconds === 'number' && body.seconds >= 15 && body.seconds <= 30 ? Math.round(body.seconds) : 20;
  const facts = designFacts(body.html, typeof body.brand === 'string' ? body.brand.slice(0, 60) : undefined);
  const r = await planReel(facts, typeof body.brief === 'string' ? body.brief : '', aspect, seconds, body.voice !== false, AbortSignal.any([req.signal, AbortSignal.timeout(80_000)]));
  return Response.json({ ...r, facts });
}
