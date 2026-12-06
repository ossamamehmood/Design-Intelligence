/**
 * POST /api/motion-check { video, kind?, seconds? } → { ok, issues[], model }
 *   A free video model watches a small copy of an exported animation (an MP4 data URL under about 3 MB) and lists
 *   defects a viewer would notice. The video goes only to that model and is never stored.
 */
import { checkVideo } from '@/lib/videoCheck';
import { sourceId } from '@/lib/learnStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const MAX = 4_000_000; // characters of data URL (about 3 MB of MP4)
const PER_DAY = Number(process.env.DI_VIDEO_CHECK_DAILY_LIMIT ?? 40);
const used = new Map<string, { day: string; n: number }>();

export async function POST(req: Request) {
  let body: { video?: string; kind?: string; seconds?: number };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  if (typeof body.video !== 'string' || body.video.length > MAX || !/^data:video\/mp4;base64,/.test(body.video)) return Response.json({ error: 'Send one MP4 as a data URL under about 3 MB.' }, { status: 400 });
  const sid = sourceId(req);
  const day = new Date().toISOString().slice(0, 10);
  const u = used.get(sid)?.day === day ? used.get(sid)! : { day, n: 0 };
  if (u.n >= PER_DAY) return Response.json({ error: "You've reached today's video checks." }, { status: 429 });
  u.n++;
  used.set(sid, u);
  if (used.size > 20000) used.clear();
  const kind = typeof body.kind === 'string' ? body.kind.replace(/[^\w -]/g, '').slice(0, 30) || 'design' : 'design';
  const seconds = typeof body.seconds === 'number' && body.seconds > 0 && body.seconds < 60 ? Math.round(body.seconds) : 6;
  const v = await checkVideo(body.video, kind, seconds, AbortSignal.any([req.signal, AbortSignal.timeout(100_000)]));
  if (!v) return Response.json({ error: 'The video checker is busy right now.' }, { status: 503 });
  return Response.json(v);
}
