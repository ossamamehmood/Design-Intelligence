/**
 * POST /api/v1/design — DI over plain HTTP for apps that don't speak MCP (scripts, n8n, Zapier, GPT actions...).
 * Body: { brief, format?, brand_color?, theme?, reference? } or, to change a design, { html, instruction, brief?, format? }.
 * Answer: { html, format, width, height, model, quality, seconds, direction, studio_url } or { error }.
 */
import { runDesign, SITE, type DesignArgs } from '@/lib/remote';
import { saveDesign } from '@/lib/mcpStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type' };

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function POST(req: Request) {
  let a: DesignArgs;
  try {
    a = (await req.json()) as DesignArgs;
  } catch {
    return Response.json({ error: 'Send JSON: { "brief": "...", "format": "landing" }' }, { status: 400, headers: CORS });
  }
  if (a.html && !a.brief) a.brief = 'Change this design as asked.';
  try {
    const r = await runDesign(req, a);
    const saved = await saveDesign(SITE, { title: a.brief.slice(0, 80), kind: r.format, html: r.html }, { width: r.width, height: r.height });
    return Response.json({ ...(saved ?? {}), html: r.html, format: r.format, width: r.width, height: r.height, model: r.model, quality: r.quality, seconds: r.seconds, direction: r.direction ?? null, studio_url: saved?.edit_url ?? r.studioUrl }, { headers: CORS });
  } catch (err) {
    const m = (err as Error).message;
    return Response.json({ error: m }, { status: /used today|allowance/i.test(m) ? 429 : /required|Unknown format|too long|https/i.test(m) ? 400 : 503, headers: CORS });
  }
}
