/**
 * The user's own design reference: a website URL, a DESIGN.md (pasted or uploaded) or an image. DI reads it into a
 * short design description the agent designs from, so the result is clearly in that style but for the user's brand.
 *
 * A URL is fetched once, server-side, over https only (no private hosts), with tight time and size limits; DI reads
 * its colours, fonts, radius and heading structure from the HTML and up to three stylesheets. Nothing is stored.
 */
import { describeDesign } from './critic';
import { guardedFetch } from './netGuard';

export interface UserReference {
  kind: 'url' | 'md' | 'image';
  value: string;
  name?: string;
}

const MAX_MD = 20_000;
const MAX_IMAGE = 1_500_000;
const UA = 'Mozilla/5.0 (compatible; DI-Studio reference reader)';

/** Only public https pages: no IP literals, localhost or internal names. */
export function safeUrl(raw: string): URL | null {
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  u.protocol = 'https:';
  const h = u.hostname.toLowerCase();
  if (!h.includes('.') || /^[\d.]+$/.test(h) || h.includes(':') || /(^|\.)(localhost|local|internal|intranet|lan|home|corp)$/.test(h) || /^\[/.test(h)) return null;
  if (u.username || u.password || (u.port && u.port !== '443')) return null;
  return u;
}

async function get(url: URL, limit: number, signal: AbortSignal): Promise<string> {
  // Every hop, redirects included, must resolve to a public address (no cloud metadata, no private network).
  const res = await guardedFetch(url, { headers: { 'user-agent': UA, accept: 'text/html,text/css,*/*;q=0.5' }, signal }, { httpsOnly: true });
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let out = '';
  while (out.length < limit) {
    const { value, done } = await reader.read();
    if (done) break;
    out += dec.decode(value, { stream: true });
  }
  void reader.cancel().catch(() => {});
  return out.slice(0, limit);
}

const top = (xs: string[], n: number) => {
  const m = new Map<string, number>();
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, c]) => `${k} (${c}x)`);
};
const strip = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();

/** Colours, fonts, radius and structure of a public web page, as a design description. */
export async function readSite(raw: string, signal: AbortSignal): Promise<{ name: string; guide: string } | null> {
  const page = await fetchSite(raw, signal);
  return page ? siteGuide(page.url, page.html, page.css) : null;
}

/** A public page's HTML and up to three of its stylesheets. */
export async function fetchSite(raw: string, signal: AbortSignal): Promise<{ url: URL; html: string; css: string } | null> {
  const url = safeUrl(raw);
  if (!url) return null;
  const html = await get(url, 1_500_000, signal);
  let css = '';
  const sheets = [...html.matchAll(/<link[^>]+rel=["']?stylesheet["']?[^>]*>/gi)].map((m) => m[0].match(/href=["']([^"']+)/i)?.[1]).filter((h): h is string => !!h && !/fonts\.googleapis/.test(h)).slice(0, 3);
  for (const h of sheets) {
    const u = safeUrl(new URL(h, url).toString());
    if (u) css += '\n' + (await get(u, 400_000, signal).catch(() => ''));
  }
  return { url, html, css };
}

/** The design description of a page from its HTML and stylesheets (no network). */
export function siteGuide(url: URL, html: string, sheetCss = ''): { name: string; guide: string } | null {
  const title = strip(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').slice(0, 90);
  const desc = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)/i)?.[1]?.slice(0, 200) ?? '';
  const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n') + '\n' + [...html.matchAll(/style="([^"]+)"/gi)].map((m) => m[1]).join(';') + '\n' + sheetCss;
  const gfonts = [...html.matchAll(/fonts\.googleapis\.com\/css2?\?([^"'>\s]+)/gi)].flatMap((m) => [...decodeURIComponent(m[1]).matchAll(/family=([^:&;]+)/g)].map((f) => f[1].replace(/\+/g, ' ')));
  const colours = (css.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b|rgba?\([^)]+\)|oklch\([^)]+\)|hsla?\([^)]+\)/gi) ?? []).map((c) => c.toLowerCase().replace(/\s+/g, ''));
  const vars = [...css.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-f]{3,8}|rgba?\([^)]+\)|oklch\([^)]+\)|hsla?\([^)]+\))/gi)].map((m) => `${m[1]}: ${m[2]}`);
  const fonts = (css.match(/font-family\s*:\s*([^;}]+)/gi) ?? []).map((f) => f.replace(/font-family\s*:\s*/i, '').split(',')[0].replace(/["']/g, '').trim()).filter((f) => !/^(inherit|var\(|initial|-apple-system|system-ui|sans-serif|serif|monospace)/i.test(f));
  const radii = (css.match(/border-radius\s*:\s*([^;}]+)/gi) ?? []).map((r) => r.replace(/border-radius\s*:\s*/i, '').trim()).filter((r) => !/var\(|inherit|^0$/.test(r));
  const heads = [...html.matchAll(/<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => `h${m[1]} "${strip(m[2]).slice(0, 70)}"`).filter((h) => h.length > 7).slice(0, 10);
  const sections = (html.match(/<(section|header|footer|nav|main|article|aside)\b/gi) ?? []).map((t) => t.slice(1).toLowerCase());
  if (!colours.length && !fonts.length && !heads.length) return null;
  const guide = [
    `Website ${url.hostname}${title ? `, "${title}"` : ''}.${desc ? ` ${desc}` : ''}`,
    vars.length ? `Colour variables (their system): ${[...new Set(vars)].slice(0, 18).join('; ')}` : '',
    colours.length ? `Colours by how often they are used: ${top(colours, 12).join(', ')}` : '',
    fonts.length || gfonts.length ? `Fonts: ${[...new Set([...gfonts, ...top(fonts, 5).map((f) => f.replace(/ \(\d+x\)$/, ''))])].slice(0, 6).join(', ')}` : '',
    radii.length ? `Corner radius: ${top(radii, 4).join(', ')}` : '',
    sections.length ? `Page landmarks in order: ${sections.slice(0, 24).join(' > ')}` : '',
    heads.length ? `Headings (to read their structure and voice, never to copy): ${heads.join(' / ')}` : '',
  ].filter(Boolean).join('\n');
  return { name: title || url.hostname, guide };
}

/** Reads the user's reference into { name, guide }, or null when it can't be read. */
export async function resolveUserReference(r: UserReference | undefined, signal: AbortSignal): Promise<{ name: string; guide: string; via: string } | null> {
  if (!r || typeof r.value !== 'string' || !r.value.trim()) return null;
  const sig = AbortSignal.any([signal, AbortSignal.timeout(25_000)]);
  try {
    if (r.kind === 'md') {
      const text = r.value.slice(0, MAX_MD);
      const name = r.name || text.match(/^name:\s*(.+)$/m)?.[1]?.trim() || text.match(/^#\s+(.+)$/m)?.[1]?.trim() || 'your DESIGN.md';
      return { name: name.slice(0, 80), guide: text.slice(0, 6000), via: 'DESIGN.md' };
    }
    if (r.kind === 'url') {
      const site = await readSite(r.value.slice(0, 2000), sig);
      return site ? { ...site, via: 'website' } : null;
    }
    if (r.kind === 'image' && r.value.length <= MAX_IMAGE) {
      const d = await describeDesign(r.value, sig);
      return d ? { name: r.name || 'your image', guide: d.text, via: 'image' } : null;
    }
  } catch {
    return null;
  }
  return null;
}

/** The user's reference as a prompt block: their look, their brand. */
export function userReferenceBlock(ref: { name: string; guide: string; via: string }): string {
  return `THE USER'S REFERENCE (they attached a ${ref.via}: ${ref.name}). Make the design clearly in this style: its palette, type, layout, density, component treatment and imagery, applied to THEIR brand and brief. You may override DI's colour, font and radius tokens in a :root block at the top of your <style> to match it, and load its fonts (or the closest Google Fonts) with one @import url(https://fonts.googleapis.com/css2?...). Keep text contrast at WCAG AA. Never copy its brand name, logo, product names or text.\n${ref.guide}`;
}
