/**
 * "Open" OAuth. DI's connector needs no account, but some apps will only add a server they can sign in to (ChatGPT's
 * form starts on OAuth and stops with "Couldn't discover OAuth settings"). This answers that handshake: anyone may
 * register and connect, and the token grants nothing a caller without one doesn't already have.
 *
 * Stateless: a client id and a code are signed text, so any server instance accepts them.
 */
import crypto from 'node:crypto';

const SECRET = () =>
  crypto
    .createHash('sha256')
    .update(`di-open-oauth|${process.env.DI_KEY_SECRET ?? process.env.DI_LEARN_GITHUB_TOKEN ?? process.env.DI_SHARE_GITHUB_TOKEN ?? 'local'}`)
    .digest();

const mac = (body: string) => crypto.createHmac('sha256', SECRET()).update(body).digest('base64url');

export function sign(kind: string, data: Record<string, unknown>, ttlSeconds: number): string {
  const body = Buffer.from(JSON.stringify({ ...data, k: kind, exp: Math.floor(Date.now() / 1000) + ttlSeconds })).toString('base64url');
  return `${body}.${mac(body)}`;
}

export function verify<T>(kind: string, token: string): T | null {
  const [body, tag] = String(token).split('.');
  if (!body || !tag) return null;
  const want = Buffer.from(mac(body));
  const got = Buffer.from(tag);
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
  try {
    const d = JSON.parse(Buffer.from(body, 'base64url').toString()) as { k: string; exp: number };
    return d.k === kind && d.exp > Date.now() / 1000 ? (d as T) : null;
  } catch {
    return null;
  }
}

/** Where a code may be sent: https, a loopback address, or an app's own scheme. Never a script or file link. */
export function redirectOk(uri: unknown): uri is string {
  if (typeof uri !== 'string' || uri.length > 600) return false;
  try {
    const u = new URL(uri);
    if (u.hash || u.username || u.password) return false;
    if (u.protocol === 'https:') return true;
    if (u.protocol === 'http:') return ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
    return !['javascript:', 'data:', 'file:', 'vbscript:', 'blob:', 'about:'].includes(u.protocol);
  } catch {
    return false;
  }
}

export const pkceOk = (verifier: string, challenge: string) => crypto.createHash('sha256').update(verifier).digest('base64url') === challenge;

export const serverMetadata = (site: string) => ({
  issuer: site,
  authorization_endpoint: `${site}/oauth/authorize`,
  token_endpoint: `${site}/oauth/token`,
  registration_endpoint: `${site}/oauth/register`,
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code', 'refresh_token'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: ['none'],
  scopes_supported: ['design'],
});

export const resourceMetadata = (site: string, path: string) => ({
  resource: `${site}${path}`,
  authorization_servers: [site],
  scopes_supported: ['design'],
  bearer_methods_supported: ['header'],
  resource_name: 'DESIGN INTELLIGENCE (DI)',
  resource_documentation: `${site}/connect`,
});
