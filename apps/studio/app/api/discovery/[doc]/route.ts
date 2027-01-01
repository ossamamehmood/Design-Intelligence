/** Everything an app or agent looks up to find and connect DI, served under /.well-known/ (see next.config.ts). */
import { resourceMetadata, serverMetadata } from '@/lib/oauth';
import { DI_SERVER } from '@/lib/mcpServer';
import { SITE } from '@/lib/remote';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS', 'access-control-allow-headers': 'mcp-protocol-version' };

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function GET(req: Request, { params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  if (doc === 'openai') {
    // OpenAI gives this token when the app is submitted; set it as OPENAI_APPS_CHALLENGE to verify the domain.
    const token = process.env.OPENAI_APPS_CHALLENGE?.trim();
    return token ? new Response(token, { headers: { 'content-type': 'text/plain' } }) : new Response('Not set', { status: 404 });
  }
  const site = SITE;
  const body =
    doc === 'server'
      ? serverMetadata(site)
      : doc === 'resource' || doc === 'resource-short'
        ? resourceMetadata(site, doc === 'resource' ? '/api/mcp' : '/mcp')
        : doc === 'mcp'
          ? { name: DI_SERVER.name, title: DI_SERVER.title, version: DI_SERVER.version, description: 'Designs finished, on-brand visuals from a brief on free AI models.', mcp_endpoint: `${site}/mcp`, transport: 'streamable-http', authentication: 'none', remotes: [{ type: 'streamable-http', url: `${site}/mcp` }], documentation: `${site}/connect`, llms_txt: `${site}/llms.txt` }
          : null;
  return body ? Response.json(body, { headers: CORS }) : new Response('Not found', { status: 404, headers: CORS });
}
