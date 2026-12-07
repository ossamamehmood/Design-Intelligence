/**
 * The user's own design reference: a website URL, a DESIGN.md (pasted or uploaded) or an image. DI reads it into a
 * short design description the agent designs from, so the result is clearly in that style but for the user's brand.
 *
 * A URL is fetched once, server-side, over https only (no private hosts), with tight time and size limits; DI reads
 * its colours, fonts, radius and heading structure from the HTML and up to three stylesheets. Nothing is stored.
 */
import { describeDesign } from './critic';
import { guardedFetch } from './netGuard';
import { referenceTokens, tokensFromText, describeTokens, type RefTokens } from './refTokens';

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
export async function readSite(raw: string, signal: AbortSignal): Promise<{ name: string; guide: string; tokens: RefTokens; seen: ReferenceSeen } | null> {
  const [page, shot] = await Promise.all([fetchSite(raw, signal).catch(() => null), screenshotLayout(raw, signal).catch(() => null)]);
  const g = page ? siteGuide(page.url, page.html, page.css) : null;
  const css = page ? [...page.html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n') + '\n' + page.css : '';
  // The CSS is exact; the screenshot fills what a script-built page leaves out of its HTML.
  const tokens = { ...(shot ? tokensFromText(shot) : {}), ...(page ? stripEmpty(referenceTokens(page.html, css)) : {}) };
  if (!g && !shot) return null;
  const name = g?.name ?? safeUrl(raw)?.hostname ?? 'the site';
  const guide = [g?.guide, shot ? `How the page looks (read from a screenshot):\n${shot}` : ''].filter(Boolean).join('\n\n');
  const vars = (css.match(/--[\w-]+\s*:/g) ?? []).length;
  return { name, guide, tokens, seen: { sheets: page?.sheets ?? 0, links: page?.links ?? 0, cssKb: Math.round(css.length / 1024), vars, shot: !!shot } };
}

const stripEmpty = (t: RefTokens): RefTokens => Object.fromEntries(Object.entries(t).filter(([, v]) => v != null && v !== '')) as RefTokens;

/**
 * A screenshot of the page from a public screenshot service, read by a free vision model into a layout and style
 * description. Sites built by scripts send almost no CSS in their HTML, so this is often the better read of them.
 */
async function screenshotLayout(raw: string, signal: AbortSignal): Promise<string | null> {
  const url = safeUrl(raw);
  if (!url) return null;
  const shot = new URL(`https://s.wordpress.com/mshots/v1/${encodeURIComponent(url.toString())}`);
  shot.searchParams.set('w', '1280');
  shot.searchParams.set('h', '960');
  // The service answers with a placeholder until the shot is ready: ask a few times, a few seconds apart.
  for (let i = 0; i < 4 && !signal.aborted; i++) {
    const res = await guardedFetch(shot, { signal, redirect: 'follow' }, { httpsOnly: true }).catch(() => null);
    const type = res?.headers.get('content-type') ?? '';
    if (res?.ok && /image\/(jpe?g|png|webp)/.test(type)) {
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 12_000) {
        const d = await describeDesign(`data:${type.split(';')[0]};base64,${buf.toString('base64')}`, signal);
        return d?.text ?? null;
      }
    } else void res?.body?.cancel().catch(() => {});
    await new Promise((r) => setTimeout(r, 3500));
  }
  return null;
}

/**
 * A public page's HTML and its stylesheets. Frameworks split CSS into many small files and the theme (the colour and
 * font variables) is often in a late one, so DI reads up to twenty in parallel and follows their @imports once.
 */
export async function fetchSite(raw: string, signal: AbortSignal): Promise<{ url: URL; html: string; css: string; sheets: number; links: number } | null> {
  const url = safeUrl(raw);
  if (!url) return null;
  const html = await get(url, 1_500_000, signal);
  const hrefs = [...html.matchAll(/<link\b[^>]*>/gi)]
    .map((m) => m[0])
    .filter((l) => /rel=["']?(?:stylesheet|preload)["']?/i.test(l) && (/stylesheet/i.test(l) || /as=["']?style/i.test(l)))
    .map((l) => l.match(/href=["']([^"']+)/i)?.[1])
    .filter((h): h is string => !!h && !/fonts\.googleapis/.test(h));
  const read = (list: string[], base: URL, max: number) =>
    Promise.all([...new Set(list)].slice(0, max).map(async (h) => {
      const u = safeUrl(new URL(h.replace(/&amp;/g, '&'), base).toString());
      return u ? { u, css: await get(u, 600_000, signal).catch(() => '') } : null;
    }));
  const first = (await read(hrefs, url, 20)).filter((x): x is { u: URL; css: string } => !!x && !!x.css);
  const imports = first.flatMap((x) => [...x.css.matchAll(/@import\s+(?:url\()?["']?([^"')\s;]+)/gi)].map((m) => new URL(m[1], x.u).toString())).filter((h) => !/fonts\.googleapis/.test(h));
  const more = imports.length ? (await read(imports, url, 4)).filter((x): x is { u: URL; css: string } => !!x && !!x.css) : [];
  const all = [...first, ...more];
  return { url, html, css: all.map((x) => x.css).join('\n'), sheets: all.length, links: new Set(hrefs).size };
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
/** What DI managed to read of a site: shown with the result so a thin read can be told from a plain site. */
/** What DI could read of a reference site: stylesheets read of those linked, CSS size, custom properties, screenshot. */
export interface ReferenceSeen { sheets: number; links?: number; cssKb: number; vars?: number; shot: boolean }
export interface ResolvedReference { name: string; guide: string; via: string; tokens?: RefTokens; seen?: ReferenceSeen }

export async function resolveUserReference(r: UserReference | undefined, signal: AbortSignal): Promise<ResolvedReference | null> {
  if (!r || typeof r.value !== 'string' || !r.value.trim()) return null;
  const sig = AbortSignal.any([signal, AbortSignal.timeout(25_000)]);
  try {
    if (r.kind === 'md') {
      const text = r.value.slice(0, MAX_MD);
      const name = r.name || text.match(/^name:\s*(.+)$/m)?.[1]?.trim() || text.match(/^#\s+(.+)$/m)?.[1]?.trim() || 'your DESIGN.md';
      return { name: name.slice(0, 80), guide: text.slice(0, 6000), via: 'DESIGN.md', tokens: tokensFromText(text) };
    }
    if (r.kind === 'url') {
      const site = await readSite(r.value.slice(0, 2000), sig);
      return site ? { ...site, via: 'website' } : null;
    }
    if (r.kind === 'image' && r.value.length <= MAX_IMAGE) {
      const d = await describeDesign(r.value, sig);
      return d ? { name: r.name || 'your image', guide: d.text, via: 'image', tokens: tokensFromText(d.text) } : null;
    }
  } catch {
    return null;
  }
  return null;
}

/** The user's reference as a prompt block: their look, their brand. */
export function userReferenceBlock(ref: ResolvedReference): string {
  const set = ref.tokens ? describeTokens(ref.tokens) : '';
  return [
    `THE USER'S REFERENCE (they attached a ${ref.via}: ${ref.name}). This is the most important input after the brief: the person wants THIS look for their own brand. Someone who knows the reference should recognise its style at a glance.`,
    set ? `DI has already set the design tokens to the reference's own values (${set}). Use the token variables everywhere and do not redefine them; any extra colour you need comes from this palette.` : 'Match its palette, fonts and corner radius: put them in a :root block at the top of your <style> and load the fonts (or the closest Google Fonts) with one @import url(https://fonts.googleapis.com/css2?...).',
    'Match it beyond colour: the same layout rhythm and section order, density and white space, heading scale and weight, letter spacing and case, button shape, borders and shadows, card treatment, imagery style and how much decoration it uses. When it is restrained, stay restrained; when it is loud, be loud.',
    'Apply it to THEIR brand and brief. Keep text contrast at WCAG AA. Never copy its brand name, logo, product names or text.',
    ref.guide,
  ].join('\n');
}
