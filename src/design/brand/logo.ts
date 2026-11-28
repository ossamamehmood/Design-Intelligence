/**
 * Parametric logo system.
 *
 * Geometric marks are pure vector paths (no fonts) so they are production-ready at any size.
 * Wordmark lockups set the brand name in the concept's display face; DI flags that text must be
 * outlined in a vector editor before trademark filing (no font outlining without font files).
 */

export type MarkKind = 'orbit' | 'stack' | 'spark' | 'fold' | 'petal' | 'arc' | 'grid' | 'wave' | 'prism' | 'monogram' | 'frame' | 'sun';

export interface MarkColors {
  primary: string;
  secondary: string;
  ink: string;
  paper: string;
}

export interface LogoConcept {
  kind: MarkKind;
  name: string;
  idea: string;
  svg: (c: MarkColors, opts?: { mono?: boolean; initials?: string; fontFamily?: string; fontWeight?: number }) => string;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function wrap(inner: string, label: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="${esc(label)}">${inner}</svg>`;
}

export const MARKS: Record<MarkKind, LogoConcept> = {
  orbit: {
    kind: 'orbit', name: 'Orbit', idea: 'A body and its satellite — momentum, ecosystem, gravity of a core product.',
    svg: (c, o) => wrap(`<circle cx="30" cy="34" r="20" fill="${c.primary}"/><circle cx="48" cy="14" r="8" fill="${o?.mono ? c.primary : c.secondary}"/><circle cx="30" cy="34" r="8" fill="${o?.mono ? c.paper : c.paper}" opacity="${o?.mono ? 1 : 0.92}"/>`, 'Orbit mark'),
  },
  stack: {
    kind: 'stack', name: 'Stack', idea: 'Offset layers — infrastructure, composability, things built on each other.',
    svg: (c, o) => wrap(`<rect x="6" y="8" width="40" height="12" rx="6" fill="${c.primary}"/><rect x="14" y="26" width="40" height="12" rx="6" fill="${o?.mono ? c.primary : c.secondary}"/><rect x="22" y="44" width="36" height="12" rx="6" fill="${c.primary}" opacity="${o?.mono ? 1 : 0.85}"/>`, 'Stack mark'),
  },
  spark: {
    kind: 'spark', name: 'Spark', idea: 'A four-point star — insight, the moment of an idea, guidance.',
    svg: (c, o) => wrap(`<path d="M32 4 C34 22 42 30 60 32 C42 34 34 42 32 60 C30 42 22 34 4 32 C22 30 30 22 32 4 Z" fill="${c.primary}"/><circle cx="50" cy="14" r="5" fill="${o?.mono ? c.primary : c.secondary}"/>`, 'Spark mark'),
  },
  fold: {
    kind: 'fold', name: 'Fold', idea: 'A folded square — craft, precision, a page turning to something new.',
    svg: (c, o) => wrap(`<path d="M8 8 H56 V56 H8 Z" fill="${c.primary}"/><path d="M56 8 V56 H8 Z" fill="${o?.mono ? c.paper : c.secondary}" opacity="${o?.mono ? 0.28 : 1}"/><path d="M8 56 L56 8" stroke="${c.paper}" stroke-width="2.5"/>`, 'Fold mark'),
  },
  petal: {
    kind: 'petal', name: 'Petal', idea: 'Four quarter-circles meeting — growth, care, a community around a center.',
    svg: (c, o) => {
      const s = o?.mono ? c.primary : c.secondary;
      return wrap(`<path d="M32 32 V6 A26 26 0 0 0 6 32 Z" fill="${c.primary}"/><path d="M32 32 H58 A26 26 0 0 0 32 6 Z" fill="${s}"/><path d="M32 32 V58 A26 26 0 0 0 58 32 Z" fill="${c.primary}"/><path d="M32 32 H6 A26 26 0 0 0 32 58 Z" fill="${s}"/>`, 'Petal mark');
    },
  },
  arc: {
    kind: 'arc', name: 'Signal', idea: 'Concentric arcs — reach, resonance, a voice that carries.',
    svg: (c, o) => wrap(`<circle cx="16" cy="48" r="6" fill="${c.primary}"/><path d="M16 30 A18 18 0 0 1 34 48" fill="none" stroke="${c.primary}" stroke-width="6" stroke-linecap="round"/><path d="M16 14 A34 34 0 0 1 50 48" fill="none" stroke="${o?.mono ? c.primary : c.secondary}" stroke-width="6" stroke-linecap="round"/>`, 'Signal mark'),
  },
  grid: {
    kind: 'grid', name: 'Module', idea: 'A modular grid with one turned tile — system thinking with a point of view.',
    svg: (c, o) => wrap(`<rect x="6" y="6" width="23" height="23" rx="4" fill="${c.primary}"/><rect x="35" y="6" width="23" height="23" rx="4" fill="${c.primary}"/><rect x="6" y="35" width="23" height="23" rx="4" fill="${c.primary}"/><rect x="35" y="35" width="23" height="23" rx="11.5" fill="${o?.mono ? c.primary : c.secondary}"/>`, 'Module mark'),
  },
  wave: {
    kind: 'wave', name: 'Current', idea: 'Three flowing lines — calm, flow, natural rhythm.',
    svg: (c, o) => {
      const s = o?.mono ? c.primary : c.secondary;
      const w = (y: number, col: string) => `<path d="M6 ${y} C14 ${y - 8} 22 ${y - 8} 32 ${y} S50 ${y + 8} 58 ${y}" fill="none" stroke="${col}" stroke-width="5.5" stroke-linecap="round"/>`;
      return wrap(`${w(18, c.primary)}${w(32, s)}${w(46, c.primary)}`, 'Current mark');
    },
  },
  prism: {
    kind: 'prism', name: 'Prism', idea: 'A faceted triangle — clarity, refraction, turning complexity into insight.',
    svg: (c, o) => wrap(`<path d="M32 6 L60 56 H4 Z" fill="${c.primary}"/><path d="M32 6 L44 56 H20 Z" fill="${o?.mono ? c.paper : c.secondary}" opacity="${o?.mono ? 0.3 : 1}"/><path d="M32 6 L32 56" stroke="${c.paper}" stroke-width="1.5" opacity="0.6"/>`, 'Prism mark'),
  },
  monogram: {
    kind: 'monogram', name: 'Monogram', idea: 'The brand initials in a confident container — heritage and directness.',
    svg: (c, o) => {
      const initials = esc((o?.initials ?? 'DI').slice(0, 2));
      const size = initials.length > 1 ? 26 : 34;
      return wrap(`<rect x="4" y="4" width="56" height="56" rx="14" fill="${c.primary}"/><text x="32" y="33" text-anchor="middle" dominant-baseline="central" font-family="${esc(o?.fontFamily ?? 'system-ui, sans-serif')}" font-weight="${o?.fontWeight ?? 700}" font-size="${size}" fill="${c.paper}" letter-spacing="-0.5">${initials}</text>`, 'Monogram mark');
    },
  },
  frame: {
    kind: 'frame', name: 'Frame', idea: 'An open frame with a focal point — curation, perspective, attention.',
    svg: (c, o) => wrap(`<path d="M8 24 V8 H24 M40 8 H56 V24 M56 40 V56 H40 M24 56 H8 V40" fill="none" stroke="${c.primary}" stroke-width="5" stroke-linecap="square"/><circle cx="32" cy="32" r="9" fill="${o?.mono ? c.primary : c.secondary}"/>`, 'Frame mark'),
  },
  sun: {
    kind: 'sun', name: 'Horizon', idea: 'A rising sun over a horizon line — optimism, warmth, a new day.',
    svg: (c, o) => wrap(`<path d="M10 40 A22 22 0 0 1 54 40 Z" fill="${c.primary}"/><rect x="4" y="46" width="56" height="5" rx="2.5" fill="${o?.mono ? c.primary : c.secondary}"/><rect x="14" y="55" width="36" height="5" rx="2.5" fill="${o?.mono ? c.primary : c.secondary}" opacity="0.7"/>`, 'Horizon mark'),
  },
};

const ARCHETYPE_MARKS: Record<string, MarkKind[]> = {
  'swiss-precision': ['grid', 'stack', 'fold', 'monogram'],
  'editorial-warmth': ['monogram', 'sun', 'frame', 'arc'],
  'dark-tech-luxe': ['prism', 'orbit', 'stack', 'spark'],
  'neo-brutalist': ['grid', 'spark', 'fold', 'monogram'],
  'quiet-luxury': ['monogram', 'arc', 'frame', 'petal'],
  'soft-organic': ['petal', 'wave', 'sun', 'orbit'],
  'playful-pop': ['spark', 'petal', 'grid', 'orbit'],
  'nordic-calm': ['wave', 'arc', 'orbit', 'frame'],
  'data-dense-pro': ['stack', 'grid', 'prism', 'monogram'],
  'bold-sport': ['spark', 'prism', 'fold', 'monogram'],
  'civic-accessible': ['frame', 'stack', 'sun', 'monogram'],
  'retro-modern': ['sun', 'monogram', 'petal', 'arc'],
  'gallery-avant': ['frame', 'fold', 'arc', 'monogram'],
};

export function marksForArchetype(archetypeId: string, count = 4): LogoConcept[] {
  const kinds = ARCHETYPE_MARKS[archetypeId] ?? ['orbit', 'grid', 'spark', 'monogram'];
  return kinds.slice(0, count).map((k) => MARKS[k]);
}

export function initialsOf(name: string): string {
  const words = name.replace(/[^A-Za-z0-9& ]/g, ' ').split(/\s+/).filter((w) => w && w !== '&');
  if (words.length === 0) return 'DI';
  if (words.length === 1) return words[0].slice(0, 1).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

/** Horizontal or stacked lockup: mark + wordmark set in the display face. */
export function lockupSvg(opts: {
  markSvg: string;
  name: string;
  layout: 'horizontal' | 'stacked';
  textColor: string;
  fontFamily: string;
  fontWeight: number;
  uppercase?: boolean;
  background?: string;
}): string {
  const inner = opts.markSvg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const name = esc(opts.uppercase ? opts.name.toUpperCase() : opts.name);
  const charW = 0.58;
  const fs = 40;
  const textW = Math.round(opts.name.length * fs * charW);
  const bg = opts.background ? `<rect width="100%" height="100%" fill="${opts.background}"/>` : '';
  if (opts.layout === 'horizontal') {
    const w = 64 + 20 + textW + 16;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 80" width="${w * 2}" height="160" role="img" aria-label="${esc(opts.name)} logo">${bg}<g transform="translate(8 8)">${inner}</g><text x="${64 + 24}" y="41" dominant-baseline="central" font-family="${esc(opts.fontFamily)}" font-weight="${opts.fontWeight}" font-size="${fs}" letter-spacing="-0.5" fill="${opts.textColor}">${name}</text></svg>`;
  }
  const w = Math.max(160, textW + 32);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 150" width="${w * 2}" height="300" role="img" aria-label="${esc(opts.name)} logo">${bg}<g transform="translate(${(w - 64) / 2} 8)">${inner}</g><text x="${w / 2}" y="118" text-anchor="middle" dominant-baseline="central" font-family="${esc(opts.fontFamily)}" font-weight="${opts.fontWeight}" font-size="${fs * 0.8}" letter-spacing="-0.4" fill="${opts.textColor}">${name}</text></svg>`;
}
