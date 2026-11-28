/**
 * Color-vision-deficiency (CVD) simulation using the Machado, Oliveira & Fernandes (2009)
 * physiologically-based model at severity 1.0, applied in linear sRGB.
 * Used to verify that semantic colors (success/danger, chart series) stay distinguishable.
 */
import { deltaEOK, linearToSrgb, parseColor, rgbToHex, srgbToLinear } from './oklch.js';

export type CvdType = 'protanopia' | 'deuteranopia' | 'tritanopia' | 'achromatopsia';

const MATRICES: Record<Exclude<CvdType, 'achromatopsia'>, number[]> = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function simulateCvd(hex: string, type: CvdType): string {
  const rgb = parseColor(hex);
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);
  if (type === 'achromatopsia') {
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const v = linearToSrgb(clamp01(y));
    return rgbToHex({ r: v, g: v, b: v });
  }
  const m = MATRICES[type];
  const out = {
    r: m[0] * r + m[1] * g + m[2] * b,
    g: m[3] * r + m[4] * g + m[5] * b,
    b: m[6] * r + m[7] * g + m[8] * b,
  };
  return rgbToHex({ r: linearToSrgb(clamp01(out.r)), g: linearToSrgb(clamp01(out.g)), b: linearToSrgb(clamp01(out.b)) });
}

export interface CvdPairCheck {
  pair: [string, string];
  labels: [string, string];
  worstType: CvdType;
  worstDeltaE: number;
  distinguishable: boolean;
}

/**
 * Checks that every pair of colors remains distinguishable (ΔE OK ≥ threshold) for
 * protanopia, deuteranopia and tritanopia. 0.06 ≈ clearly different at a glance.
 */
export function checkCvdDistinguishable(
  colors: Array<{ label: string; hex: string }>,
  threshold = 0.06
): CvdPairCheck[] {
  const types: CvdType[] = ['protanopia', 'deuteranopia', 'tritanopia'];
  const results: CvdPairCheck[] = [];
  for (let i = 0; i < colors.length; i++) {
    for (let j = i + 1; j < colors.length; j++) {
      let worstType: CvdType = 'protanopia';
      let worst = Infinity;
      for (const t of types) {
        const d = deltaEOK(simulateCvd(colors[i].hex, t), simulateCvd(colors[j].hex, t));
        if (d < worst) {
          worst = d;
          worstType = t;
        }
      }
      results.push({
        pair: [colors[i].hex, colors[j].hex],
        labels: [colors[i].label, colors[j].label],
        worstType,
        worstDeltaE: Math.round(worst * 1000) / 1000,
        distinguishable: worst >= threshold,
      });
    }
  }
  return results;
}
