/** GET: a share's encrypted comments, oldest first. POST { comment }: adds one (encrypted in the browser). */
import { isCipher, MAX_COMMENT_CHARS, SHARE_ID } from '@/lib/share';
import { addComment, listComments, readShare } from '@/lib/shareStore';
import { clientIp, limiter } from '@/lib/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const perMinute = limiter(6, 60_000);

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!SHARE_ID.test(id)) return Response.json({ error: 'Not found' }, { status: 404 });
  return Response.json({ comments: await listComments(id) }, { headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return Response.json({ error: 'Forbidden' }, { status: 403 });
  if (!SHARE_ID.test(id)) return Response.json({ error: 'Not found' }, { status: 404 });
  const c = ((await req.json().catch(() => ({}))) as { comment?: unknown }).comment;
  if (!isCipher(c, MAX_COMMENT_CHARS * 2)) return Response.json({ error: 'That comment is too long.' }, { status: 400 });
  if (!perMinute(clientIp(req))) return Response.json({ error: 'Too many comments in a minute.' }, { status: 429 });
  const s = await readShare(id);
  if (!s) return Response.json({ error: 'This link was removed.' }, { status: 404 });
  if (!s.meta.comments) return Response.json({ error: 'Comments are off for this link.' }, { status: 403 });
  const r = await addComment(id, c);
  if (r === 'full') return Response.json({ error: 'This link has as many comments as it can hold.' }, { status: 409 });
  if (!r) return Response.json({ error: 'Could not save the comment.' }, { status: 502 });
  return Response.json({ id: r }, { headers: { 'cache-control': 'no-store' } });
}
