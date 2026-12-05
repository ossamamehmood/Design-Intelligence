/**
 * The theme layer on top of a direction's tokens: how accent surfaces are filled (solid or gradient), the corner
 * radius, and the gradient's second colour. It is a small CSS block that rides after the tokens, so a theme change
 * re-renders in milliseconds without asking a model, and the finished HTML carries it into every export.
 */
import type { StudioConcept } from '../engine/engine.mjs';

export type Fill = 'auto' | 'solid' | 'gradient';
export type Radius = 'auto' | 'sharp' | 'soft' | 'round';

export interface ThemeStyle {
  fill?: Fill;
  radius?: Radius;
  /** Second colour of the gradient. Without it DI picks a neighbour of the accent that keeps the text readable. */
  accent2?: string;
}

/** Directions whose character suits a gradient: tech, play, sport, culture, retro. The rest read better solid. */
const GRADIENT_ARCHETYPES = new Set(['dark-tech-luxe', 'playful-pop', 'bold-sport', 'gallery-avant', 'retro-modern']);

export function resolveFill(fill: Fill | undefined, archetypeId: string): 'solid' | 'gradient' {
  if (fill === 'solid' || fill === 'gradient') return fill;
  return GRADIENT_ARCHETYPES.has(archetypeId) ? 'gradient' : 'solid';
}

/** Posts, stories and slides are drawn at 1080 px, so their corners scale up. */
const G_RADII: Record<Exclude<Radius, 'auto'>, [string, string, string]> = { sharp: ['0px', '2px', '4px'], soft: ['10px', '20px', '24px'], round: ['18px', '32px', '44px'] };
const RADII: Record<Exclude<Radius, 'auto'>, [string, string, string, string]> = {
  sharp: ['0px', '2px', '2px', '4px'],
  soft: ['4px', '8px', '12px', '16px'],
  round: ['10px', '16px', '24px', '32px'],
};

// ---------------------------------------------------------------- colour maths (OKLCH, sRGB, WCAG contrast)
type RGB = [number, number, number];
const hexToRgb = (hex: string): RGB => {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
};
const rgbToHex = (c: RGB) => '#' + c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
const toLin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const fromLin = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

function toOklch(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex).map(toLin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360];
}

function fromOklch(L: number, C: number, H: number): { rgb: RGB; inGamut: boolean } {
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin: RGB = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  const inGamut = lin.every((v) => v >= -0.0005 && v <= 1.0005);
  return { rgb: lin.map((v) => fromLin(Math.min(1, Math.max(0, v)))) as RGB, inGamut };
}

/** The colour at L, C, H, with chroma reduced until it fits sRGB. */
function oklchHex(L: number, C: number, H: number): string {
  let c = C;
  for (let i = 0; i < 40; i++) {
    const { rgb, inGamut } = fromOklch(L, c, H);
    if (inGamut) return rgbToHex(rgb);
    c *= 0.92;
  }
  return rgbToHex(fromOklch(L, 0, H).rgb);
}

const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map(toLin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * The gradient's second stop: the accent's neighbour on the colour wheel at the same lightness, so the gradient
 * feels like one colour moving rather than two colours fighting, then nudged until the button text still passes AA.
 */
export function gradientPartner(accent: string, onAccent: string, pick?: string): string {
  if (pick && HEX.test(pick)) return pick.toUpperCase();
  const [L, C, H] = toOklch(accent);
  // Warm accents lean warmer, cool ones lean toward violet: both read as deliberate rather than rainbow.
  const shift = H > 20 && H < 110 ? -38 : 42;
  let l = L;
  let out = oklchHex(l, Math.max(C, 0.12), (H + shift + 360) % 360);
  const darkText = luminance(onAccent) < 0.5;
  for (let i = 0; i < 24 && contrast(out, onAccent) < 4.5; i++) {
    l += darkText ? 0.02 : -0.02;
    out = oklchHex(l, Math.max(C, 0.12), (H + shift + 360) % 360);
  }
  return out;
}

/** The CSS block that applies a theme to a direction. Always present, so templates can rely on --fill-accent. */
export function themeCss(concept: StudioConcept, style: ThemeStyle = {}): string {
  const fill = resolveFill(style.fill, concept.archetypeId);
  const a = concept.palette.accent;
  const lines: string[] = [];
  if (fill === 'gradient') {
    const b = gradientPartner(a, concept.palette.onAccent, style.accent2);
    lines.push(
      `--color-accent-2: ${b};`,
      `--fill-accent: linear-gradient(120deg, var(--color-accent), ${b});`,
      `--fill-accent-hover: linear-gradient(120deg, var(--color-accent-hover), color-mix(in oklch, ${b} 86%, #000));`,
      `--fill-accent-img: linear-gradient(120deg, var(--color-accent), ${b});`,
    );
  } else {
    lines.push(
      '--color-accent-2: var(--color-accent);',
      '--fill-accent: var(--color-accent);',
      '--fill-accent-hover: var(--color-accent-hover);',
      '--fill-accent-img: linear-gradient(var(--color-accent), var(--color-accent));',
    );
  }
  if (style.radius && style.radius !== 'auto') {
    const [sm, md, lg, xl] = RADII[style.radius];
    const [gs, gm, gl] = G_RADII[style.radius];
    lines.push(`--radius-sm: ${sm};`, `--radius-md: ${md};`, `--radius-lg: ${lg};`, `--radius-xl: ${xl};`, `--g-radius-sm: ${gs};`, `--g-radius-md: ${gm};`, `--g-radius-lg: ${gl};`);
  }
  return `:root{\n  ${lines.join('\n  ')}\n}\n/* fill: ${fill}${style.radius && style.radius !== 'auto' ? `, radius: ${style.radius}` : ''} */`;
}

export function readTheme(v: unknown): ThemeStyle {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const t: ThemeStyle = {};
  if (o.fill === 'solid' || o.fill === 'gradient') t.fill = o.fill; // 'auto' is the default: not stored
  if (o.radius === 'sharp' || o.radius === 'soft' || o.radius === 'round') t.radius = o.radius;
  if (typeof o.accent2 === 'string' && HEX.test(o.accent2)) t.accent2 = o.accent2;
  return t;
}
