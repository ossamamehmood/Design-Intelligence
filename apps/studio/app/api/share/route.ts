/**
 * POST /api/share { design, width, height, comments }: stores an encrypted design and answers { id, owner }.
 * The browser builds the links itself, adding the key after # so it never reaches DI.
 */
import { isCipher, MAX_DESIGN_CHARS } from '@/lib/share';
import { createShare, shareEnabled } from '@/lib/shareStore';
import { clientIp, limiter } from '@/lib/rateLimit';
import crypto from 'node:crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const perMinute = limiter(4, 60_000);
const perDay = limiter(40, 24 * 3600_000);

export async function POST(req: Request) {
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return Response.json({ error: 'Forbidden' }, { status: 403 });
  if (!shareEnabled()) return Response.json({ error: 'Sharing is not set up on this server.' }, { status: 503 });
  let b: { design?: unknown; width?: unknown; height?: unknown; comments?: unknown };
  try {
    b = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  if (!isCipher(b.design, MAX_DESIGN_CHARS)) return Response.json({ error: 'That design is too large to share (about 850 KB at most).' }, { status: 413 });
  const width = Math.round(Number(b.width));
  const height = b.height == null ? null : Math.round(Number(b.height));
  if (!(width >= 100 && width <= 4000) || (height !== null && !(height >= 100 && height <= 20000))) return Response.json({ error: 'Bad size' }, { status: 400 });
  const ip = clientIp(req);
  if (!perMinute(ip) || !perDay(ip)) return Response.json({ error: 'Too many shares for now. Try again later.' }, { status: 429 });
  const owner = crypto.randomBytes(18).toString('base64url');
  const m = await createShare({ width, height, comments: b.comments !== false }, b.design, owner);
  if (!m) return Response.json({ error: 'Could not save the share. Try again in a minute.' }, { status: 502 });
  return Response.json({ id: m.id, owner }, { headers: { 'cache-control': 'no-store' } });
}
