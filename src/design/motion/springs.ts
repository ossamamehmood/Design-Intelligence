/**
 * Spring physics → native CSS `linear()` easing.
 *
 * Solves the damped harmonic oscillator analytically (under-, critically- and over-damped),
 * finds the settling time, samples the curve and simplifies it (Ramer–Douglas–Peucker) into a
 * compact `linear(...)` string. Springs then run on the compositor with zero JavaScript.
 * Supported by Chromium 113+, Firefox 112+, Safari 17.2+ (callers keep a cubic-bezier fallback).
 */

export interface SpringParams {
  stiffness: number; // k
  damping: number; // c
  mass?: number; // m
  velocity?: number; // initial velocity (units/s, toward target is positive)
}

export const SPRING_PRESETS: Record<string, SpringParams & { label: string }> = {
  gentle: { stiffness: 120, damping: 20, mass: 1, label: 'Gentle — calm, no overshoot' },
  smooth: { stiffness: 170, damping: 26, mass: 1, label: 'Smooth — near-critical, UI default' },
  snappy: { stiffness: 420, damping: 32, mass: 1, label: 'Snappy — fast with a hint of overshoot' },
  bouncy: { stiffness: 300, damping: 14, mass: 1, label: 'Bouncy — playful overshoot' },
  wobbly: { stiffness: 180, damping: 9, mass: 1, label: 'Wobbly — expressive, use sparingly' },
  heavy: { stiffness: 90, damping: 22, mass: 1.6, label: 'Heavy — weighty, luxurious settle' },
};

/** Position x(t) moving from 0 to 1. */
export function springPosition(p: SpringParams, t: number): number {
  const m = p.mass ?? 1;
  const k = p.stiffness;
  const c = p.damping;
  const v0 = -(p.velocity ?? 0); // displacement form: x = 1 - y, y(0) = 1, y'(0) = -v
  const w0 = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(k * m));
  let y: number;
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    y = Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0 + v0) / wd) * Math.sin(wd * t));
  } else if (zeta === 1) {
    y = Math.exp(-w0 * t) * (1 + (w0 + v0) * t);
  } else {
    const s = w0 * Math.sqrt(zeta * zeta - 1);
    const r1 = -zeta * w0 + s;
    const r2 = -zeta * w0 - s;
    const a = (v0 - r2) / (r1 - r2);
    const b = 1 - a;
    y = a * Math.exp(r1 * t) + b * Math.exp(r2 * t);
  }
  return 1 - y;
}

/** Time (s) after which the spring stays within `epsilon` of rest. */
export function settlingTime(p: SpringParams, epsilon = 0.001): number {
  const step = 1 / 600;
  let last = 0;
  for (let t = 0; t < 10; t += step) if (Math.abs(springPosition(p, t) - 1) > epsilon) last = t;
  return Math.max(step, last + step);
}

function rdp(points: Array<[number, number]>, tol: number): Array<[number, number]> {
  if (points.length < 3) return points;
  const [x1, y1] = points[0];
  const [x2, y2] = points[points.length - 1];
  let maxD = -1;
  let idx = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const d = Math.abs((y2 - y1) * x - (x2 - x1) * y + x2 * y1 - y2 * x1) / Math.hypot(y2 - y1, x2 - x1);
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }
  if (maxD <= tol) return [points[0], points[points.length - 1]];
  const left = rdp(points.slice(0, idx + 1), tol);
  const right = rdp(points.slice(idx), tol);
  return [...left.slice(0, -1), ...right];
}

export interface SpringEasing {
  easing: string; // CSS linear(...)
  durationMs: number;
  overshootPct: number;
  fallback: string; // cubic-bezier approximation for old engines
  points: number;
}

export function springEasing(p: SpringParams, opts: { tolerance?: number; samples?: number } = {}): SpringEasing {
  const T = settlingTime(p);
  const n = opts.samples ?? 120;
  const pts: Array<[number, number]> = [];
  let peak = 0;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * T;
    const x = i === n ? 1 : springPosition(p, t);
    peak = Math.max(peak, x);
    pts.push([i / n, x]);
  }
  const simplified = rdp(pts, opts.tolerance ?? 0.0025);
  const stops = simplified.map(([t, x], i) => {
    const v = Number(x.toFixed(4));
    if (i === 0 || i === simplified.length - 1) return String(v);
    return `${v} ${Number((t * 100).toFixed(2))}%`;
  });
  const overshootPct = Math.max(0, Math.round((peak - 1) * 1000) / 10);
  return {
    easing: `linear(${stops.join(', ')})`,
    durationMs: Math.round(T * 1000),
    overshootPct,
    fallback: overshootPct > 2 ? 'cubic-bezier(0.34, 1.56, 0.64, 1)' : 'cubic-bezier(0.22, 1, 0.36, 1)',
    points: simplified.length,
  };
}

export function springPreset(name: keyof typeof SPRING_PRESETS | string): SpringEasing {
  return springEasing(SPRING_PRESETS[name] ?? SPRING_PRESETS.smooth);
}
