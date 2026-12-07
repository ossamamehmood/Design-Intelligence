/**
 * Brand onboarding: POST { url } (a public website) or { file: { name, text } } (a DESIGN.md, tokens JSON or CSS)
 * and get back a brand kit: name, colours, fonts, radius, logo, a full colour scheme and the kit as a DESIGN.md.
 * Nothing is stored server-side: the Studio keeps kits in the browser.
 */
import { fetchSite } from '@/lib/userRef';
import { kitDesignMd, kitFromFile, kitFromPage, withScheme } from '@/lib/brandKit';
import { limiter, overLimit } from '@/lib/rateLimit';

const perMinute = limiter(20, 60_000);

export const runtime = 'nodejs';
export const maxDuration = 40;

export async function POST(req: Request) {
  const limited = overLimit(req, perMinute);
  if (limited) return limited;
  let body: { url?: unknown; file?: { name?: unknown; text?: unknown } };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  try {
    let kit = null;
    if (typeof body.url === 'string' && body.url.trim()) {
      const page = await fetchSite(body.url.slice(0, 2000), AbortSignal.any([req.signal, AbortSignal.timeout(25_000)])).catch(() => null);
      if (!page) return Response.json({ error: "Couldn't read that site. Check the address, or upload the brand's DESIGN.md, tokens or CSS instead." }, { status: 422 });
      kit = kitFromPage(page.url, page.html, page.css);
    } else if (body.file && typeof body.file.text === 'string') {
      kit = kitFromFile(typeof body.file.name === 'string' ? body.file.name : 'brand file', body.file.text.slice(0, 200_000));
    } else {
      return Response.json({ error: 'Send a website url or a file.' }, { status: 400 });
    }
    if (!kit) return Response.json({ error: 'No brand colours found there.' }, { status: 422 });
    kit = await withScheme(kit);
    return Response.json({ kit, md: kitDesignMd(kit) });
  } catch {
    return Response.json({ error: "Couldn't build a kit from that." }, { status: 500 });
  }
}
