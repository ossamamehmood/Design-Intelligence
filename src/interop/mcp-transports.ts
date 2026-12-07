/**
 * MCP transports.
 *  - stdio: newline-delimited JSON-RPC on stdin/stdout; stdout carries protocol messages only.
 *  - Streamable HTTP: single POST endpoint; JSON or SSE responses; 202 for notifications; GET/DELETE -> 405;
 *    Origin validation; MCP-Protocol-Version / Mcp-Method / Mcp-Name header consistency for modern requests.
 */
import { refreshLearnedModel } from '../learning/collective.js';
import readline from 'node:readline';
import type http from 'node:http';
import { DIRuntime } from '../core/runtime.js';
import { McpProtocol, isModern, type JsonRpcMessage, type JsonRpcResponse, type McpSession } from './mcp.js';

export async function runMcpStdio(rootDir?: string): Promise<void> {
  // stdout is reserved for protocol messages: route any stray logging to stderr.
  const toErr = (...a: unknown[]) => process.stderr.write(`${a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')}\n`);
  console.log = toErr;
  console.info = toErr;
  console.debug = toErr;
  console.warn = toErr;

  const rt = new DIRuntime(rootDir);
  void refreshLearnedModel(); // keep DI's community model fresh, in the background
  const proto = new McpProtocol(rt, { transport: 'mcp-stdio', remote: false });
  const session: McpSession = {};
  const cancelled = new Set<string | number>();
  const write = (obj: unknown) => process.stdout.write(`${JSON.stringify(obj)}\n`);
  let pending = 0;
  let closing = false;
  const maybeExit = () => {
    if (closing && pending === 0) {
      rt.close();
      process.exit(0);
    }
  };

  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', (line) => {
    if (!line.trim()) return;
    let msg: JsonRpcMessage | JsonRpcMessage[];
    try {
      msg = JSON.parse(line) as JsonRpcMessage | JsonRpcMessage[];
    } catch {
      write({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
      return;
    }
    if (Array.isArray(msg)) {
      pending++;
      Promise.all(msg.map((m) => proto.handle(m, session, { notify: write })))
        .then((rs) => {
          const out = rs.filter(Boolean);
          if (out.length) write(out);
        })
        .finally(() => {
          pending--;
          maybeExit();
        });
      return;
    }
    if (msg.method === 'notifications/cancelled') {
      const rid = (msg.params as { requestId?: string | number } | undefined)?.requestId;
      if (rid !== undefined) cancelled.add(rid);
      return;
    }
    pending++;
    proto
      .handle(msg, session, { notify: write })
      .then((r) => {
        if (r && !(r.id !== null && cancelled.has(r.id))) write(r);
      })
      .catch((err) => write({ jsonrpc: '2.0', id: (msg as JsonRpcMessage).id ?? null, error: { code: -32603, message: (err as Error).message } }))
      .finally(() => {
        pending--;
        maybeExit();
      });
  });
  rl.on('close', () => {
    closing = true;
    maybeExit();
  });
  process.stderr.write('DESIGN INTELLIGENCE MCP server ready (stdio).\n');
}

function decodeHeaderValue(v: string | undefined): string | undefined {
  if (!v) return v;
  const m = v.match(/^=\?base64\?(.+)\?=$/);
  return m ? Buffer.from(m[1], 'base64').toString('utf8') : v;
}

export function originAllowed(origin: string | undefined, extra: string[]): boolean {
  if (!origin) return true;
  if (origin === 'null') return false; // a sandboxed frame or a file: never trusted
  try {
    const host = new URL(origin).hostname;
    if (['localhost', '127.0.0.1', '::1', '[::1]'].includes(host)) return true;
  } catch {
    return false;
  }
  return extra.includes(origin);
}

/** Handles POST /mcp. `body` is the raw request body. Writes the HTTP response. */
export async function handleMcpHttp(req: http.IncomingMessage, res: http.ServerResponse, body: string, proto: McpProtocol, session: McpSession, allowedOrigins: string[]): Promise<void> {
  const sendJson = (status: number, payload: unknown) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(payload === undefined ? '' : JSON.stringify(payload));
  };
  if (req.method !== 'POST') {
    res.writeHead(405, { Allow: 'POST' });
    res.end();
    return;
  }
  if (!originAllowed(req.headers.origin, allowedOrigins)) return sendJson(403, { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Origin not allowed' } });
  const ctype = String(req.headers['content-type'] ?? '');
  if (!/application\/json/i.test(ctype)) return sendJson(415, { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Content-Type must be application/json' } });

  let msg: JsonRpcMessage | JsonRpcMessage[];
  try {
    msg = JSON.parse(body) as JsonRpcMessage | JsonRpcMessage[];
  } catch {
    return sendJson(400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
  }

  if (Array.isArray(msg)) {
    const out = (await Promise.all(msg.map((m) => proto.handle(m, session)))).filter(Boolean);
    if (out.length === 0) {
      res.writeHead(202);
      res.end();
      return;
    }
    return sendJson(200, out);
  }

  const modern = isModern(msg);
  if (modern) {
    const headerVersion = decodeHeaderValue(req.headers['mcp-protocol-version'] as string | undefined);
    const bodyVersion = String(msg.params!._meta!['io.modelcontextprotocol/protocolVersion']);
    const headerMethod = decodeHeaderValue(req.headers['mcp-method'] as string | undefined);
    const nameHeader = decodeHeaderValue(req.headers['mcp-name'] as string | undefined);
    const bodyName = msg.method === 'resources/read' ? (msg.params?.uri as string | undefined) : (msg.params?.name as string | undefined);
    const mismatch =
      (headerVersion && headerVersion !== bodyVersion && `Header mismatch: MCP-Protocol-Version header value '${headerVersion}' does not match body value '${bodyVersion}'`) ||
      (headerMethod && headerMethod !== msg.method && `Header mismatch: Mcp-Method header value '${headerMethod}' does not match body value '${msg.method}'`) ||
      (nameHeader && bodyName !== undefined && nameHeader !== bodyName && `Header mismatch: Mcp-Name header value '${nameHeader}' does not match body value '${bodyName}'`);
    if (mismatch) return sendJson(400, { jsonrpc: '2.0', id: msg.id ?? null, error: { code: -32020, message: mismatch } });
  }

  if (msg.id === undefined) {
    await proto.handle(msg, session);
    res.writeHead(202);
    res.end();
    return;
  }

  const wantsSse = /text\/event-stream/i.test(String(req.headers.accept ?? '')) && msg.method === 'tools/call' && (msg.params?._meta as Record<string, unknown> | undefined)?.progressToken !== undefined;
  if (wantsSse) {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    let open = true;
    res.on('close', () => {
      open = false;
    });
    const send = (m: unknown) => {
      if (open) res.write(`event: message\ndata: ${JSON.stringify(m)}\n\n`);
    };
    const keepAlive = setInterval(() => open && res.write(': keep-alive\n\n'), 15000);
    try {
      const response = await proto.handle(msg, session, { notify: send });
      if (response) send(response);
    } finally {
      clearInterval(keepAlive);
      if (open) res.end();
    }
    return;
  }

  const response = (await proto.handle(msg, session)) as JsonRpcResponse;
  if (modern && response?.error) {
    const code = response.error.code;
    const status = code === -32601 ? 404 : code === -32022 || code === -32021 || code === -32020 || code === -32602 ? 400 : 200;
    return sendJson(status, response);
  }
  return sendJson(200, response);
}
