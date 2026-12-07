/** GET /api/share/:id: the encrypted design and its size. DELETE /api/share/:id with { owner }: removes it and its comments. */
import { SHARE_ID } from '@/lib/share';
import { deleteShare, readShare } from '@/lib/shareStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!SHARE_ID.test(id)) return Response.json({ error: 'Not found' }, { status: 404 });
  const s = await readShare(id);
  if (!s) return Response.json({ error: 'This link was removed or never existed.' }, { status: 404 });
  const { owner: _o, ...meta } = s.meta;
  return Response.json({ meta, design: s.design }, { headers: { 'cache-control': 'private, max-age=30', 'x-robots-tag': 'noindex' } });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!SHARE_ID.test(id)) return Response.json({ error: 'Not found' }, { status: 404 });
  const owner = String(((await req.json().catch(() => ({}))) as { owner?: unknown }).owner ?? '');
  if (owner.length < 16) return Response.json({ error: 'Forbidden' }, { status: 403 });
  const r = await deleteShare(id, owner);
  const status = { ok: 200, missing: 404, forbidden: 403, error: 502 }[r];
  return Response.json({ result: r }, { status });
}
