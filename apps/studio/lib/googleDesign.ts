/**
 * A small client for Google's public design MCP server (keyless): font search and description, and Material
 * colour schemes from a key colour. Every call is cached for a day and capped at a few seconds; when the server is
 * slow, down or changes shape, callers get null and fall back to DI's own catalogue and engine.
 */

const ENDPOINT = process.env.DI_GOOGLE_DESIGN_MCP ?? 'https://design.googleapis.com/mcp';
const TTL_MS = 24 * 3600_000;
const cache = new Map<string, { at: number; value: unknown }>();
let failedUntil = 0; // after a failure, skip the server for a minute instead of slowing every request

async function callTool(name: string, args: Record<string, unknown>, timeoutMs = 6000): Promise<string | null> {
  const key = `${name}:${JSON.stringify(args)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as string | null;
  if (Date.now() < failedUntil || process.env.DI_GOOGLE_DESIGN === 'off') return null;
  try {
    const r = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    let raw = await r.text();
    // The server may answer as an event stream: take the JSON of the first data line.
    if (!raw.trimStart().startsWith('{')) raw = raw.split('\n').find((l) => l.startsWith('data:'))?.slice(5) ?? '';
    const res = JSON.parse(raw) as { result?: { isError?: boolean; content?: Array<{ type: string; text?: string }> } };
    const text = res.result && !res.result.isError ? res.result.content?.find((c) => c.type === 'text')?.text ?? null : null;
    cache.set(key, { at: Date.now(), value: text });
    if (cache.size > 500) cache.delete(cache.keys().next().value as string);
    return text;
  } catch {
    failedUntil = Date.now() + 60_000;
    return null;
  }
}

const json = <T>(t: string | null): T | null => {
  if (!t) return null;
  try {
    return JSON.parse(t) as T;
  } catch {
    return null;
  }
};

export interface FontFacts {
  family: string;
  categories: string[]; // e.g. /Serif/Old Style Garalde, /Expressive/Calm
  variable: boolean;
  axes: string[];
}

/** What Google knows about a font family: its classification and mood tags, and whether it is variable. */
export async function describeFont(family: string): Promise<FontFacts | null> {
  const d = json<{ description?: string }>(await callTool('describe_font', { fontFamily: family, platform: 'PLATFORM_WEB' }));
  const text = d?.description ?? '';
  if (!text) return null;
  const cats = text.match(/Internal categorizations:\s*\[([^\]]*)\]/)?.[1]?.split(',').map((s) => s.trim()).filter(Boolean) ?? [];
  const axes = [...new Set([...text.matchAll(/\((wght|wdth|opsz|slnt|ital|SOFT|WONK|GRAD|XTRA|YOPQ|CASL|MONO|CRSV|ROND|FILL)\)/g)].map((m) => m[1]))];
  return { family, categories: cats, variable: /variable font/i.test(text) || axes.length > 0, axes };
}

/** Font families Google files under the given categories (like "/Expressive/Calm" or "/Sans/Geometric"). */
export async function searchFonts(categories: string[], languages?: string[]): Promise<string[] | null> {
  const t = await callTool('search_fonts', { platform: 'PLATFORM_WEB', categories, ...(languages?.length ? { languages } : {}) });
  const d = json<{ fontFamilies?: Array<{ name?: string; family?: string } | string>; fonts?: Array<{ name?: string; family?: string }> }>(t);
  const list = d?.fontFamilies ?? d?.fonts;
  if (Array.isArray(list)) return list.map((f) => (typeof f === 'string' ? f : f.family ?? f.name ?? '')).filter(Boolean);
  // Some answers are plain text, one family per line.
  return t ? t.split('\n').map((l) => l.replace(/^[-*\d.\s]+/, '').trim()).filter((l) => /^[A-Z][\w ]{1,40}$/.test(l)) : null;
}

/** A Material colour scheme from a key colour: role name to hex, for light or dark. */
export async function colorScheme(primary: string, dark = false): Promise<Record<string, string> | null> {
  const t = await callTool('generate_color_scheme', { primaryKey: primary, optionalTheme: dark ? 'DARK' : 'LIGHT', optionalSchemeVariant: 'FIDELITY' });
  const d = json<Record<string, unknown>>(t);
  if (!d) return null;
  const flat: Record<string, string> = {};
  const walk = (o: unknown, pre = '') => {
    if (!o || typeof o !== 'object') return;
    for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
      if (typeof v === 'string' && /^#[0-9a-f]{6,8}$/i.test(v)) flat[pre + k] = v.slice(0, 7).toLowerCase();
      else walk(v, '');
    }
  };
  walk(d);
  return Object.keys(flat).length ? flat : null;
}
