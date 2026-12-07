/**
 * DI's remote MCP server: https://di-studio.vercel.app/api/mcp
 *
 * Streamable HTTP, stateless (no session id), no sign-in. Any MCP client can add it by URL: Claude (claude.ai
 * connectors, Claude Desktop, Claude Code), ChatGPT (developer mode / connectors), Cursor, VS Code, Windsurf,
 * Gemini CLI, Codex, Zed, Goose... Tools design on DI's free models, under the same daily allowance as the Studio.
 *
 * A design takes 20 s to about 3 minutes. When the client accepts an event stream, progress notifications (if it
 * sent a progressToken) and keep-alive comments flow while it works, then the result arrives as the last event.
 */
import { DI_SERVER, handleRpc, type Rpc } from '@/lib/mcpServer';
import { limiter, overLimit } from '@/lib/rateLimit';

// Tool calls design or render; listing tools and handshakes are free.
const perMinute = limiter(30, 60_000);

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, GET, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, authorization, mcp-protocol-version, mcp-session-id, last-event-id',
  'access-control-expose-headers': 'mcp-protocol-version',
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

/** No server-initiated stream: this server only answers requests. A browser gets a short description instead. */
export function GET(req: Request) {
  if ((req.headers.get('accept') ?? '').includes('text/event-stream')) return new Response(null, { status: 405, headers: { ...CORS, allow: 'POST' } });
  return Response.json(
    { name: DI_SERVER.name, title: DI_SERVER.title, version: DI_SERVER.version, transport: 'streamable-http', url: new URL(req.url).origin + '/api/mcp', how: 'Add this URL as a remote MCP server (connector) in your AI app. No key needed.', docs: new URL(req.url).origin + '/connect' },
    { headers: CORS }
  );
}

export function DELETE() {
  return new Response(null, { status: 405, headers: { ...CORS, allow: 'POST' } });
}

export async function POST(req: Request) {
  let msg: Rpc | Rpc[];
  try {
    msg = (await req.json()) as Rpc | Rpc[];
  } catch {
    return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, { status: 400, headers: CORS });
  }
  const list = Array.isArray(msg) ? msg : [msg];
  if (!list.length || list.length > 20) return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } }, { status: 400, headers: CORS });
  // Only notifications or responses from the client: nothing to answer.
  if (list.every((m) => m.id === undefined || m.id === null || !m.method)) return new Response(null, { status: 202, headers: CORS });

  const wantsStream = (req.headers.get('accept') ?? '').includes('text/event-stream');
  const slow = list.some((m) => m.method === 'tools/call');
  if (slow) {
    const limited = overLimit(req, perMinute, CORS);
    if (limited) return limited;
  }
  if (!wantsStream || !slow) {
    const out = (await Promise.all(list.map((m) => handleRpc(m, req)))).filter(Boolean);
    return Response.json(Array.isArray(msg) ? out : out[0], { headers: CORS });
  }

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let open = true;
      const send = (obj: unknown) => open && controller.enqueue(enc.encode(`event: message\ndata: ${JSON.stringify(obj)}\n\n`));
      // Proxies and clients drop a silent connection: a comment every 15 s keeps it open while DI designs.
      const alive = setInterval(() => open && controller.enqueue(enc.encode(': working\n\n')), 15_000);
      try {
        const out = (await Promise.all(list.map((m) => handleRpc(m, req, send)))).filter(Boolean);
        if (Array.isArray(msg)) send(out);
        else if (out[0]) send(out[0]);
      } finally {
        clearInterval(alive);
        open = false;
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { ...CORS, 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no' } });
}
