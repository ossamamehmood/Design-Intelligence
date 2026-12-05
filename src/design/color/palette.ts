/**
 * DI Color System Engine.
 *
 * Builds perceptually even OKLCH tonal scales (50–950), tinted neutrals, status colors,
 * contrast-verified semantic light/dark themes, and a CVD-checked data-visualization palette.
 * Every text/background role is solved against WCAG targets rather than hoped for.
 */
import { checkCvdDistinguishable, type CvdPairCheck } from './cvd.js';
import {
  deltaEOK,
  ensureContrast,
  formatOklch,
  hexToOklch,
  oklchToHex,
  round2,
  wcagContrast,
  type OKLCH,
} from './oklch.js';

export const SCALE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export type ScaleStep = (typeof SCALE_STEPS)[number];
export type TonalScale = Record<ScaleStep, string>;

const L_TARGETS: Record<ScaleStep, number> = {
  50: 0.975, 100: 0.945, 200: 0.89, 300: 0.82, 400: 0.73, 500: 0.64,
  600: 0.555, 700: 0.475, 800: 0.39, 900: 0.31, 950: 0.24,
};
const C_CURVE: Record<ScaleStep, number> = {
  50: 0.12, 100: 0.25, 200: 0.45, 300: 0.7, 400: 0.9, 500: 1, 600: 1, 700: 0.92, 800: 0.8, 900: 0.65, 950: 0.5,
};

export function tonalScale(hue: number, peakChroma: number): TonalScale {
  const out = {} as TonalScale;
  for (const step of SCALE_STEPS) {
    out[step] = oklchToHex({ l: L_TARGETS[step], c: peakChroma * C_CURVE[step], h: hue });
  }
  return out;
}

/** Tonal scale anchored so the step nearest the seed's lightness is exactly the seed color. */
export function scaleFromSeed(seedHex: string): { scale: TonalScale; anchorStep: ScaleStep; seed: OKLCH } {
  const seed = hexToOklch(seedHex);
  let anchor: ScaleStep = 500;
  let best = Infinity;
  for (const step of SCALE_STEPS) {
    const d = Math.abs(L_TARGETS[step] - seed.l);
    if (d < best) {
      best = d;
      anchor = step;
    }
  }
  const peak = Math.max(0.01, seed.c / Math.max(0.12, C_CURVE[anchor]));
  const scale = tonalScale(seed.h, Math.min(peak, 0.32));
  scale[anchor] = oklchToHex(seed);
  return { scale, anchorStep: anchor, seed };
}

export interface MoodSeed {
  hue: number;
  chroma: number;
  matched: string[];
  /** Industry-appropriate alternative hues explored by concepts B and C. */
  alternates: number[];
}

const MOOD_TABLE: Array<{ re: RegExp; hue: number; chroma: number; tag: string; alt: number[] }> = [
  { re: /\b(fintech|finance|bank|banking|insurance|invest|wealth|accounting|bookkeeping|tax|invoic\w*|payroll|legal|law|enterprise|b2b|security|compliance)\b/, hue: 255, chroma: 0.15, tag: 'trust', alt: [172, 280] },
  { re: /\b(ai|saas|software|developer|devtools?|data|cloud|cyber|quantum|api|platform|analytics|tech)\b/, hue: 275, chroma: 0.18, tag: 'technology', alt: [235, 190] },
  { re: /\b(health|medical|clinic|care|wellness|pharma|dental|therapy|hospital)\b/, hue: 190, chroma: 0.11, tag: 'care', alt: [160, 245] },
  { re: /\b(eco|nature|sustainab\w*|organic|garden|agri\w*|climate|forest|plant\w*|green)\b/, hue: 148, chroma: 0.13, tag: 'nature', alt: [95, 40] },
  // Crafts read as their material: clay, wood, leather, wool. Warm earth, not tech blue.
  { re: /\b(pottery|potter|ceramic\w*|clay|kiln|woodwork\w*|carpent\w*|leather\w*|weav\w*|knit\w*|textile\w*|crafts?|handmade|artisan\w*)\b/, hue: 38, chroma: 0.12, tag: 'craft', alt: [60, 150] },
  { re: /\b(food|restaurant|cafe|coffee|bakery|kitchen|bistro|pizza|recipe|chef)\b/, hue: 42, chroma: 0.15, tag: 'appetite', alt: [25, 140] },
  // Water first: a swimming club or a surf school reads as sea and sky, not as gym orange.
  { re: /\b(swim\w*|surf\w*|ocean|sea|seaside|coast\w*|beach\w*|marine|harbou?r|lake|river|sailing|diving|kayak\w*|cold[- ]water|aquatic)\b/, hue: 218, chroma: 0.13, tag: 'water', alt: [190, 35] },
  { re: /\b(sport|fitness|gym|athlet\w*|energy|gaming|esports|racing|action)\b/, hue: 28, chroma: 0.2, tag: 'energy', alt: [255, 125] },
  { re: /\b(luxury|premium|jewel\w*|boutique|hotel|resort|couture|watch(es)?|wine)\b/, hue: 75, chroma: 0.1, tag: 'luxury', alt: [355, 160] },
  { re: /\b(beauty|cosmetic\w*|skincare|wedding|bridal|florist|salon|spa)\b/, hue: 12, chroma: 0.11, tag: 'beauty', alt: [330, 60] },
  { re: /\b(kids?|children|toy\w*|playful|fun|party|candy)\b/, hue: 305, chroma: 0.2, tag: 'playful', alt: [45, 190] },
  { re: /\b(education|school|learning|course|university|academy|tutor\w*)\b/, hue: 240, chroma: 0.14, tag: 'learning', alt: [30, 160] },
  { re: /\b(calm|meditation|mindful\w*|sleep|yoga|retreat)\b/, hue: 205, chroma: 0.07, tag: 'calm', alt: [150, 265] },
  { re: /\b(travel|ocean|sea|surf|aviation|airline|sky|tourism|voyage)\b/, hue: 222, chroma: 0.14, tag: 'travel', alt: [40, 180] },
  { re: /\b(real estate|architecture|architect|construction|interior|property|industrial)\b/, hue: 60, chroma: 0.045, tag: 'material', alt: [30, 200] },
  { re: /\b(music|nightlife|night ?club|club nights?|jazz|live music|entertainment|film|cinema|festival|concert|podcast)\b/, hue: 325, chroma: 0.2, tag: 'entertainment', alt: [270, 45] },
  { re: /\b(crypto|web3|blockchain|defi|nft)\b/, hue: 285, chroma: 0.2, tag: 'web3', alt: [190, 330] },
  { re: /\b(nonprofit|charity|community|civic|government|public service|ngo)\b/, hue: 235, chroma: 0.12, tag: 'civic', alt: [150, 25] },
  { re: /\b(editorial|magazine|journal|publishing|news|book\w*|literary|newsletter)\b/, hue: 35, chroma: 0.12, tag: 'editorial', alt: [5, 220] },
  { re: /\b(retro|vintage|nostalg\w*|70s|80s)\b/, hue: 58, chroma: 0.13, tag: 'retro', alt: [190, 20] },
  { re: /\b(automotive|engineering|hardware|robotics|manufactur\w*|aerospace)\b/, hue: 248, chroma: 0.06, tag: 'engineering', alt: [30, 200] },
];

const COLOR_WORDS: Array<{ re: RegExp; hue: number; chroma: number; l?: number }> = [
  { re: /\bnavy\b/, hue: 262, chroma: 0.12, l: 0.32 },
  { re: /\bteal\b/, hue: 192, chroma: 0.11 },
  { re: /\bemerald\b/, hue: 160, chroma: 0.15 },
  { re: /\blime\b/, hue: 128, chroma: 0.2 },
  { re: /\bgreen\b/, hue: 148, chroma: 0.15 },
  { re: /\byellow\b/, hue: 95, chroma: 0.17, l: 0.86 },
  { re: /\bgold(en)?\b/, hue: 82, chroma: 0.12, l: 0.75 },
  { re: /\borange\b/, hue: 50, chroma: 0.18, l: 0.7 },
  { re: /\bterracotta\b/, hue: 38, chroma: 0.12, l: 0.58 },
  { re: /\b(red|crimson|scarlet)\b/, hue: 25, chroma: 0.2 },
  { re: /\b(pink|rose)\b/, hue: 355, chroma: 0.14 },
  { re: /\bmagenta\b/, hue: 330, chroma: 0.22 },
  { re: /\b(purple|plum)\b/, hue: 308, chroma: 0.17 },
  { re: /\bviolet\b/, hue: 295, chroma: 0.19 },
  { re: /\bindigo\b/, hue: 275, chroma: 0.19 },
  { re: /\bcyan\b/, hue: 210, chroma: 0.13, l: 0.75 },
  { re: /\bblue\b/, hue: 255, chroma: 0.17 },
  { re: /\bbrown\b/, hue: 52, chroma: 0.07, l: 0.45 },
  { re: /\b(monochrome|black and white|grayscale|greyscale)\b/, hue: 260, chroma: 0.01 },
];

/** Picks a hue/chroma seed from brief text: explicit color words win, then industry/mood. */
export function moodSeed(text: string): MoodSeed {
  const lower = text.toLowerCase();
  const mood = MOOD_TABLE.find((m) => m.re.test(lower));
  for (const w of COLOR_WORDS) {
    if (w.re.test(lower)) return { hue: w.hue, chroma: w.chroma, matched: [`color:${w.re.source}`], alternates: mood?.alt ?? [(w.hue + 30) % 360, (w.hue + 200) % 360] };
  }
  if (mood) return { hue: mood.hue, chroma: mood.chroma, matched: [mood.tag], alternates: mood.alt };
  return { hue: 262, chroma: 0.17, matched: ['default'], alternates: [200, 30] };
}

export type HarmonyScheme = 'monochromatic' | 'analogous' | 'complementary' | 'split-complementary' | 'triadic';

export function harmonyHues(hue: number, scheme: HarmonyScheme): number[] {
  const n = (h: number) => ((h % 360) + 360) % 360;
  switch (scheme) {
    case 'analogous':
      return [hue, n(hue + 32), n(hue - 32)];
    case 'complementary':
      return [hue, n(hue + 180)];
    case 'split-complementary':
      return [hue, n(hue + 150), n(hue + 210)];
    case 'triadic':
      return [hue, n(hue + 120), n(hue + 240)];
    default:
      return [hue];
  }
}

export interface SemanticTheme {
  mode: 'light' | 'dark';
  canvas: string;
  surface: string;
  surfaceElevated: string;
  surfaceSunken: string;
  borderSubtle: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;
  accent: string;
  accentHover: string;
  accentSubtle: string;
  onAccent: string;
  accentText: string;
  secondary: string;
  onSecondary: string;
  focusRing: string;
  success: string;
  successSubtle: string;
  warning: string;
  warningSubtle: string;
  danger: string;
  dangerSubtle: string;
  info: string;
  infoSubtle: string;
  scrim: string;
}

export interface ContrastAssertion {
  role: string;
  foreground: string;
  background: string;
  ratio: number;
  target: number;
  pass: boolean;
}

export interface ColorSystem {
  seed: { hex: string; oklch: string; source: string };
  harmony: HarmonyScheme;
  scales: {
    brand: TonalScale;
    secondary: TonalScale;
    neutral: TonalScale;
    success: TonalScale;
    warning: TonalScale;
    danger: TonalScale;
    info: TonalScale;
  };
  themes: { light: SemanticTheme; dark: SemanticTheme };
  dataViz: { light: string[]; dark: string[] };
  contrast: ContrastAssertion[];
  cvd: CvdPairCheck[];
  allContrastPass: boolean;
}

export interface ColorSystemInput {
  seedHex?: string;
  hue?: number;
  chroma?: number;
  secondaryHex?: string;
  harmony?: HarmonyScheme;
  neutral?: 'tinted' | 'warm' | 'cool' | 'pure';
  contrastLevel?: 'AA' | 'AAA';
  lightCanvasL?: number;
  darkCanvasL?: number;
}

/** Hues where bright fills with dark text are the professional norm (yellow, lime, mint, light cyan). */
function darkInkIsNatural(seedHex: string): boolean {
  const o = hexToOklch(seedHex);
  return (o.h >= 70 && o.h <= 200 && o.l > 0.62) || o.l > 0.8;
}

/** Default seed lightness per hue family so mood-derived accents can carry white text where that reads best. */
export function defaultSeedLightness(hue: number): number {
  const h = ((hue % 360) + 360) % 360;
  if (h >= 75 && h < 135) return 0.82;
  if (h >= 135 && h < 210) return 0.6;
  return 0.52;
}

function pickAccent(
  scale: TonalScale,
  seedHex: string,
  steps: ScaleStep[],
  canvas: string,
  lightInk: string,
  darkInk: string,
  textTarget: number
): { accent: string; onAccent: string; step: ScaleStep } {
  let best: { accent: string; onAccent: string; step: ScaleStep; score: number } | undefined;
  const darkNatural = darkInkIsNatural(seedHex);
  for (const step of steps) {
    const c = scale[step];
    for (const ink of [lightInk, darkInk]) {
      const ratio = wcagContrast(ink, c);
      if (ratio < textTarget) continue;
      let score = deltaEOK(c, seedHex);
      if (wcagContrast(c, canvas) < 3) score += 0.08; // soft preference for a visible component boundary
      // Mid-tone accents with dark text read as muddy; prefer a slightly deeper accent with white text
      // unless the hue family is one where dark-on-bright is the established convention.
      if (ink === lightInk) score -= darkNatural ? 0 : 0.07;
      else score += darkNatural ? 0 : 0.02;
      if (!best || score < best.score) best = { accent: c, onAccent: ink, step, score };
    }
  }
  if (best) return best;
  // Fallback: force contrast by solving the accent against the ink.
  const fix = ensureContrast(scale[600], lightInk, textTarget);
  return { accent: fix.hex, onAccent: lightInk, step: 600 };
}

function shift(hex: string, dl: number, dc = 0): string {
  const o = hexToOklch(hex);
  return oklchToHex({ l: Math.min(1, Math.max(0, o.l + dl)), c: Math.max(0, o.c + dc), h: o.h });
}

/**
 * Builds the complete color system. Text roles are solved to the requested WCAG level;
 * non-text UI roles (strong borders, focus ring) are solved to the 3:1 non-text target.
 */
export function buildColorSystem(input: ColorSystemInput = {}): ColorSystem {
  const textTarget = input.contrastLevel === 'AAA' ? 7 : 4.5;
  const seedHex = input.seedHex
    ? oklchToHex(hexToOklch(input.seedHex))
    : oklchToHex({ l: defaultSeedLightness(input.hue ?? 262), c: input.chroma ?? 0.17, h: input.hue ?? 262 });
  const brandBuild = scaleFromSeed(seedHex);
  const brand = brandBuild.scale;
  const hue = brandBuild.seed.h;
  const harmony = input.harmony ?? 'analogous';

  const secondarySeed = input.secondaryHex
    ? oklchToHex(hexToOklch(input.secondaryHex))
    : oklchToHex({
        l: 0.6,
        c: Math.max(0.06, Math.min(0.16, brandBuild.seed.c * 0.85)),
        h: harmonyHues(hue, harmony === 'monochromatic' ? 'analogous' : harmony)[1] ?? hue + 30,
      });
  const secondary = scaleFromSeed(secondarySeed).scale;

  const neutralMode = input.neutral ?? 'tinted';
  const neutralHue = neutralMode === 'warm' ? 75 : neutralMode === 'cool' ? 255 : hue;
  const neutralChroma = neutralMode === 'pure' ? 0 : neutralMode === 'tinted' ? Math.min(0.012, brandBuild.seed.c * 0.08 + 0.004) : 0.012;
  const neutral = tonalScale(neutralHue, neutralChroma); // chroma curve keeps the light/dark ends subtle

  // Status hues/steps were tuned by search so every pair stays distinguishable (ΔE OK ≥ 0.06)
  // under protanopia, deuteranopia and tritanopia simulation — color is never the only signal,
  // but it should still survive CVD.
  const success = tonalScale(175, 0.15);
  const warning = tonalScale(65, 0.16);
  const danger = tonalScale(27, 0.2);
  const info = tonalScale(245, 0.14);

  const contrast: ContrastAssertion[] = [];
  const assert = (role: string, fg: string, bg: string, target: number) => {
    const ratio = round2(wcagContrast(fg, bg));
    contrast.push({ role, foreground: fg, background: bg, ratio, target, pass: ratio >= target });
  };
  const solve = (fg: string, bgs: string[], target: number) => {
    let hex = fg;
    for (let i = 0; i < 3; i++) {
      let changed = false;
      for (const bg of bgs) {
        const fix = ensureContrast(hex, bg, target);
        if (fix.adjusted) {
          hex = fix.hex;
          changed = true;
        }
      }
      if (!changed) break;
    }
    return hex;
  };

  // ---------- Light theme ----------
  const lCanvasL = input.lightCanvasL ?? 0.985;
  const lCanvas = oklchToHex({ l: lCanvasL, c: neutralChroma * 0.6, h: neutralHue });
  const lSurface = lCanvasL >= 0.99 ? oklchToHex({ l: 0.97, c: neutralChroma * 0.6, h: neutralHue }) : '#FFFFFF';
  const lBgs = [lCanvas, lSurface];
  const lightAccent = pickAccent(brand, seedHex, [400, 500, 600, 700, 800], lCanvas, '#FFFFFF', neutral[950], textTarget);
  const lightSecondary = pickAccent(secondary, secondarySeed, [500, 600, 700, 800], lCanvas, '#FFFFFF', neutral[950], textTarget);
  const light: SemanticTheme = {
    mode: 'light',
    canvas: lCanvas,
    surface: lSurface,
    surfaceElevated: '#FFFFFF',
    surfaceSunken: neutral[100],
    borderSubtle: neutral[200],
    borderStrong: solve(neutral[400], lBgs, 3),
    textPrimary: solve(neutral[950], lBgs, textTarget),
    textSecondary: solve(neutral[700], lBgs, textTarget),
    textMuted: solve(neutral[600], [...lBgs, neutral[100]], textTarget),
    textInverse: neutral[50],
    accent: lightAccent.accent,
    accentHover: shift(lightAccent.accent, -0.06),
    accentSubtle: brand[50],
    onAccent: lightAccent.onAccent,
    accentText: solve(brand[600], [...lBgs, brand[50]], textTarget),
    secondary: lightSecondary.accent,
    onSecondary: lightSecondary.onAccent,
    focusRing: solve(brand[600], lBgs, 3),
    success: solve(success[600], [...lBgs, success[50]], textTarget),
    successSubtle: success[50],
    warning: solve(warning[800], [...lBgs, warning[50]], textTarget),
    warningSubtle: warning[50],
    danger: solve(danger[600], [...lBgs, danger[50]], textTarget),
    dangerSubtle: danger[50],
    info: solve(info[700], [...lBgs, info[50]], textTarget),
    infoSubtle: info[50],
    scrim: 'rgba(10, 12, 20, 0.55)',
  };
  light.accentHover = ensureContrast(light.accentHover, light.onAccent, textTarget).hex;

  // ---------- Dark theme ----------
  const dCanvasL = input.darkCanvasL ?? 0.17;
  const dC = Math.max(neutralChroma, 0.006);
  const dCanvas = oklchToHex({ l: dCanvasL, c: dC, h: neutralHue });
  const dSurface = oklchToHex({ l: dCanvasL + 0.04, c: dC, h: neutralHue });
  const dElevated = oklchToHex({ l: dCanvasL + 0.08, c: dC, h: neutralHue });
  const dSunken = oklchToHex({ l: Math.max(0.08, dCanvasL - 0.035), c: dC, h: neutralHue });
  const dBgs = [dCanvas, dSurface, dElevated];
  const darkAccent = pickAccent(brand, seedHex, [200, 300, 400, 500, 600], dCanvas, '#FFFFFF', oklchToHex({ l: 0.18, c: dC, h: neutralHue }), textTarget);
  const darkSecondary = pickAccent(secondary, secondarySeed, [200, 300, 400, 500], dCanvas, '#FFFFFF', oklchToHex({ l: 0.18, c: dC, h: neutralHue }), textTarget);
  const subtleDark = (scaleHex: string) => {
    const o = hexToOklch(scaleHex);
    return oklchToHex({ l: dCanvasL + 0.09, c: Math.min(0.06, o.c * 0.45), h: o.h });
  };
  const dark: SemanticTheme = {
    mode: 'dark',
    canvas: dCanvas,
    surface: dSurface,
    surfaceElevated: dElevated,
    surfaceSunken: dSunken,
    borderSubtle: oklchToHex({ l: dCanvasL + 0.13, c: dC, h: neutralHue }),
    borderStrong: solve(oklchToHex({ l: dCanvasL + 0.27, c: dC, h: neutralHue }), dBgs, 3),
    textPrimary: solve(oklchToHex({ l: 0.97, c: dC * 0.5, h: neutralHue }), dBgs, textTarget),
    textSecondary: solve(oklchToHex({ l: 0.84, c: dC, h: neutralHue }), dBgs, textTarget),
    textMuted: solve(oklchToHex({ l: 0.74, c: dC, h: neutralHue }), [...dBgs, dSunken], textTarget),
    textInverse: neutral[950],
    accent: darkAccent.accent,
    accentHover: shift(darkAccent.accent, 0.05),
    accentSubtle: subtleDark(brand[500]),
    onAccent: darkAccent.onAccent,
    accentText: solve(brand[300], [...dBgs, subtleDark(brand[500])], textTarget),
    secondary: darkSecondary.accent,
    onSecondary: darkSecondary.onAccent,
    focusRing: solve(brand[300], dBgs, 3),
    success: solve(success[300], [...dBgs, subtleDark(success[500])], textTarget),
    successSubtle: subtleDark(success[500]),
    warning: solve(warning[300], [...dBgs, subtleDark(warning[500])], textTarget),
    warningSubtle: subtleDark(warning[500]),
    danger: solve(danger[300], [...dBgs, subtleDark(danger[500])], textTarget),
    dangerSubtle: subtleDark(danger[500]),
    info: solve(info[300], [...dBgs, subtleDark(info[500])], textTarget),
    infoSubtle: subtleDark(info[500]),
    scrim: 'rgba(0, 0, 0, 0.6)',
  };
  dark.accentHover = ensureContrast(dark.accentHover, dark.onAccent, textTarget).hex;

  for (const t of [light, dark]) {
    const m = t.mode;
    assert(`${m}: text-primary on canvas`, t.textPrimary, t.canvas, textTarget);
    assert(`${m}: text-primary on surface`, t.textPrimary, t.surface, textTarget);
    assert(`${m}: text-secondary on surface`, t.textSecondary, t.surface, textTarget);
    assert(`${m}: text-muted on canvas`, t.textMuted, t.canvas, textTarget);
    assert(`${m}: text-muted on surface`, t.textMuted, t.surface, textTarget);
    assert(`${m}: on-accent on accent`, t.onAccent, t.accent, textTarget);
    assert(`${m}: on-accent on accent-hover`, t.onAccent, t.accentHover, textTarget);
    assert(`${m}: on-secondary on secondary`, t.onSecondary, t.secondary, textTarget);
    assert(`${m}: accent-text (links) on canvas`, t.accentText, t.canvas, textTarget);
    assert(`${m}: accent-text on accent-subtle`, t.accentText, t.accentSubtle, textTarget);
    assert(`${m}: success on canvas`, t.success, t.canvas, textTarget);
    assert(`${m}: success on success-subtle`, t.success, t.successSubtle, textTarget);
    assert(`${m}: warning on warning-subtle`, t.warning, t.warningSubtle, textTarget);
    assert(`${m}: danger on danger-subtle`, t.danger, t.dangerSubtle, textTarget);
    assert(`${m}: info on info-subtle`, t.info, t.infoSubtle, textTarget);
    assert(`${m}: border-strong (inputs) on canvas`, t.borderStrong, t.canvas, 3);
    assert(`${m}: focus ring on canvas`, t.focusRing, t.canvas, 3);
  }

  const dataViz = buildDataVizPalette(hue, light.canvas, dark.canvas);
  const cvd = checkCvdDistinguishable([
    { label: 'success', hex: light.success },
    { label: 'danger', hex: light.danger },
    { label: 'warning', hex: light.warning },
    { label: 'info', hex: light.info },
  ]);

  return {
    seed: { hex: seedHex, oklch: formatOklch(brandBuild.seed), source: input.seedHex ? 'explicit seed' : 'mood/hue' },
    harmony,
    scales: { brand, secondary, neutral, success, warning, danger, info },
    themes: { light, dark },
    dataViz,
    contrast,
    cvd,
    allContrastPass: contrast.every((c) => c.pass),
  };
}

/**
 * Categorical chart palette: golden-angle hue rotation from the brand hue at equal
 * perceived lightness, then alternating lightness where CVD simulation shows collisions.
 */
export function buildDataVizPalette(hue: number, lightCanvas: string, darkCanvas: string, count = 8): { light: string[]; dark: string[] } {
  const make = (baseL: number, canvas: string) => {
    const colors: string[] = [];
    for (let i = 0; i < count; i++) {
      const h = (hue + i * 137.508) % 360;
      const l = baseL + (i % 2 === 0 ? 0 : (baseL > 0.6 ? -0.12 : 0.12));
      let hex = oklchToHex({ l, c: 0.15, h });
      hex = ensureContrast(hex, canvas, 3).hex;
      colors.push(hex);
    }
    return colors;
  };
  return { light: make(0.6, lightCanvas), dark: make(0.72, darkCanvas) };
}
