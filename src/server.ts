/**
 * DI Server — one port, every integration:
 *   GET  /                      DI Studio (web UI)
 *   POST /mcp                   MCP Streamable HTTP (ChatGPT developer mode, Claude connectors, any remote MCP client)
 *   GET  /openapi.json          OpenAPI 3.1 (ChatGPT custom GPT Actions, Dify, Coze, n8n, LangChain …)
 *   GET  /api/tools             tool catalogue;  POST /api/tools/{name}  invoke a tool (REST)
 *   GET  /files/{taskId}/{path} download deliverables
 *   GET  /llms.txt, /healthz
 * Security: binds 127.0.0.1 by default; DI_API_TOKEN (Bearer or /t/{token}/ prefix) is required for any
 * non-loopback bind; file access is confined to the DI output folder; private knowledge is not exposed.
 */
import { refreshLearnedModel } from './learning/collective.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { DIRuntime } from './core/runtime.js';
import { invokeTool } from './core/invoke.js';
import { toolsFor } from './core/tools.js';
import { toOpenAPI, DI_VERSION } from './interop/schemas.js';
import { McpProtocol } from './interop/mcp.js';
import { handleMcpHttp } from './interop/mcp-transports.js';
import { searchKnowledge } from './knowledge/search.js';
import { FigmaConnector } from './connectors/figma-connector.js';
import { DIOrchestrator, listAllSpecialists } from './orchestrator/orchestrator.js';
import { executeAutonomousProject } from './orchestrator/autonomous-runner.js';
import { SourceIntelligenceEngine } from './research/source-registry.js';
import { GLOBAL_BRAND_SYSTEMS } from './research/brand-systems.js';
import { buildHonestDashboard } from './capabilities/capability-matrix.js';
import { STUDIO_HTML } from './studio-ui.js';
import type { WorkflowKind } from './production/multi-discipline.js';
import { AuthThrottle, FILES_CSP, MIN_TOKEN, hostAllowed, isJson, originAllowed, readProduceBody } from './serverGuards.js';

const rt = new DIRuntime();
void refreshLearnedModel(); // keep DI's community model fresh, in the background
const config = rt.config;
const HOST = process.env.DI_HOST ?? '127.0.0.1';
const PORT = Number(process.env.DI_PORT ?? config.port);
const TOKEN = process.env.DI_API_TOKEN ?? '';
const LOOPBACK = ['127.0.0.1', 'localhost', '::1'].includes(HOST);
const ALLOWED_ORIGINS = (process.env.DI_ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const ALLOWED_HOSTS = (process.env.DI_ALLOWED_HOSTS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
if (process.env.DI_PUBLIC_URL) {
  try {
    ALLOWED_HOSTS.push(new URL(process.env.DI_PUBLIC_URL).host);
  } catch {
    /* an unreadable public URL adds no host */
  }
}
const MAX_BODY = 2 * 1024 * 1024;
const throttle = new AuthThrottle();
let warnedPathToken = false;

if (TOKEN && TOKEN.length < MIN_TOKEN) {
  console.error(`DI_API_TOKEN is ${TOKEN.length} characters; use at least ${MIN_TOKEN}. One way: node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`);
  process.exit(1);
}

if (!LOOPBACK && !TOKEN) {
  console.error(`Refusing to listen on ${HOST} without DI_API_TOKEN. Set a long random token, or keep DI_HOST=127.0.0.1 and use a tunnel that adds authentication.`);
  process.exit(1);
}

const caller = { transport: 'rest' as const, remote: true };
const mcp = new McpProtocol(rt, { transport: 'mcp-http', remote: true });
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.apng': 'image/apng', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.pdf': 'application/pdf', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.kt': 'text/plain; charset=utf-8', '.swift': 'text/plain; charset=utf-8', '.scss': 'text/plain; charset=utf-8' };

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** Returns the request path with an optional /t/{token} prefix removed, or null if unauthorized. */
function authorize(req: http.IncomingMessage, pathname: string): { path: string; prefix: string } | null {
  if (pathname === '/healthz' || pathname === '/llms.txt') return { path: pathname, prefix: '' };
  const m = pathname.match(/^\/t\/([^/]+)(\/.*)?$/);
  if (m) {
    if (!TOKEN || !safeEqual(decodeURIComponent(m[1]), TOKEN)) return null;
    if (!warnedPathToken) {
      warnedPathToken = true;
      console.warn('  Note: the token is being sent in the URL (/t/<token>/). URLs end up in history and logs; prefer the Authorization: Bearer header.');
    }
    return { path: m[2] ?? '/', prefix: `/t/${m[1]}` };
  }
  if (!TOKEN) return { path: pathname, prefix: '' };
  const auth = String(req.headers.authorization ?? '');
  return auth.startsWith('Bearer ') && safeEqual(auth.slice(7).trim(), TOKEN) ? { path: pathname, prefix: '' } : null;
}

function json(res: http.ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data, null, 2));
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error('Request body too large'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function baseUrl(req: http.IncomingMessage, prefix: string): string {
  if (process.env.DI_PUBLIC_URL) return process.env.DI_PUBLIC_URL.replace(/\/$/, '');
  return `http://${req.headers.host ?? `${HOST}:${PORT}`}${prefix}`;
}

function fileUrl(base: string, abs: string): string | undefined {
  const rel = path.relative(config.outputDir, abs);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return undefined;
  return `${base}/files/${rel.split(path.sep).map(encodeURIComponent).join('/')}`;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://local');
    // DNS rebinding: a page that points its own name at this machine still sends its own name as Host.
    if (!hostAllowed(req.headers.host, { token: Boolean(TOKEN), extra: ALLOWED_HOSTS })) return json(res, 421, { error: 'Unknown host. Add it to DI_ALLOWED_HOSTS, or set DI_API_TOKEN.' });
    // Another website calling this server from someone's browser.
    if (!originAllowed(req.headers.origin, req.headers.host, ALLOWED_ORIGINS)) return json(res, 403, { error: 'Origin not allowed.' });
    const ip = req.socket.remoteAddress ?? '';
    if (throttle.blocked(ip)) return json(res, 429, { error: 'Too many failed attempts. Try again in a minute.' });
    const auth = authorize(req, url.pathname);
    if (!auth) {
      throttle.fail(ip);
      res.writeHead(401, { 'WWW-Authenticate': 'Bearer' });
      res.end('Unauthorized');
      return;
    }
    if (TOKEN) throttle.ok(ip);
    // A JSON body, declared as such: a cross-site page can only send this after a preflight this server never grants.
    if (req.method === 'POST' && auth.path !== '/mcp' && !isJson(req.headers['content-type'])) return json(res, 415, { error: 'Send the body as JSON with Content-Type: application/json.' });
    const p = auth.path;
    const base = baseUrl(req, auth.prefix);

    if (p === '/healthz') return json(res, 200, { ok: true, name: 'design-intelligence', version: DI_VERSION });
    if (p === '/llms.txt') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(fs.readFileSync(path.join(config.rootDir, 'llms.txt'), 'utf8'));
      return;
    }
    if (p === '/mcp') {
      const body = req.method === 'POST' ? await readBody(req) : '';
      await handleMcpHttp(req, res, body, mcp, {}, ALLOWED_ORIGINS);
      return;
    }
    if (req.method === 'GET' && p === '/openapi.json') return json(res, 200, toOpenAPI(base, { auth: Boolean(TOKEN), caller }));
    if (req.method === 'GET' && p === '/api/tools') {
      return json(res, 200, toolsFor(caller).map((t) => ({ name: t.name, title: t.title, category: t.category, description: t.description, inputSchema: t.inputSchema, annotations: t.annotations, endpoint: `${base}/api/tools/${t.name}` })));
    }
    const toolMatch = p.match(/^\/api\/tools\/([a-z0-9_]+)$/);
    if (req.method === 'POST' && toolMatch) {
      const raw = await readBody(req);
      let input: unknown = {};
      try {
        input = raw ? JSON.parse(raw) : {};
      } catch {
        return json(res, 400, { ok: false, summary: 'Body must be JSON.' });
      }
      const result = await invokeTool(toolMatch[1], input, { rt, caller });
      return json(res, result.isError ? 400 : 200, {
        ok: !result.isError,
        summary: result.summary,
        data: result.data,
        files: (result.files ?? []).map((f) => fileUrl(base, f)).filter(Boolean),
        images: (result.images ?? []).map((i) => ({ url: fileUrl(base, i.path), caption: i.caption })).filter((i) => i.url),
      });
    }
    if (req.method === 'GET' && p.startsWith('/files/')) {
      const rel = decodeURIComponent(p.slice('/files/'.length));
      let file: string;
      try {
        file = rt.safePath(path.join(config.outputDir, rel), caller);
      } catch {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'review.html');
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      // Deliverables are model-written: their scripts run in an opaque origin, so they cannot call this API as the page.
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': FILES_CSP });
      fs.createReadStream(file).pipe(res);
      return;
    }

    // Legacy studio endpoints (kept for backward compatibility).
    if (req.method === 'GET' && p === '/api/matrix') {
      return json(res, 200, buildHonestDashboard({ config, store: rt.store, skills: rt.skills, sources: new SourceIntelligenceEngine(config), figma: new FigmaConnector(config) }));
    }
    if (req.method === 'GET' && p === '/api/sources') return json(res, 200, new SourceIntelligenceEngine(config).loadSources());
    if (req.method === 'GET' && p === '/api/brands') return json(res, 200, GLOBAL_BRAND_SYSTEMS);
    if (req.method === 'GET' && p === '/api/specialists') return json(res, 200, listAllSpecialists());
    if (req.method === 'GET' && p === '/api/search') {
      // Public knowledge only: private profile/project data never leaves through the HTTP API.
      return json(res, 200, searchKnowledge(rt.store, url.searchParams.get('q') ?? '', { limit: 10, domains: ['global', 'technical'] }));
    }
    if (req.method === 'POST' && p === '/api/produce') {
      const body = readProduceBody(await readBody(req));
      if (!body) return json(res, 400, { error: 'Send {"workflow", "title", "description"} as JSON; workflow must be a known DI workflow.' });
      const resObj = await executeAutonomousProject({ config, store: rt.store, orchestrator: new DIOrchestrator(rt.store, rt.skills), brief: { title: body.title, description: body.description }, workflow: body.workflow as WorkflowKind, renderInBrowser: true });
      return json(res, 200, resObj);
    }
    if (req.method === 'GET' && (p === '/' || p === '/studio')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(STUDIO_HTML);
      return;
    }
    json(res, 404, { error: 'Not found' });
  } catch (err) {
    // The detail (it can hold file paths) goes to this console, the caller gets an id to match it.
    const id = crypto.randomBytes(4).toString('hex');
    console.error(`[${id}]`, err);
    if (!res.headersSent) json(res, (err as Error).message === 'Request body too large' ? 413 : 500, { error: 'Something went wrong on the DI server.', id });
  }
});

server.requestTimeout = 10 * 60 * 1000;
server.listen(PORT, HOST, () => {
  const where = `http://${HOST === '::1' ? '[::1]' : HOST}:${PORT}`;
  console.log(`DESIGN INTELLIGENCE ${DI_VERSION} running at ${where}`);
  console.log(`  Studio  ${where}/`);
  console.log(`  MCP     ${where}/mcp   (Streamable HTTP)`);
  console.log(`  OpenAPI ${where}/openapi.json`);
  if (TOKEN) console.log('  Auth    Bearer token required (or /t/<token>/ path prefix).');
});
