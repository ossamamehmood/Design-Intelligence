/**
 * Request checks for DI's local HTTP server (src/server.ts), kept apart so they can be tested without a socket.
 *
 * - Host: with no token, only loopback names (and hosts the owner lists) are served. A page that rebinds its own
 *   domain to 127.0.0.1 still sends its own name as Host, so DNS rebinding gets nothing.
 * - Origin: a browser request from another site is refused on every route, not only /mcp. "null" (a sandboxed frame
 *   or a file) counts as another site.
 * - Content type: a POST must say application/json, which a page can only send after a CORS preflight that this
 *   server never grants. A text/plain "simple" request from another site is refused.
 * - Token: at least 32 characters, and repeated wrong tokens from one address are slowed down.
 */

const LOOPBACK_NAMES = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export const MIN_TOKEN = 32;

/** The host name of a Host header ("localhost:7777" → "localhost", "[::1]:7777" → "[::1]"). */
export function hostName(header: string | undefined): string {
  const h = (header ?? '').trim().toLowerCase();
  if (h.startsWith('[')) return h.slice(0, h.indexOf(']') + 1);
  return h.split(':')[0];
}

/** Whether a request's Host may be served. With a token, the token protects the server and any host is fine. */
export function hostAllowed(header: string | undefined, opts: { token: boolean; extra: string[] }): boolean {
  if (opts.token) return true;
  const name = hostName(header);
  return LOOPBACK_NAMES.has(name) || opts.extra.map((x) => hostName(x)).includes(name);
}

/** Whether a browser Origin may call this server. No Origin (curl, MCP clients, server code) is fine. */
export function originAllowed(origin: string | undefined, host: string | undefined, extra: string[]): boolean {
  if (origin == null || origin === '') return true;
  if (origin === 'null') return false;
  let o: URL;
  try {
    o = new URL(origin);
  } catch {
    return false;
  }
  if (extra.includes(origin)) return true;
  // Same origin: the page this server served (its own Studio) calling its own API.
  if (host && o.host.toLowerCase() === (host ?? '').toLowerCase()) return true;
  return LOOPBACK_NAMES.has(o.hostname.toLowerCase()) && LOOPBACK_NAMES.has(hostName(host));
}

/** A POST body must be declared JSON (forces a CORS preflight for any cross-site page). */
export const isJson = (contentType: string | undefined) => /^application\/json\b/i.test((contentType ?? '').trim());

/** Wrong-token throttle: after `max` failures within `windowMs`, one address waits until the window passes. */
export class AuthThrottle {
  private fails = new Map<string, { n: number; since: number }>();
  constructor(private max = 10, private windowMs = 60_000) {}
  blocked(ip: string, now = Date.now()): boolean {
    const f = this.fails.get(ip);
    if (!f) return false;
    if (now - f.since > this.windowMs) {
      this.fails.delete(ip);
      return false;
    }
    return f.n >= this.max;
  }
  fail(ip: string, now = Date.now()): void {
    const f = this.fails.get(ip);
    if (!f || now - f.since > this.windowMs) this.fails.set(ip, { n: 1, since: now });
    else f.n++;
    // Drop stale entries one by one rather than clearing everyone's count.
    if (this.fails.size > 5000) for (const [k, v] of this.fails) if (now - v.since > this.windowMs) this.fails.delete(k);
  }
  ok(ip: string): void {
    this.fails.delete(ip);
  }
}

/** Deliverable HTML runs in an opaque origin: its scripts work but cannot reach this server as itself. */
export const FILES_CSP = "sandbox allow-scripts allow-popups allow-forms allow-modals; default-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://fonts.gstatic.com data:; img-src 'self' data:; script-src 'self' 'unsafe-inline'";

const WORKFLOWS = new Set(['brand-identity', 'saas-product', 'responsive-web', 'design-system', 'ux-research', 'ux-improvement', 'social-campaign', 'motion-interactive']);

/** The legacy /api/produce body, checked: known workflow, short plain strings. Null when it is not valid. */
export function readProduceBody(raw: string): { workflow: string; title: string; description: string } | null {
  let b: unknown;
  try {
    b = raw ? JSON.parse(raw) : {};
  } catch {
    return null;
  }
  if (!b || typeof b !== 'object' || Array.isArray(b)) return null;
  const { workflow, title, description } = b as Record<string, unknown>;
  if (workflow != null && (typeof workflow !== 'string' || !WORKFLOWS.has(workflow))) return null;
  if (title != null && typeof title !== 'string') return null;
  if (description != null && typeof description !== 'string') return null;
  return { workflow: (workflow as string) || 'saas-product', title: ((title as string) || 'DI Autonomous Deliverable').slice(0, 200), description: ((description as string) || 'Design deliverable').slice(0, 4000) };
}
