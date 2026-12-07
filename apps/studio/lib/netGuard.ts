/**
 * Outbound requests to addresses a visitor chose (a reference URL, a custom model endpoint) must reach the public
 * internet only. Otherwise a visitor could make DI's server call its own cloud metadata service or a private network
 * (SSRF). Checks: scheme, no credentials or odd ports, no private-looking names, and every DNS answer public. Each
 * redirect hop is checked before it is followed.
 *
 * Checking a name and then letting fetch() resolve it again leaves a gap: a rebinding DNS server can answer with a
 * public address for the check and a private one for the connection. So the address is checked inside the
 * connection itself: pinnedFetch uses an undici Agent whose lookup refuses private answers, and the socket goes to
 * exactly the address that passed.
 *
 * Self-hosters who point DI at Ollama or LM Studio on their own machine set DI_ALLOW_PRIVATE_PROVIDERS=1. Reference
 * URLs never reach private hosts.
 */
import { lookup } from 'node:dns/promises';
import { lookup as lookupCb, type LookupAddress } from 'node:dns';
import { isIP } from 'node:net';
import { Agent, fetch as undiciFetch } from 'undici';

export function isPrivateIp(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
  }
  if (v === 6) {
    const x = ip.toLowerCase();
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(x);
    if (mapped) return isPrivateIp(mapped[1]);
    return x === '::' || x === '::1' || /^f[cd]/.test(x) || /^fe[89ab]/.test(x) || /^ff/.test(x) || x.startsWith('64:ff9b:') || x.startsWith('2001:db8');
  }
  return true;
}

const PRIVATE_NAME = /(^|\.)(localhost|local|internal|intranet|lan|home|corp|localdomain)$/;

/** The URL if it is shaped like a public address, else null. No DNS. */
export function publicShape(raw: string, opts: { httpsOnly?: boolean } = {}): URL | null {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (u.protocol !== 'https:' && (opts.httpsOnly || u.protocol !== 'http:')) return null;
  if (u.username || u.password) return null;
  if (u.port && !['443', '80'].includes(u.port)) return null;
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (isIP(h)) return isPrivateIp(h) ? null : u;
  if (!h.includes('.') || PRIVATE_NAME.test(h)) return null;
  return u;
}

/** The URL if its host resolves only to public addresses. */
export async function publicUrl(raw: string, opts: { httpsOnly?: boolean } = {}): Promise<URL | null> {
  const u = publicShape(raw, opts);
  if (!u) return null;
  const h = u.hostname.replace(/^\[|\]$/g, '');
  if (isIP(h)) return u;
  try {
    const addrs = await lookup(h, { all: true, verbatim: true });
    return addrs.length && addrs.every((a) => !isPrivateIp(a.address)) ? u : null;
  } catch {
    return null;
  }
}

export const privateProvidersAllowed = () => process.env.DI_ALLOW_PRIVATE_PROVIDERS === '1';

type LookupCb = (err: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void;

/** A dns.lookup stand-in that fails when any answer is private, so the connection can only use checked addresses. */
export function publicLookup(host: string, options: { all?: boolean } | number | LookupCb, cb?: LookupCb): void {
  const done = (typeof options === 'function' ? options : cb) as LookupCb;
  const all = typeof options === 'object' && options !== null && Boolean(options.all);
  lookupCb(host, { all: true, verbatim: true }, (err, addrs) => {
    if (err) return done(err, all ? [] : '');
    if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) {
      const e = Object.assign(new Error(`blocked: ${host} resolves to a private address`), { code: 'EPRIVATE' });
      return done(e, all ? [] : '');
    }
    if (all) done(null, addrs);
    else done(null, addrs[0].address, addrs[0].family);
  });
}

let pinned: Agent | null = null;
const pinnedAgent = () => (pinned ??= new Agent({ connect: { lookup: publicLookup as never } }));

/** fetch() whose connections only ever reach public addresses (unless private providers are allowed). */
export function pinnedFetch(url: string | URL, init: RequestInit = {}): Promise<Response> {
  if (privateProvidersAllowed()) return fetch(url, init);
  return undiciFetch(url, { ...(init as object), dispatcher: pinnedAgent() } as never) as unknown as Promise<Response>;
}

/** Is this a base URL DI may send a visitor's model requests to? */
export async function providerUrlOk(raw: string | undefined): Promise<boolean> {
  if (!raw || !/^https?:\/\//i.test(raw)) return false;
  if (privateProvidersAllowed()) return true;
  return Boolean(await publicUrl(raw));
}

/** fetch() that re-checks every redirect hop against publicUrl and pins each connection to a checked address.
 *  HTTPS only unless the caller passes httpsOnly: false. */
export async function guardedFetch(url: URL, init: RequestInit = {}, opts: { httpsOnly?: boolean; hops?: number } = {}): Promise<Response> {
  const o = { ...opts, httpsOnly: opts.httpsOnly !== false };
  let cur = url;
  for (let i = 0; i <= (opts.hops ?? 4); i++) {
    if (!(await publicUrl(cur.href, o))) throw new Error('blocked: not a public address');
    const res = await undiciFetch(cur, { ...(init as object), redirect: 'manual', dispatcher: pinnedAgent() } as never) as unknown as Response;
    const loc = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
    if (!loc) return res;
    void res.body?.cancel().catch(() => {});
    cur = new URL(loc, cur);
  }
  throw new Error('too many redirects');
}
