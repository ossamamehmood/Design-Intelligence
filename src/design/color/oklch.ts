/**
 * Perceptual color math for DI.
 *
 * sRGB <-> linear sRGB <-> OKLab <-> OKLCH (Björn Ottosson, 2020) with chroma-reduction
 * gamut mapping, WCAG 2.x relative luminance/contrast, and OKLab ΔE.
 * Pure functions, no dependencies — every palette decision in DI flows through here.
 */

export interface RGB {
  r: number; // 0..1 (gamma-encoded sRGB)
  g: number;
  b: number;
}

export interface OKLCH {
  l: number; // 0..1
  c: number; // 0..~0.37
  h: number; // 0..360
}

export interface OKLab {
  l: number;
  a: number;
  b: number;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function srgbToLinear(v: number): number {
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

export function linearToSrgb(v: number): number {
  return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
}

/** Parses #rgb, #rgba, #rrggbb, #rrggbbaa, rgb()/rgba(), and oklch() strings. Alpha is ignored. */
export function parseColor(input: string): RGB {
  const s = input.trim().toLowerCase();
  if (s.startsWith('#')) {
    let hex = s.slice(1);
    if (hex.length === 3 || hex.length === 4) hex = hex.slice(0, 3).split('').map((c) => c + c).join('');
    if (hex.length === 8) hex = hex.slice(0, 6);
    if (!/^[0-9a-f]{6}$/.test(hex)) throw new Error(`Invalid hex color: ${input}`);
    const n = parseInt(hex, 16);
    return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
  }
  const rgbMatch = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/);
  if (rgbMatch) {
    return { r: Number(rgbMatch[1]) / 255, g: Number(rgbMatch[2]) / 255, b: Number(rgbMatch[3]) / 255 };
  }
  const okMatch = s.match(/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)/);
  if (okMatch) {
    const l = Number(okMatch[1]) / (okMatch[2] === '%' ? 100 : 1);
    return oklchToRgb({ l, c: Number(okMatch[3]), h: Number(okMatch[4]) });
  }
  throw new Error(`Unsupported color format: ${input}`);
}

export function rgbToHex(rgb: RGB): string {
  const to = (v: number) => Math.round(clamp01(v) * 255).toString(16).padStart(2, '0');
  return `#${to(rgb.r)}${to(rgb.g)}${to(rgb.b)}`.toUpperCase();
}

export function linearRgbToOklab(r: number, g: number, b: number): OKLab {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

export function oklabToLinearRgb(lab: OKLab): { r: number; g: number; b: number } {
  const l_ = lab.l + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
  const m_ = lab.l - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
  const s_ = lab.l - 0.0894841775 * lab.a - 1.291485548 * lab.b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  return {
    r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  };
}

export function oklabToOklch(lab: OKLab): OKLCH {
  const c = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
  let h = (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { l: lab.l, c, h: c < 1e-6 ? 0 : h };
}

export function oklchToOklab(lch: OKLCH): OKLab {
  const rad = (lch.h * Math.PI) / 180;
  return { l: lch.l, a: lch.c * Math.cos(rad), b: lch.c * Math.sin(rad) };
}

export function rgbToOklch(rgb: RGB): OKLCH {
  return oklabToOklch(linearRgbToOklab(srgbToLinear(rgb.r), srgbToLinear(rgb.g), srgbToLinear(rgb.b)));
}

function inGamutLinear(lin: { r: number; g: number; b: number }, eps = 1e-4): boolean {
  return lin.r >= -eps && lin.r <= 1 + eps && lin.g >= -eps && lin.g <= 1 + eps && lin.b >= -eps && lin.b <= 1 + eps;
}

export function isInSrgbGamut(lch: OKLCH): boolean {
  return inGamutLinear(oklabToLinearRgb(oklchToOklab(lch)));
}

/** Maps an OKLCH color into sRGB by reducing chroma (hue and lightness preserved). */
export function gamutMap(lch: OKLCH): OKLCH {
  const l = clamp01(lch.l);
  if (l <= 0) return { l: 0, c: 0, h: lch.h };
  if (l >= 1) return { l: 1, c: 0, h: lch.h };
  if (isInSrgbGamut({ ...lch, l })) return { ...lch, l };
  let lo = 0;
  let hi = lch.c;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (isInSrgbGamut({ l, c: mid, h: lch.h })) lo = mid;
    else hi = mid;
  }
  return { l, c: lo, h: lch.h };
}

export function oklchToRgb(lch: OKLCH): RGB {
  const mapped = gamutMap(lch);
  const lin = oklabToLinearRgb(oklchToOklab(mapped));
  return { r: clamp01(linearToSrgb(lin.r)), g: clamp01(linearToSrgb(lin.g)), b: clamp01(linearToSrgb(lin.b)) };
}

export function oklchToHex(lch: OKLCH): string {
  return rgbToHex(oklchToRgb(lch));
}

export function hexToOklch(hex: string): OKLCH {
  return rgbToOklch(parseColor(hex));
}

export function formatOklch(lch: OKLCH): string {
  return `oklch(${(lch.l * 100).toFixed(1)}% ${lch.c.toFixed(3)} ${lch.h.toFixed(1)})`;
}

export function relativeLuminanceRgb(rgb: RGB): number {
  return 0.2126 * srgbToLinear(rgb.r) + 0.7152 * srgbToLinear(rgb.g) + 0.0722 * srgbToLinear(rgb.b);
}

/** WCAG 2.x contrast ratio between two colors (any parseable format). Unrounded. */
export function wcagContrast(a: string, b: string): number {
  const la = relativeLuminanceRgb(parseColor(a));
  const lb = relativeLuminanceRgb(parseColor(b));
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

/** Perceptual distance in OKLab (ΔE OK). ~0.02 is a just-noticeable difference. */
export function deltaEOK(a: string, b: string): number {
  const x = oklchToOklab(hexToOklch(a));
  const y = oklchToOklab(hexToOklch(b));
  return Math.sqrt((x.l - y.l) ** 2 + (x.a - y.a) ** 2 + (x.b - y.b) ** 2);
}

export function mixOklch(a: string, b: string, t: number): string {
  const x = oklchToOklab(hexToOklch(a));
  const y = oklchToOklab(hexToOklch(b));
  const lab = { l: x.l + (y.l - x.l) * t, a: x.a + (y.a - x.a) * t, b: x.b + (y.b - x.b) * t };
  return oklchToHex(oklabToOklch(lab));
}

export interface ContrastFix {
  hex: string;
  ratio: number;
  adjusted: boolean;
  met: boolean;
}

/**
 * Moves the foreground's OKLCH lightness away from the background until the WCAG target is met,
 * preserving hue and as much chroma as the gamut allows. Tries the natural direction first.
 */
export function ensureContrast(fg: string, bg: string, target = 4.5): ContrastFix {
  const start = wcagContrast(fg, bg);
  if (start >= target) return { hex: rgbToHex(parseColor(fg)), ratio: round2(start), adjusted: false, met: true };
  const base = hexToOklch(rgbToHex(parseColor(fg)));
  const bgL = hexToOklch(rgbToHex(parseColor(bg))).l;
  const directions = bgL > 0.6 ? [-1, 1] : [1, -1];
  let best: ContrastFix = { hex: rgbToHex(parseColor(fg)), ratio: round2(start), adjusted: false, met: false };
  for (const dir of directions) {
    for (let step = 1; step <= 200; step++) {
      const l = base.l + dir * step * 0.005;
      if (l < 0 || l > 1) break;
      const hex = oklchToHex({ l, c: base.c, h: base.h });
      const ratio = wcagContrast(hex, bg);
      if (ratio >= target) return { hex, ratio: round2(ratio), adjusted: true, met: true };
      if (ratio > best.ratio) best = { hex, ratio: round2(ratio), adjusted: true, met: false };
    }
  }
  return best;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
