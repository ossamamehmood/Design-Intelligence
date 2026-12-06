/**
 * POST /api/reel/audio { kind: 'voice' | 'music', text, seconds? } → the audio file (WAV or MP3)
 *   One voice-over line (Chatterbox) or one instrumental music bed (ACE-Step), from free Hugging Face Spaces.
 *   503 with { error, trace } when they are busy: the Studio then uses its own score and captions.
 */
import { makeAudio } from '@/lib/reelServer';
import { sourceId } from '@/lib/learnStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const PER_DAY = Number(process.env.DI_REEL_AUDIO_DAILY_LIMIT ?? 120);
const used = new Map<string, { day: string; n: number }>();

export async function POST(req: Request) {
  let body: { kind?: unknown; text?: unknown; seconds?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const kind = body.kind === 'music' ? 'music' : body.kind === 'voice' ? 'voice' : null;
  const text = typeof body.text === 'string' ? body.text.replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, kind === 'voice' ? 290 : 200) : '';
  if (!kind || text.length < 2) return Response.json({ error: 'Send kind (voice or music) and text.' }, { status: 400 });
  const sid = sourceId(req);
  const day = new Date().toISOString().slice(0, 10);
  const u = used.get(sid)?.day === day ? used.get(sid)! : { day, n: 0 };
  if (u.n >= PER_DAY) return Response.json({ error: "You've reached today's free voice and music." }, { status: 429 });
  u.n++;
  used.set(sid, u);
  if (used.size > 20000) used.clear();
  const seconds = typeof body.seconds === 'number' && body.seconds >= 5 && body.seconds <= 60 ? body.seconds : 30;
  const trace: string[] = [];
  const r = await makeAudio(kind, { text, seconds, seed: 42 }, AbortSignal.any([req.signal, AbortSignal.timeout(110_000)]), trace);
  if (!r) return Response.json({ error: kind === 'voice' ? 'The voice model is busy.' : 'The music model is busy.', trace }, { status: 503 });
  return new Response(r.bytes, { headers: { 'content-type': r.type, 'x-di-audio-source': r.source, 'cache-control': 'no-store' } });
}
