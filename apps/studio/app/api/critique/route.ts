/**
 * POST /api/critique { image, kind, model?, arm?, archetype?, fontPairing?, brief?, pendingImages? }
 *   → DI's visual critic on a screenshot of the design: scores for typography, layout, colour, polish and
 *     originality, an overall 1-10, the weakest point and one concrete fix (see lib/critic.ts).
 *
 * The image and brief go only to the free vision model and are never stored. When learning is on, DI keeps an
 * anonymous "critic" event (the score, the model that made the design, the job and the strategy), so models and
 * strategies that make work the critic rates highly rise without anyone having to rate anything.
 */
import { after } from 'next/server';
import { critique } from '@/lib/critic';
import { sanitizeEvent, type FeedbackEvent } from '@/lib/engine/learning';
import { learningEnabled, sourceId, storeEvents } from '@/lib/learnStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const MAX_IMAGE = 1_500_000; // characters of data URL (about 1.1 MB of JPEG)
const PER_DAY = Number(process.env.DI_CRITIQUE_DAILY_LIMIT ?? 80);
const used = new Map<string, { day: string; n: number }>();

export async function POST(req: Request) {
  let body: { image?: string; kind?: string; model?: string; arm?: string; archetype?: string; fontPairing?: string; brief?: string; learn?: boolean; pendingImages?: number };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  if (typeof body.image !== 'string' || body.image.length > MAX_IMAGE || !/^data:image\/(png|jpe?g|webp);base64,/.test(body.image))
    return Response.json({ error: 'Send one screenshot as a PNG or JPEG data URL under about 1 MB.' }, { status: 400 });
  const sid = sourceId(req);
  const day = new Date().toISOString().slice(0, 10);
  const u = used.get(sid)?.day === day ? used.get(sid)! : { day, n: 0 };
  if (u.n >= PER_DAY) return Response.json({ error: "You've reached today's critiques." }, { status: 429 });
  u.n++;
  used.set(sid, u);
  if (used.size > 20000) used.clear();

  const c = await critique(body.image, { brief: typeof body.brief === 'string' ? body.brief.slice(0, 400) : undefined, pendingImages: typeof body.pendingImages === 'number' ? body.pendingImages : 0, signal: AbortSignal.any([req.signal, AbortSignal.timeout(90_000)]) });
  if (!c) return Response.json({ error: 'The critic is busy right now. Try again in a minute.' }, { status: 503 });

  if (learningEnabled() && body.learn !== false) {
    const ev = sanitizeEvent({ v: 1, ts: new Date().toISOString(), source: 'server', kind: 'critic', vq: c.overall, job: body.kind, model: body.model, arm: body.arm, archetype: body.archetype, fontPairing: body.fontPairing, sid });
    if (ev) after(() => storeEvents([ev as FeedbackEvent]).then(() => undefined));
  }
  return Response.json(c);
}
