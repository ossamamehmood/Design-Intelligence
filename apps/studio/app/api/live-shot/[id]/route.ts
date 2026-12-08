/**
 * GET /api/live-shot/<id>: the newest full-page screenshot of one of DI's live showcase sites (lib/liveSites.ts).
 * Reads the copy the workflow publishes every 3 hours to the `di-learning` branch (cached at the edge for 5 minutes), and falls back to
 * the bundled image when that copy is missing or GitHub is unreachable. Unknown ids get a 404: nothing else is fetched.
 */
import { LIVE_SITES } from '@/lib/liveSites';

export const runtime = 'nodejs';
// Always read the newest stored copy: a statically cached route kept serving the image from deploy time.
export const dynamic = 'force-dynamic';

const REPO = process.env.DI_LEARN_REPO ?? 'ossamamehmood/Design-Intelligence';
const BRANCH = process.env.DI_LEARN_BRANCH ?? 'di-learning';
const MAX = 8 * 1024 * 1024;

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const site = LIVE_SITES.find((s) => s.id === id);
  if (!site) return new Response('Not found', { status: 404 });
  try {
    const res = await fetch(`https://raw.githubusercontent.com/${REPO}/${BRANCH}/data/public/live/${site.id}-long.webp`, { cache: 'no-store', signal: AbortSignal.timeout(4000) });
    if (res.ok) {
      const buf = await res.arrayBuffer();
      // A real WebP starts with RIFF....WEBP; anything else (an error page, a huge file) falls back.
      const b = new Uint8Array(buf, 0, Math.min(12, buf.byteLength));
      const webp = b.length === 12 && String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP';
      if (webp && buf.byteLength <= MAX) {
        return new Response(buf, { headers: { 'content-type': 'image/webp', 'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=300', 'x-content-type-options': 'nosniff' } });
      }
    }
  } catch {
    /* fall through to the bundled copy */
  }
  return Response.redirect(new URL(`/showcase/live/${site.id}-long.webp`, req.url), 307);
}
