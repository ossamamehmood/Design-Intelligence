/**
 * POST /api/learn { events: [...] } → anonymous learning events from the Studio (and from DI's CLI/MCP when
 * DI_LEARN_ENDPOINT points here). Validated and anonymised by DI's learning core, capped per source, stored on the
 * `di-learning` branch, and learned from by the DI evolve workflow every 2 hours.
 */
import { sanitizeEvent, type FeedbackEvent } from '@/lib/engine/learning';
import { allow, learningEnabled, sourceId, storeEvents } from '@/lib/learnStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (!learningEnabled()) return Response.json({ ok: false, stored: 0, reason: 'learning store not configured' }, { status: 202 });
  const text = await req.text();
  if (text.length > 64_000) return Response.json({ ok: false }, { status: 413 });
  let body: { events?: unknown[] };
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  const sid = sourceId(req);
  if (!allow(sid)) return Response.json({ ok: false }, { status: 429 });
  const events = (Array.isArray(body.events) ? body.events : [])
    .slice(0, 50)
    .map((e) => sanitizeEvent({ ...(e as object), sid }))
    .filter((e): e is FeedbackEvent => Boolean(e))
    .map((e) => ({ ...e, source: e.source === 'cli' || e.source === 'mcp' ? e.source : 'studio' }) as FeedbackEvent);
  const ok = await storeEvents(events);
  return Response.json({ ok, stored: ok ? events.length : 0 });
}

export async function GET() {
  return Response.json({ learning: learningEnabled() });
}
