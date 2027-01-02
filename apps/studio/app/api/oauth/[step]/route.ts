/** /oauth/register, /oauth/authorize and /oauth/token: the open sign-in described in lib/oauth. */
import { pkceOk, redirectOk, sign, verify } from '@/lib/oauth';
import { clientIp, limiter } from '@/lib/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const perMinute = limiter(30, 60_000);
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type, authorization, mcp-protocol-version' };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { ...CORS, 'cache-control': 'no-store' } });
const fail = (error: string, description: string) => json({ error, error_description: description }, 400);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

type Ctx = { params: Promise<{ step: string }> };

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

function asked(q: URLSearchParams) {
  const client = verify<{ uris: string[] }>('client', q.get('client_id') ?? '');
  const uri = q.get('redirect_uri') ?? '';
  const challenge = q.get('code_challenge') ?? '';
  if (!client || !client.uris.includes(uri)) return null;
  if (q.get('response_type') !== 'code' || q.get('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43,128}$/.test(challenge)) return null;
  return { uri, challenge, state: q.get('state') };
}

/** One button, naming where the person will be sent, so no link can bounce them somewhere silently. */
export async function GET(req: Request, { params }: Ctx) {
  if ((await params).step !== 'authorize') return new Response('Not found', { status: 404 });
  const url = new URL(req.url);
  const a = asked(url.searchParams);
  if (!a) return new Response('This sign-in link is not valid. Add the connector again from your AI app.', { status: 400 });
  const to = new URL(a.uri);
  const fields = [...url.searchParams].map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('');
  const page = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connect Design Intelligence</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#07080f;color:#f3f4f8;font:16px/1.5 system-ui,sans-serif}main{max-width:360px;padding:32px;text-align:center}button{margin-top:16px;width:100%;padding:12px;border:0;border-radius:10px;background:#5a5cff;color:#fff;font:600 16px system-ui;cursor:pointer}small{color:#a4a7b8}</style><main><h1>Connect Design Intelligence</h1><p>No account or password needed.</p><form method="post" action="/oauth/authorize">${fields}<button>Connect</button></form><p><small>You will return to ${esc(to.host || to.protocol)}.</small></p></main></html>`;
  return new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" } });
}

export async function POST(req: Request, { params }: Ctx) {
  const { step } = await params;
  if (!perMinute(clientIp(req))) return json({ error: 'temporarily_unavailable' }, 429);
  const type = req.headers.get('content-type') ?? '';
  const raw = await req.text();
  if (raw.length > 8000) return fail('invalid_request', 'Too large.');

  if (step === 'register') {
    let b: { redirect_uris?: unknown; client_name?: unknown };
    try {
      b = JSON.parse(raw);
    } catch {
      return fail('invalid_client_metadata', 'Send JSON.');
    }
    const uris = Array.isArray(b.redirect_uris) ? b.redirect_uris.slice(0, 8) : [];
    if (!uris.length || !uris.every(redirectOk)) return fail('invalid_redirect_uri', 'Give https, loopback or app redirect URIs.');
    return json({ client_id: sign('client', { uris }, 10 * 365 * 86400), client_id_issued_at: Math.floor(Date.now() / 1000), redirect_uris: uris, client_name: typeof b.client_name === 'string' ? b.client_name.slice(0, 100) : undefined, grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' }, 201);
  }

  const q = type.includes('application/json') ? new URLSearchParams(Object.entries(JSON.parse(raw || '{}') as Record<string, string>)) : new URLSearchParams(raw);

  if (step === 'authorize') {
    const a = asked(q);
    if (!a) return new Response('This sign-in link is not valid.', { status: 400 });
    const back = new URL(a.uri);
    back.searchParams.set('code', sign('code', { uri: a.uri, challenge: a.challenge }, 300));
    if (a.state) back.searchParams.set('state', a.state);
    return new Response(null, { status: 303, headers: { location: back.toString(), 'cache-control': 'no-store' } });
  }

  if (step === 'token') {
    const tokens = () => json({ access_token: sign('access', {}, 30 * 86400), token_type: 'Bearer', expires_in: 30 * 86400, refresh_token: sign('refresh', {}, 365 * 86400), scope: 'design' });
    if (q.get('grant_type') === 'refresh_token') return verify('refresh', q.get('refresh_token') ?? '') ? tokens() : fail('invalid_grant', 'Connect again.');
    if (q.get('grant_type') !== 'authorization_code') return fail('unsupported_grant_type', 'Use authorization_code.');
    const code = verify<{ uri: string; challenge: string }>('code', q.get('code') ?? '');
    if (!code || (q.get('redirect_uri') && q.get('redirect_uri') !== code.uri) || !pkceOk(q.get('code_verifier') ?? '', code.challenge)) return fail('invalid_grant', 'That code is not valid.');
    return tokens();
  }
  return new Response('Not found', { status: 404 });
}
