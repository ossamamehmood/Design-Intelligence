/**
 * A reference site's look as DI design tokens: the page colour, text colour, brand accent, light or dark, fonts and
 * corner radius. These replace DI's own palette and type for the design, so a design made "like this site" really
 * uses its colours and fonts instead of DI's defaults with a note asking the model to change them.
 */
import fontsJson from './fonts.json';

export interface RefTokens {
  canvas?: string;
  text?: string;
  accent?: string;
  mode?: 'light' | 'dark';
  display?: string;
  body?: string;
  mono?: string;
  /** What the site called its fonts, before any free stand-in was chosen. */
  fontNames?: string[];
  radius?: number;
}

type RGB = [number, number, number];

const NAMED: Record<string, string> = { white: '#ffffff', black: '#000000' };

const faint = (alpha?: string) => alpha != null && (alpha.endsWith('%') ? parseFloat(alpha) / 100 : parseFloat(alpha)) < 0.8;
const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)));
function fromOklab(L: number, a: number, b: number): RGB {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(toGamma) as RGB;
}
/** CIE Lab (D50, as CSS lab() and lch() use) to sRGB. */
function fromLab(L: number, a: number, b: number): RGB {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const inv = (t: number) => (t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) / (24389 / 27));
  const X = 0.96422 * inv(fx), Y = L > 8 ? fy ** 3 : L / (24389 / 27), Z = 0.82521 * inv(fz);
  return [3.1341359569958707 * X - 1.6173863321612538 * Y - 0.4906619460083532 * Z, -0.978795502912089 * X + 1.916254567259524 * Y + 0.03344273116131949 * Z, 0.07195537988411677 * X - 0.2289768264158322 * Y + 1.405386058324125 * Z].map(toGamma) as RGB;
}

/** The top-level arguments of fn(...), or null when the value is not that call. */
function splitCall(v: string, fn: string): string[] | null {
  if (!v.startsWith(fn + '(') || !v.endsWith(')')) return null;
  const inner = v.slice(fn.length + 1, -1);
  const out: string[] = [];
  let depth = 0, cur = '';
  for (const ch of inner) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/** #rgb, #rrggbb, rgb(), hsl(), lab/lch/oklab/oklch, display-p3, light-dark() and color-mix() as RGB 0..255; null for
 *  anything else or near-transparent. */
export function parseColour(raw: string, scheme: 'light' | 'dark' = 'light'): RGB | null {
  const c = raw.trim().toLowerCase();
  if (NAMED[c]) return parseColour(NAMED[c]);
  // light-dark(a, b): the page's own scheme picks one.
  const ld = splitCall(c, 'light-dark');
  if (ld && ld.length === 2) return parseColour(ld[scheme === 'dark' ? 1 : 0], scheme);
  // color-mix(in <space>, a [p%], b [q%]): mixed in sRGB, close enough to pick a theme colour.
  const mix = splitCall(c, 'color-mix');
  if (mix && mix.length === 3) {
    const part = (v: string) => { const m = v.match(/^(.*?)\s+([\d.]+)%$/); return { col: parseColour(m ? m[1] : v, scheme) ?? (/transparent/.test(v) ? null : undefined), p: m ? +m[2] / 100 : null }; };
    const a = part(mix[1]), b = part(mix[2]);
    if (b.col === null) return a.p != null && a.p < 0.8 ? null : a.col ?? null; // mixed with transparent: kept only if mostly opaque
    if (!a.col || !b.col) return null;
    const pa = a.p ?? (b.p != null ? 1 - b.p : 0.5);
    return a.col.map((v, i) => Math.round(v * pa + b.col![i] * (1 - pa))) as RGB;
  }
  let m = c.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = h.split('').map((x) => x + x).join('');
    if (h.length === 8 && parseInt(h.slice(6, 8), 16) < 200) return null;
    if (h.length !== 6 && h.length !== 8) return null;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  m = c.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    if (m[4] != null && (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4])) < 0.8) return null;
    return [Math.round(+m[1]), Math.round(+m[2]), Math.round(+m[3])];
  }
  m = c.match(/^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    if (m[4] != null && (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4])) < 0.8) return null;
    const h = +m[1] / 360, s = +m[2] / 100, l = +m[3] / 100;
    const f = (n: number) => { const k = (n + h * 12) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
  }
  m = c.match(/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)%?\s+([\d.]+)(?:deg)?(?:\s*\/\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    if (m[5] != null && (m[5].endsWith('%') ? parseFloat(m[5]) / 100 : parseFloat(m[5])) < 0.8) return null;
    const L = m[2] ? +m[1] / 100 : +m[1], C = +m[3] > 1 ? +m[3] / 100 * 0.4 : +m[3], h = (+m[4] * Math.PI) / 180;
    const a = C * Math.cos(h), b = C * Math.sin(h);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const lin = [4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s];
    const g = (v: number) => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)));
    return [g(lin[0]), g(lin[1]), g(lin[2])];
  }
  // CIE lab()/lch() (D50), oklab() and color(srgb|display-p3 ...): the notations design-led sites now write in.
  m = c.match(/^(lab|lch|oklab)\(\s*([-\d.]+)(%?)\s+([-\d.]+)%?\s+([-\d.]+)(?:deg)?(?:\s*\/\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    if (faint(m[6])) return null;
    if (m[1] === 'oklab') return fromOklab(m[3] ? +m[2] / 100 : +m[2], +m[4], +m[5]);
    let a = +m[4], b = +m[5];
    if (m[1] === 'lch') { const h = (+m[5] * Math.PI) / 180; a = +m[4] * Math.cos(h); b = +m[4] * Math.sin(h); }
    return fromLab(+m[2], a, b);
  }
  m = c.match(/^color\(\s*(srgb|display-p3)\s+([\d.]+%?)\s+([\d.]+%?)\s+([\d.]+%?)(?:\s*\/\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    if (faint(m[5])) return null;
    const [r, g, b] = [m[2], m[3], m[4]].map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : +v));
    if (m[1] === 'srgb') return [r, g, b].map((v) => Math.round(255 * Math.min(1, Math.max(0, v)))) as RGB;
    const [lr, lg, lb] = [r, g, b].map(toLinear);
    return [1.2249401 * lr - 0.2249404 * lg, -0.0420569 * lr + 1.0420571 * lg, -0.0196376 * lr - 0.0786361 * lg + 1.0982735 * lb].map(toGamma) as RGB;
  }
  // Bare channels kept in a variable, as utility-first sites do: "222 47% 11%" (HSL).
  m = c.match(/^([\d.]+)\s+([\d.]+)%\s+([\d.]+)%$/);
  if (m) return parseColour(`hsl(${m[1]}, ${m[2]}%, ${m[3]}%)`);
  return null;
}

const hex = ([r, g, b]: RGB) => '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
const lum = ([r, g, b]: RGB) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const sat = ([r, g, b]: RGB) => { const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255; const l = (mx + mn) / 2; return mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1)); };
const contrast = (a: RGB, b: RGB) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** A brand colour, not a grey, not almost black or white. */
const vivid = (c: RGB) => sat(c) >= 0.35 && lum(c) > 0.02 && lum(c) < 0.75;

const COLOUR = /#[0-9a-f]{3,8}\b|rgba?\([^)]+\)|hsla?\([^)]+\)|oklch\([^)]+\)|(?:ok)?lab\([^)]+\)|lch\([^)]+\)|color\((?:srgb|display-p3)[^)]+\)|\b(?:white|black)\b/gi;

/** Free Google Fonts DI may load by name. */
const GOOGLE = new Set([
  ...(fontsJson as { fonts: Array<{ family: string; source?: string }> }).fonts.filter((f) => f.source !== 'local').map((f) => f.family),
  'Inter', 'Inter Tight', 'Roboto', 'Roboto Flex', 'Open Sans', 'Lato', 'Montserrat', 'Poppins', 'Manrope', 'DM Sans', 'DM Serif Display', 'DM Mono',
  'Plus Jakarta Sans', 'Outfit', 'Sora', 'Space Grotesk', 'Space Mono', 'IBM Plex Sans', 'IBM Plex Serif', 'IBM Plex Mono', 'Work Sans', 'Nunito', 'Nunito Sans',
  'Raleway', 'Rubik', 'Karla', 'Figtree', 'Geist', 'Geist Mono', 'Instrument Sans', 'Instrument Serif', 'Fraunces', 'Playfair Display', 'Cormorant Garamond',
  'EB Garamond', 'Libre Baskerville', 'Lora', 'Merriweather', 'Source Sans 3', 'Source Serif 4', 'Noto Sans', 'Noto Serif', 'Bricolage Grotesque',
  'Schibsted Grotesk', 'Hanken Grotesk', 'Onest', 'Urbanist', 'Lexend', 'Archivo', 'Barlow', 'Oswald', 'Bebas Neue', 'Anton', 'JetBrains Mono', 'Fira Code',
  'Fira Sans', 'Roboto Mono', 'Newsreader', 'Crimson Pro', 'Syne', 'Unbounded', 'Red Hat Display', 'Red Hat Text', 'Mulish', 'Epilogue', 'Jost', 'Be Vietnam Pro',
  'Public Sans', 'Albert Sans', 'Familjen Grotesk', 'Host Grotesk', 'Funnel Display', 'Young Serif', 'Gloock', 'Literata', 'Spectral', 'Libre Franklin',
  'Cabinet Grotesk', 'Chivo', 'Overpass', 'Quicksand', 'Josefin Sans', 'Titillium Web', 'PT Sans', 'PT Serif', 'Ubuntu', 'Heebo', 'Assistant', 'Cabin',
  'Atkinson Hyperlegible', 'Martian Mono', 'Commit Mono', 'Bodoni Moda', 'Cormorant', 'Prata', 'Marcellus', 'Cinzel', 'Italiana', 'Zilla Slab', 'Roboto Slab',
].filter((f) => f !== 'Cabinet Grotesk' && f !== 'Commit Mono'));

/** Families that ship one weight: asked for without a weight list (a missing weight fails the whole request). */
const ONE_WEIGHT = new Set(['Anton', 'Bebas Neue', 'Instrument Serif', 'Gloock', 'Young Serif', 'DM Serif Display', 'Prata', 'Marcellus', 'Italiana', 'Space Mono']);

/** Paid or private fonts, and the free Google font closest to each in shape and feel. */
const STAND_IN: Array<[RegExp, string]> = [
  [/s[öo]hne|soehne/i, 'Hanken Grotesk'], [/circular/i, 'DM Sans'], [/graphik/i, 'Inter'], [/gt[\s-]?walsheim/i, 'Outfit'], [/gt[\s-]?america/i, 'Archivo'],
  [/gt[\s-]?sectra/i, 'Fraunces'], [/gt[\s-]?super/i, 'Fraunces'], [/gt[\s-]?alpina/i, 'Newsreader'], [/gt[\s-]?flexa/i, 'Archivo'], [/gt[\s-]?maru/i, 'Nunito'],
  [/neue[\s-]?montreal|pp[\s-]?neue/i, 'Manrope'], [/neue[\s-]?haas|helvetica/i, 'Inter'], [/akzidenz/i, 'Inter'], [/founders/i, 'Hanken Grotesk'],
  [/tiempos/i, 'Newsreader'], [/canela/i, 'Cormorant Garamond'], [/editorial[\s-]?new/i, 'Instrument Serif'], [/recoleta/i, 'Fraunces'],
  [/berkeley[\s-]?mono|sf[\s-]?mono|menlo|monaco|consolas/i, 'JetBrains Mono'], [/sf[\s-]?pro|san[\s-]?francisco|-apple-system|blinkmacsystemfont/i, 'Inter'],
  [/avenir/i, 'Nunito Sans'], [/futura/i, 'Jost'], [/gilroy/i, 'Plus Jakarta Sans'], [/proxima/i, 'Montserrat'], [/brandon/i, 'Josefin Sans'],
  [/aeonik/i, 'Manrope'], [/satoshi/i, 'Outfit'], [/general[\s-]?sans/i, 'Albert Sans'], [/clash/i, 'Syne'], [/cabinet/i, 'Bricolage Grotesque'],
  [/switzer/i, 'Inter'], [/basis[\s-]?grotesque/i, 'Hanken Grotesk'], [/apercu/i, 'Work Sans'], [/maison[\s-]?neue/i, 'Work Sans'], [/calibre/i, 'Barlow'],
  [/(^|\s)gt[\s-]/i, 'Inter Tight'], [/segoe/i, 'Open Sans'], [/roboto/i, 'Roboto'], [/arial/i, 'Inter'], [/georgia|times/i, 'Source Serif 4'],
];

const GENERIC = /^(inherit|initial|unset|revert|var\(|-apple-system$|system-ui|ui-(sans-serif|serif|monospace|rounded)|sans-serif|serif|monospace|cursive|fantasy|emoji|math|apple color emoji|segoe ui emoji|segoe ui symbol|noto color emoji)/i;

/** A site's font name cleaned up: "__Inter_d65c78" (Next.js), "Inter Variable", "InterVar", "inter-var" become "Inter". */
export function cleanFamily(raw: string): string {
  let f = raw.replace(/["']/g, '').trim();
  f = f.replace(/^__/, '').replace(/_Fallback.*$/i, '').replace(/_[0-9a-f]{5,}$/i, '').replace(/_/g, ' ');
  f = f.replace(/[\s-]?(variable|var|vf)$/i, '').replace(/[\s-]+(webfont|web|regular|text|display)$/i, (m) => (/display|text/i.test(m) ? m : ''));
  f = f.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  // "inter tight" -> "Inter Tight"; keep the site's own capitals when it used some.
  return /[A-Z]/.test(f) ? f : f.replace(/\b\w/g, (x) => x.toUpperCase());
}

/** The free Google font DI loads for one of the site's fonts, or undefined when there is no good match. */
export function freeFont(name: string): string | undefined {
  const n = cleanFamily(name);
  // Build tools join words ("GeistSans", "GeistMono"): try the name as written and with its words split.
  const split = n.replace(/([a-z])([A-Z])/g, '$1 $2');
  for (const v of [n, split]) {
    const exact = [...GOOGLE].find((g) => g.toLowerCase() === v.toLowerCase());
    if (exact) return exact;
    const base = [...GOOGLE].find((g) => g.toLowerCase() === v.replace(/\s+(display|text|pro|sans|ui)$/i, '').toLowerCase());
    if (base) return base;
  }
  return STAND_IN.find(([r]) => r.test(n) || r.test(split))?.[1];
}

/** Google Fonts stylesheet URL for some families (weights only where the family has them). */
export function fontsUrl(families: string[]): string {
  const q = [...new Set(families)].map((f) => `family=${f.replace(/ /g, '+')}${ONE_WEIGHT.has(f) ? '' : /mono/i.test(f) ? ':wght@400;500' : ':wght@400;500;600;700'}`);
  return `https://fonts.googleapis.com/css2?${q.join('&')}&display=swap`;
}

interface Rule { sel: string; body: string }
const rules = (css: string): Rule[] => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));

/** Reads a page's CSS (inline styles and stylesheets) into design tokens. */
const DARK_SEL = /\.dark\b|\.theme-dark\b|\.dark-theme\b|\[data-(?:theme|mode|color-scheme|color-mode)=["']?dark["']?\]|:root\.dark/i;

/** content="" of a <meta name=...>, in either attribute order. */
function metaContent(html: string, name: string): string | undefined {
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0];
    if (!new RegExp(`name=["']?${name}["']?[\\s>/]`, 'i').test(tag)) continue;
    if (/media=["'][^"']*prefers-color-scheme:\s*light/i.test(tag)) continue; // the light variant of a pair
    const c = tag.match(/content=["']([^"']+)/i)?.[1];
    if (c) return c;
  }
  return undefined;
}

/** Light or dark, as the page itself says: a class or attribute on <html>/<body>, color-scheme, or its theme colour. */
function pageScheme(html: string, all: Rule[]): 'light' | 'dark' {
  const tags = (html.match(/<(?:html|body)\b[^>]*>/gi) ?? []).join(' ');
  if (/\b(?:class|data-(?:theme|mode|color-scheme|color-mode))=["'][^"']*\bdark\b/i.test(tags) || /style=["'][^"']*color-scheme:\s*dark/i.test(tags)) return 'dark';
  if (/\b(?:class|data-(?:theme|mode|color-scheme|color-mode))=["'][^"']*\blight\b/i.test(tags)) return 'light';
  const meta = metaContent(html, 'color-scheme');
  if (meta && /^\s*dark\b/i.test(meta) && !/light/i.test(meta)) return 'dark';
  for (const r of all) if (/(^|[\s,])(html|:root)(\s*[,{]|$)/i.test(r.sel)) {
    const cs = r.body.match(/(?:^|;)\s*color-scheme\s*:\s*([^;]+)/i)?.[1];
    if (cs && /^\s*dark\b/i.test(cs) && !/light/i.test(cs)) return 'dark';
  }
  const theme = parseColour(metaContent(html, 'theme-color') ?? '');
  return theme && lum(theme) < 0.2 ? 'dark' : 'light';
}

export function referenceTokens(html: string, css: string): RefTokens {
  const all = rules(css);
  const scheme = pageScheme(html, all);
  const vars = new Map<string, string>();
  for (const r of all) for (const m of r.body.matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)) if (!vars.has(m[1])) vars.set(m[1], m[2].trim());
  // A dark page whose theme is switched by a class or attribute (.dark, [data-theme=dark]): its own values win over
  // the light defaults declared first on :root.
  if (scheme === 'dark') for (const r of all) if (DARK_SEL.test(r.sel)) for (const m of r.body.matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)) vars.set(m[1], m[2].trim());
  // var(--x) anywhere in a value, as many levels deep as the site nests them (hsl(var(--primary)) included).
  const resolve = (v: string, depth = 0): string => {
    if (depth > 6 || !v.includes('var(')) return v;
    return resolve(v.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*(?:\([^()]*\))?[^()]*))?\)/g, (_m, k: string, fb?: string) => vars.get(k) ?? fb?.trim() ?? ''), depth + 1);
  };
  const colourOf = (v: string | undefined) => (v ? parseColour(resolve(v.trim()).replace(/\s*!important$/, ''), scheme) : null);
  const declared = (selRe: RegExp, prop: RegExp) => {
    for (const r of all) if (selRe.test(r.sel)) for (const m of r.body.matchAll(new RegExp(`(?:^|;)\\s*${prop.source}\\s*:\\s*([^;]+)`, 'gi'))) { const c = colourOf(m[1]); if (c) return c; }
    return null;
  };
  const byName = (name: RegExp, ok: (c: RGB) => boolean) => {
    for (const [k, v] of vars) if (name.test(k)) { const c = colourOf(v); if (c && ok(c)) return c; }
    return null;
  };
  const bodyAttr = html.match(/<body[^>]*style="[^"]*background(?:-color)?\s*:\s*([^;"]+)/i)?.[1];
  const ROOT = /(^|[\s,])(html|body|:root)(\s*[,{]|$)/i;

  const themeColour = colourOf(metaContent(html, 'theme-color'));
  // The most used value of a property across the stylesheet, with page-level selectors counted more.
  const mostUsed = (prop: RegExp, ok: (c: RGB) => boolean) => {
    const counts = new Map<string, number>();
    for (const r of all) for (const m of r.body.matchAll(new RegExp(`(?:^|;)\\s*${prop.source}\\s*:\\s*([^;]+)`, 'gi'))) {
      const c = colourOf(m[1]);
      if (c && ok(c)) counts.set(hex(c), (counts.get(hex(c)) ?? 0) + (/(^|[\s,.#])(html|body|main|page|layout|app|root|wrapper|section)\b/i.test(r.sel) ? 4 : 1));
    }
    const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    return best && best[1] >= 3 ? parseColour(best[0]) : null;
  };
  const canvas = declared(ROOT, /background(?:-color)?/) ?? colourOf(bodyAttr) ?? byName(/^--(?:color-)?(?:bg|background|canvas|page|base|surface)(?:-(?:color|primary|default|base|100|0|1))?$/i, () => true)
    ?? (themeColour && sat(themeColour) < 0.35 ? themeColour : null)
    ?? mostUsed(/background(?:-color)?/, (c) => sat(c) < 0.3 && (scheme === 'dark' ? lum(c) < 0.2 : lum(c) > 0.6));
  let text = declared(/(^|[\s,])(html|body)(\s*[,{]|$)/i, /color/) ?? byName(/^--(?:color-)?(?:fg|foreground|text|ink|body)(?:-(?:color|primary|default|base|1))?$/i, () => true)
    ?? (canvas ? mostUsed(/color/, (c) => sat(c) < 0.3 && contrast(c, canvas) >= 4.5) : null);
  const accent = byName(/(?:primary|brand|accent|cta|highlight)(?![\w-]*(?:foreground|fg|text|contrast|subtle|muted|light|dark|hover|soft|50|100|200|900|950)\b)/i, vivid)
    ?? declared(/\b(btn|button|cta)\b/i, /background(?:-color)?/)
    ?? (themeColour && vivid(themeColour) ? themeColour : null)
    ?? (() => {
      const counts = new Map<string, number>();
      for (const raw of css.match(COLOUR) ?? []) { const c = parseColour(raw); if (c && vivid(c)) counts.set(hex(c), (counts.get(hex(c)) ?? 0) + 1); }
      const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
      return best && best[1] >= 2 ? parseColour(best[0]) : null;
    })();

  const out: RefTokens = {};
  if (canvas) {
    out.canvas = hex(canvas);
    out.mode = lum(canvas) < 0.2 ? 'dark' : 'light';
    // Text the site sets that would not read on its own page colour is a stray value, not its text colour.
    if (text && contrast(text, canvas) < 4.5) text = null;
  }
  if (text) out.text = hex(text);
  if (accent) out.accent = hex(accent);

  // Fonts: @font-face families and font-family declarations, the most used first, generic names skipped.
  const fam = new Map<string, number>();
  const add = (raw: string, w: number) => { const f = cleanFamily(raw); if (f && !GENERIC.test(f) && f.length < 40) fam.set(f, (fam.get(f) ?? 0) + w); };
  for (const r of all) {
    const decl = r.body.match(/font-family\s*:\s*([^;]+)/i)?.[1];
    if (!decl) continue;
    const first = resolve(decl.trim()).split(',').map((x) => x.trim()).find((x) => x && !GENERIC.test(x.replace(/["']/g, '')));
    if (first) add(first, /(^|[\s,])(h1|h2|h3|\.display|\.title|\.heading|\.hero)/i.test(r.sel) ? 3 : /(^|[\s,])(html|body|:root)(\s*[,{]|$)/i.test(r.sel) ? 4 : 1);
  }
  for (const m of html.matchAll(/fonts\.googleapis\.com\/css2?\?([^"'>\s]+)/gi)) for (const f of decodeURIComponent(m[1]).matchAll(/family=([^:&;]+)/g)) add(f[1].replace(/\+/g, ' '), 5);
  for (const [k, v] of vars) if (/font/i.test(k) && !/size|weight|feature|variation|smooth|style/i.test(k)) { const first = v.split(',')[0]; if (first && !/var\(/.test(first)) add(first, /display|heading|title/i.test(k) ? 3 : /sans|body|base/i.test(k) ? 2 : 1); }
  const ranked = [...fam.entries()].sort((a, b) => b[1] - a[1]).map(([f]) => f);
  if (ranked.length) out.fontNames = ranked.slice(0, 4);
  const mono = ranked.find((f) => /mono|code|courier/i.test(f));
  const prose = ranked.filter((f) => !/mono|code|courier/i.test(f));
  const bodyFont = prose.map(freeFont).find(Boolean);
  const displayFont = prose.slice(0, 3).map(freeFont).find((f) => f && f !== bodyFont) ?? bodyFont;
  if (bodyFont) { out.body = bodyFont; out.display = displayFont; }
  if (mono && freeFont(mono)) out.mono = freeFont(mono);

  // Radius: the most common small-to-medium corner on buttons, cards and inputs, in px.
  const radii = new Map<number, number>();
  for (const r of all) {
    const v = r.body.match(/border-radius\s*:\s*([^;]+)/i)?.[1];
    const px = v ? resolve(v.trim()).match(/^([\d.]+)(px|rem)\b/) : null;
    if (px) { const n = Math.round(parseFloat(px[1]) * (px[2] === 'rem' ? 16 : 1)); if (n >= 2 && n <= 40) radii.set(n, (radii.get(n) ?? 0) + (/btn|button|card|input/i.test(r.sel) ? 3 : 1)); }
  }
  const rad = [...radii.entries()].sort((a, b) => b[1] - a[1])[0];
  if (rad) out.radius = rad[0];
  return out;
}

/** CSS that puts the reference's tokens over DI's (appended after the concept's own token block). */
export function tokensCss(t: RefTokens): string {
  const lines: string[] = [];
  if (t.canvas) lines.push(`--color-canvas: ${t.canvas};`);
  if (t.text) lines.push(`--color-text: ${t.text};`);
  if (t.display) lines.push(`--font-display: "${t.display}", ui-sans-serif, system-ui, sans-serif;`);
  if (t.body) lines.push(`--font-body: "${t.body}", ui-sans-serif, system-ui, sans-serif;`);
  if (t.mono) lines.push(`--font-mono: "${t.mono}", ui-monospace, monospace;`);
  if (t.radius != null) {
    const r = t.radius;
    lines.push(`--radius-sm: ${Math.max(2, Math.round(r * 0.6))}px;`, `--radius-md: ${r}px;`, `--radius-lg: ${Math.round(r * 1.4)}px;`, `--radius-xl: ${Math.round(r * 2)}px;`);
  }
  return lines.length ? `:root{\n  ${lines.join('\n  ')}\n}` : '';
}

/** One line for the prompt and the Studio: what DI took from the reference. */
export function describeTokens(t: RefTokens): string {
  // Credit a stand-in only to the site font it really replaces, never just the first name the site used.
  const font = (f?: string, names?: string[]) => {
    if (!f) return '';
    if (!names?.length || names.some((n) => n.toLowerCase() === f.toLowerCase())) return f;
    const original = names.find((n) => freeFont(n)?.toLowerCase() === f.toLowerCase());
    return original ? `${f} (free stand-in for ${original})` : f;
  };
  return [
    t.mode ? `${t.mode} page${t.canvas ? ` ${t.canvas}` : ''}` : '',
    t.text ? `text ${t.text}` : '',
    t.accent ? `accent ${t.accent}` : '',
    t.display || t.body ? `fonts ${[...new Set([font(t.display, t.fontNames), font(t.body, t.fontNames)].filter(Boolean))].join(' + ')}` : '',
    t.radius != null ? `corners ${t.radius}px` : '',
  ].filter(Boolean).join(', ');
}

/**
 * Tokens from a written description: a DESIGN.md the person gave, or what the vision model saw in their image or a
 * screenshot ("Background #0B0B0F", "Primary button #7C5CFF", "Headings in Söhne"). Colours are matched to the role
 * named on the same line.
 */
export function tokensFromText(text: string): RefTokens {
  const out: RefTokens = {};
  for (const line of text.split(/\n|;|(?<=\.)\s/)) {
    const c = line.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/i)?.[0];
    const rgb = c ? parseColour(c) : null;
    if (!rgb) continue;
    const l = line.toLowerCase();
    if (!out.canvas && /\b(background|canvas|page|base|bg)\b/.test(l) && !/\b(button|card|badge|chip|accent|hover)\b/.test(l)) out.canvas = hex(rgb);
    else if (!out.text && /\b(text|body copy|foreground|ink|heading colou?r|primary text)\b/.test(l) && !/\b(button text|on[- ]accent|muted|secondary)\b/.test(l)) out.text = hex(rgb);
    else if (!out.accent && /\b(accent|primary|brand|cta|button|highlight|link)\b/.test(l) && vivid(rgb)) out.accent = hex(rgb);
  }
  if (out.canvas) {
    const cv = parseColour(out.canvas)!;
    out.mode = lum(cv) < 0.2 ? 'dark' : 'light';
    if (out.text && contrast(parseColour(out.text)!, cv) < 4.5) delete out.text;
  }
  // Font names only from lines about type: "Cabin" or "Assistant" elsewhere are ordinary words.
  const typeText = text.split('\n').filter((l) => /font|type|typeface|typography|heading|display|body|serif|sans|mono/i.test(l)).join('\n');
  const names = [...GOOGLE, ...STAND_IN.map(([r]) => r)];
  const found: string[] = [];
  for (const n of names) {
    const hit = typeof n === 'string' ? new RegExp(`\\b${n.replace(/ /g, '\\s+')}\\b`, 'i').exec(typeText) : n.exec(typeText);
    if (hit && !found.some((f) => f.toLowerCase().includes(hit[0].toLowerCase()))) found.push(hit[0]);
  }
  const ordered = found.sort((a, b) => typeText.indexOf(a) - typeText.indexOf(b));
  const free = ordered.map(freeFont).filter((f): f is string => !!f);
  const mono = free.find((f) => /mono|code/i.test(f));
  const prose = free.filter((f) => f !== mono);
  if (prose.length) { out.display = prose[0]; out.body = prose[1] ?? prose[0]; out.fontNames = ordered.slice(0, 3); }
  if (mono) out.mono = mono;
  const r = text.match(/(?:corner|border)[\s-]radius[^\n\d]{0,30}(\d{1,2})\s*px/i);
  if (r) out.radius = +r[1];
  return out;
}

/** A concept with the reference's fonts, page and text colours and radius in place of DI's own. */
export function withReferenceTokens<C extends { fonts: { display: string; body: string; mono: string; url: string }; css: string }>(concept: C, t: RefTokens): C {
  const display = t.display ?? t.body;
  const body = t.body ?? t.display;
  const fams = [display, body, t.mono].filter((f): f is string => !!f);
  const fonts = fams.length
    ? { display: display ?? concept.fonts.display, body: body ?? concept.fonts.body, mono: t.mono ? `"${t.mono}", ui-monospace, monospace` : concept.fonts.mono, url: fontsUrl([...fams, ...(t.mono ? [] : ['JetBrains Mono'])]) }
    : concept.fonts;
  const extra = tokensCss({ ...t, display, body });
  return { ...concept, fonts, css: extra ? `${concept.css}\n/* From the user's reference */\n${extra}` : concept.css };
}
