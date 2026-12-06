/**
 * Brand onboarding: a brand kit read from a public website or from the brand's own files (a DESIGN.md, a tokens
 * JSON or a CSS file). A kit holds the brand's name, key colours, fonts, corner radius and logo, plus a full colour
 * scheme built from the primary colour (Google's design MCP when it answers, DI's own maths when it doesn't).
 *
 * The Studio keeps kits in the browser and designs with one as the user's reference and brand colour.
 */
import fonts from './fonts.json';
import { colorScheme } from './googleDesign';

export interface BrandKit {
  name: string;
  source: string; // the site's host, or the file's name
  primary: string;
  accent?: string;
  neutrals: string[]; // darkest first
  fonts: { display?: string; body?: string; others: string[] };
  radius?: string;
  logo?: string;
  scheme?: Record<string, string>; // role -> hex
  schemeVia?: 'google' | 'local';
}

const CATALOGUE = new Set(fonts.fonts.map((f) => f.family.toLowerCase()));

const hex2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');

/** Any CSS colour we can read (hex, rgb, hsl) as #rrggbb, or null. */
export function toHex(c: string): string | null {
  const s = c.trim().toLowerCase();
  let m = s.match(/^#([0-9a-f]{3})$/);
  if (m) return '#' + m[1].split('').map((x) => x + x).join('');
  m = s.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/);
  if (m) return m[2] && parseInt(m[2], 16) < 128 ? null : `#${m[1]}`;
  m = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?/);
  if (m) {
    if (m[4] && parseFloat(m[4]) / (m[4].endsWith('%') ? 100 : 1) < 0.5) return null;
    return `#${hex2(+m[1])}${hex2(+m[2])}${hex2(+m[3])}`;
  }
  m = s.match(/^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%/);
  if (m) {
    const h = +m[1] / 360, sat = +m[2] / 100, l = +m[3] / 100;
    const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat, p = 2 * l - q;
    const f = (t: number) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return `#${hex2(f(h + 1 / 3) * 255)}${hex2(f(h) * 255)}${hex2(f(h - 1 / 3) * 255)}`;
  }
  return null;
}

function hsl(hex: string): { s: number; l: number; h: number } {
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { s, l, h: (h * 60 + 360) % 360 };
}

/** The brand's colours from everything a page or file uses: the most used saturated colour is the primary. */
export function pickColours(raw: string[], preferred: string[] = []): { primary: string; accent?: string; neutrals: string[] } | null {
  const count = new Map<string, number>();
  for (const c of raw) {
    const h = toHex(c);
    if (h) count.set(h, (count.get(h) ?? 0) + 1);
  }
  // Colours named like brand tokens (--primary, --brand, "accent") count extra.
  for (const c of preferred) {
    const h = toHex(c);
    if (h) count.set(h, (count.get(h) ?? 0) + 6);
  }
  const ranked = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([h]) => h);
  const vivid = ranked.filter((h) => { const x = hsl(h); return x.s > 0.28 && x.l > 0.18 && x.l < 0.82; });
  const neutrals = ranked.filter((h) => hsl(h).s <= 0.28 || hsl(h).l <= 0.12 || hsl(h).l >= 0.94).slice(0, 4).sort((a, b) => hsl(a).l - hsl(b).l);
  if (!vivid.length && !ranked.length) return null;
  const primary = vivid[0] ?? ranked[0];
  const accent = vivid.find((h) => Math.abs(hsl(h).h - hsl(primary).h) > 40);
  return { primary, accent, neutrals };
}

/** Font families a page or file names, most used first, with the catalogue's families preferred for display. */
export function pickFonts(families: string[]): BrandKit['fonts'] {
  const count = new Map<string, number>();
  for (const f of families) {
    const n = f.replace(/["']/g, '').split(',')[0].trim();
    if (!n || /^(inherit|initial|var\(|-apple-system|system-ui|sans-serif|serif|monospace|blinkmacsystemfont|segoe ui|helvetica|arial|times|courier|ui-)/i.test(n)) continue;
    count.set(n, (count.get(n) ?? 0) + 1);
  }
  const ranked = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([f]) => f);
  return { display: ranked[0], body: ranked[1] ?? ranked[0], others: ranked.slice(2, 6) };
}

const LOGO = [
  /<link[^>]+rel=["'][^"']*apple-touch-icon[^"']*["'][^>]*href=["']([^"']+)/i,
  /<img[^>]+(?:class|id|alt)=["'][^"']*logo[^"']*["'][^>]*src=["']([^"']+)/i,
  /<img[^>]+src=["']([^"']*logo[^"']*)["']/i,
  /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i,
  /<link[^>]+rel=["'](?:shortcut )?icon["'][^>]*href=["']([^"']+\.(?:svg|png))/i,
];

/** A kit from a page's HTML and CSS (no network). */
export function kitFromPage(url: URL, html: string, css: string): BrandKit | null {
  const all = css + '\n' + [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n') + '\n' + [...html.matchAll(/style="([^"]+)"/gi)].map((m) => m[1]).join(';');
  const colours = all.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]+\)|hsla?\([^)]+\)/gi) ?? [];
  const brandVars = [...all.matchAll(/--[\w-]*(?:primary|brand|accent|main|key)[\w-]*\s*:\s*(#[0-9a-f]{3,8}|rgba?\([^)]+\)|hsla?\([^)]+\))/gi)].map((m) => m[1]);
  const theme = html.match(/<meta[^>]+name=["']theme-color["'][^>]+content=["']([^"']+)/i)?.[1];
  const picked = pickColours(colours, [...brandVars, ...(theme ? [theme] : [])]);
  if (!picked) return null;
  const gfonts = [...html.matchAll(/fonts\.googleapis\.com\/css2?\?([^"'>\s]+)/gi)].flatMap((m) => [...decodeURIComponent(m[1]).matchAll(/family=([^:&;]+)/g)].map((f) => f[1].replace(/\+/g, ' ')));
  const families = [...(all.match(/font-family\s*:\s*[^;}]+/gi) ?? []).map((f) => f.replace(/font-family\s*:\s*/i, '')), ...gfonts, ...gfonts];
  // Headings name the display face; body and html name the reading face.
  const ruleFont = (sel: RegExp) => [...all.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter((m) => sel.test(m[1])).map((m) => m[2].match(/font-family\s*:\s*([^;]+)/i)?.[1]).filter((f): f is string => !!f);
  const headFonts = pickFonts(ruleFont(/(^|[\s,])(h1|h2|\.?(display|heading|headline|title|hero))\b/i));
  const bodyFonts = pickFonts(ruleFont(/(^|[\s,])(body|html|p)\s*($|,)/i));
  const radii = (all.match(/border-radius\s*:\s*(\d+(?:\.\d+)?(?:px|rem))/gi) ?? []).map((r) => r.replace(/border-radius\s*:\s*/i, ''));
  const radius = radii.length ? [...radii.reduce((m, r) => m.set(r, (m.get(r) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1])[0][0] : undefined;
  let logo: string | undefined;
  for (const re of LOGO) {
    const m = html.match(re)?.[1];
    if (m && !/^data:/.test(m)) {
      try { logo = new URL(m.replace(/&amp;/g, '&').replace(/&#38;/g, '&'), url).toString(); break; } catch { /* next */ }
    }
  }
  const title = (html.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)/i)?.[1] ?? html.match(/<title[^>]*>([^<]*)/i)?.[1] ?? url.hostname).split(/[|·–—-]/)[0].trim().slice(0, 60);
  return { name: title || url.hostname, source: url.hostname, ...picked, fonts: (() => { const all = pickFonts(families); return { display: headFonts.display ?? all.display, body: bodyFonts.display ?? (all.display !== headFonts.display ? all.display : all.body), others: all.others }; })(), radius, logo: logo?.startsWith('https://') ? logo : undefined };
}

/** A kit from the brand's own file: a DESIGN.md, tokens JSON, or CSS. */
export function kitFromFile(name: string, text: string): BrandKit | null {
  const t = text.slice(0, 200_000);
  const colours = t.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b|rgba?\([^)]+\)|hsla?\([^)]+\)/gi) ?? [];
  const brand = [...t.matchAll(/(?:primary|brand|accent|main|key)[\w\s"'-]{0,24}[:=]\s*["']?(#[0-9a-f]{3,8}|rgba?\([^)]+\))/gi)].map((m) => m[1]);
  const picked = pickColours(colours, brand);
  if (!picked) return null;
  const families = [
    ...(t.match(/font-family\s*:\s*[^;}\n]+/gi) ?? []).map((f) => f.replace(/font-family\s*:\s*/i, '')),
    ...[...t.matchAll(/(?:fontFamily|font[-_ ]?family|display|heading|body|text)["']?\s*[:=]\s*["']([A-Z][\w ]{2,40})["']/g)].map((m) => m[1]),
    ...[...t.matchAll(/(?:^|\n)\s*[-*]?\s*(?:display|heading|headline|body|text)(?: font| face)?\s*[:-]\s*([A-Z][\w ]{2,40})/gi)].map((m) => m[1].trim()),
  ];
  const named = t.match(/^name:\s*(.+)$/m)?.[1] ?? t.match(/^#\s+(.+)$/m)?.[1] ?? name.replace(/\.(md|json|css|txt)$/i, '');
  const radius = t.match(/radius["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?(?:px|rem))/i)?.[1];
  return { name: named.trim().slice(0, 60), source: name.slice(0, 80), ...picked, fonts: pickFonts(families), radius };
}

/** Adds the full colour scheme: Google's Material scheme when the server answers, else DI's own tonal steps. */
export async function withScheme(kit: BrandKit): Promise<BrandKit> {
  const g = await colorScheme(kit.primary).catch(() => null);
  if (g?.primary && g.background && g.on_background) {
    const keep = ['primary', 'on_primary', 'primary_container', 'on_primary_container', 'secondary', 'tertiary', 'background', 'on_background', 'surface', 'surface_container', 'on_surface', 'on_surface_variant', 'outline', 'outline_variant'];
    return { ...kit, scheme: Object.fromEntries(keep.filter((k) => g[k]).map((k) => [k, g[k]])), schemeVia: 'google' };
  }
  const { h, s } = hsl(kit.primary);
  const tone = (l: number, sat = s) => toHex(`hsl(${h.toFixed(0)}, ${(Math.min(sat, 1) * 100).toFixed(0)}%, ${(l * 100).toFixed(0)}%)`)!;
  return {
    ...kit,
    scheme: { primary: kit.primary, on_primary: hsl(kit.primary).l > 0.6 ? '#111111' : '#ffffff', primary_container: tone(0.9), on_primary_container: tone(0.15), background: tone(0.98, s * 0.2), on_background: tone(0.1, s * 0.15), surface: tone(0.96, s * 0.2), outline: tone(0.5, s * 0.15) },
    schemeVia: 'local',
  };
}

/** The kit as a DESIGN.md the designer follows (the Studio sends it as the user's reference). */
export function kitDesignMd(k: BrandKit): string {
  const inCat = (f?: string) => (f ? (CATALOGUE.has(f.toLowerCase()) ? f : `${f} (load it from Google Fonts if it is there, else use the closest match)`) : '');
  return [
    `---\nname: ${k.name}\n---`,
    `# ${k.name} brand kit`,
    `Read from ${k.source}. Design in this brand: its colours, type and corner shape, applied to the brief.`,
    '## Colour',
    `- Primary: ${k.primary}${k.accent ? `\n- Accent: ${k.accent}` : ''}`,
    k.neutrals.length ? `- Neutrals: ${k.neutrals.join(', ')}` : '',
    k.scheme ? `- Scheme roles: ${Object.entries(k.scheme).map(([r, h]) => `${r} ${h}`).join(', ')}` : '',
    '## Type',
    k.fonts.display ? `- Display: ${inCat(k.fonts.display)}` : '- Display: DI picks one to suit the brand',
    k.fonts.body && k.fonts.body !== k.fonts.display ? `- Body: ${inCat(k.fonts.body)}` : '',
    k.radius ? `## Shape\n- Corner radius: ${k.radius}` : '',
    k.logo ? `## Logo\n- ${k.logo} (place it as an <img> where a logo belongs)` : '',
  ].filter(Boolean).join('\n');
}
