/**
 * DI Composer: visual worlds. A direction's living background (aurora, gradient mesh, flow field, light pools,
 * waves, contours, halftone), drawn by DI's dependency-free WebGL shaders in the brand palette.
 *
 * Two guarantees:
 *  - Contrast: every shader pixel is a convex mix of its four colours, so the scrim over it is computed to keep the
 *    text, secondary text and accent above WCAG thresholds over ANY frame (scrimAlphaFor).
 *  - Exports stay static: under .di-still / .di-capturing (Figma, SVG, Adobe, PNG) the canvas is hidden and a CSS
 *    gradient made of the same colours stands in, so the design reads the same as plain layers.
 */
import type { StudioConcept, StudioPlan } from '../engine/engine.mjs';
import { scrimAlphaFor, shaderCanvasHtml, shaderRuntimeJs, SHADER_CSS, type ShaderId } from '../engine/engine.mjs';

export type World = ShaderId | 'none';

/** Each direction's default world. Type-led directions (Swiss, civic, brutalist) keep type and grid as their signature. */
const BY_ARCHETYPE: Record<string, World> = {
  'dark-tech-luxe': 'aurora',
  'data-dense-pro': 'mesh',
  'playful-pop': 'mesh',
  'gallery-avant': 'flow',
  'bold-sport': 'flow',
  'editorial-warmth': 'grain',
  'quiet-luxury': 'grain',
  'soft-organic': 'grain',
  'nordic-calm': 'waves',
  'retro-modern': 'dots',
  'swiss-precision': 'none',
  'civic-accessible': 'none',
  'neo-brutalist': 'none',
};

const TECH = /^(ai|tech|software|saas|fintech|crypto|developer|security|data|gaming|web3)$/;
const PLACE = /^(architecture|real-estate|travel|outdoor|maps)$/;

export function worldOf(concept: StudioConcept, plan: StudioPlan, override?: World): World {
  if (override) return override;
  const base = BY_ARCHETYPE[concept.archetypeId] ?? 'none';
  if (base === 'none') return base;
  // The industry sharpens the pick: tech gets light-and-signal fields, places get contours.
  if (TECH.test(plan.industry)) return concept.mode === 'dark' ? 'aurora' : base === 'grain' || base === 'waves' ? 'mesh' : base;
  if (PLACE.test(plan.industry) && base !== 'dots') return 'topo';
  return base;
}

// ---------------------------------------------------------------------------------------------- colour helpers
const rgb = (h: string): [number, number, number] => {
  const x = h.replace('#', '').trim();
  const f = x.length === 3 ? x.split('').map((c) => c + c).join('') : x.slice(0, 6);
  return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) || 0) as [number, number, number];
};
const hex = (c: number[]) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
/** a mixed toward b by t (sRGB, like color-mix(in srgb)). */
export const mix = (a: string, b: string, t: number) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * t)); };
const isHex = (s: string) => /^#[0-9a-f]{3,8}$/i.test(s.trim());

/** Hue in degrees (HSL) and a copy of the colour turned by `deg` around the wheel, same saturation and lightness. */
function hsl(h: string): [number, number, number] {
  const [r, g, b] = rgb(h).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(hue * 60 + 360) % 360, s, l];
}
function turn(h: string, deg: number): string {
  const [hue, s, l] = hsl(h);
  const H = (hue + deg + 360) % 360, c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((H / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = H < 60 ? [c, x, 0] : H < 120 ? [x, c, 0] : H < 180 ? [0, c, x] : H < 240 ? [0, x, c] : H < 300 ? [x, 0, c] : [c, 0, x];
  return hex([r + m, g + m, b + m].map((v) => v * 255));
}
/**
 * The second light of a sky. Light mixes like paint here: a complementary secondary (teal with rust) blends into
 * mud where the two meet. Near the accent it is kept; far from it, a neighbour of the accent stands in, which is
 * how real auroras and glows look (one family of hues, a little apart).
 */
function partner(accent: string, secondary: string): string {
  if (!isHex(secondary)) return turn(accent, 38);
  const a = hsl(accent)[0], b = hsl(secondary)[0], gap = Math.abs(((b - a + 540) % 360) - 180);
  return gap <= 75 ? secondary : turn(accent, 38);
}

/** Four shader colours from the palette: the field, then the lights. Dark worlds glow, light worlds stay pastel. */
function colours(world: World, concept: StudioConcept): [string, string, string, string] {
  const { canvas, accent, secondary, surface } = concept.palette;
  const sec = partner(accent, secondary);
  if (concept.mode === 'dark') {
    if (world === 'aurora') return [canvas, mix(canvas, accent, 0.85), mix(canvas, sec, 0.7), mix(accent, sec, 0.5)];
    if (world === 'dots' || world === 'topo') return [canvas, mix(canvas, accent, 0.7), mix(canvas, sec, 0.45), mix(canvas, accent, 0.3)];
    return [mix(canvas, '#000000', 0.15), mix(canvas, accent, 0.7), mix(canvas, sec, 0.55), mix(canvas, accent, 0.35)];
  }
  if (world === 'dots' || world === 'topo') return [canvas, mix(canvas, accent, 0.55), mix(canvas, sec, 0.35), mix(canvas, accent, 0.25)];
  if (world === 'waves') return [canvas, mix(canvas, accent, 0.5), mix(canvas, sec, 0.45), mix(canvas, accent, 0.3)];
  return [canvas, mix(canvas, accent, 0.42), mix(canvas, sec, 0.36), mix(surface, accent, 0.18)];
}

export interface Sky {
  world: World;
  /** The background layer: static gradient + live canvas + contrast scrim. Empty for 'none'. */
  html: string;
}

let seq = 0;

/**
 * A sky for one surface. `text` lists the colours that must stay readable over it (with their target ratio),
 * `ground` is the colour of the surface it sits on (the scrim is made of it).
 */
export function sky(world: World, cols: [string, string, string, string], ground: string, text: Array<[string, number]>, seed = 0): Sky {
  if (world === 'none' || !cols.every(isHex) || !isHex(ground)) return { world: 'none', html: '' };
  const alpha = Math.max(0.12, ...text.filter(([c]) => isHex(c)).map(([c, t]) => scrimAlphaFor(c, cols, ground, t)));
  const [c0, c1, c2, c3] = cols;
  const still = `radial-gradient(70% 90% at 12% 0%,${c1},transparent 70%),radial-gradient(60% 80% at 92% 18%,${c2},transparent 70%),radial-gradient(80% 70% at 60% 100%,${c3},transparent 75%),${c0}`;
  const id = `sky${seq++ % 1000}`;
  return {
    world,
    html: `<div class="sky" id="${id}" aria-hidden="true" style="background:${still}">${shaderCanvasHtml({ preset: world, colors: cols, seed })}<i class="scrim-c" style="background:${ground};opacity:${alpha.toFixed(2)}"></i></div>`,
  };
}

/**
 * The hero's sky for a concept: page canvas as ground. Inside a sky hero all copy is set in the text colour (see
 * .has-sky in landing.ts), so the scrim only has to guard the text at AA (4.5). That keeps the light visible. The
 * highlight word can't sit in the accent itself over an accent-coloured light, so `hl` is the accent moved toward
 * the text colour just far enough to clear large-text AA (3) over every frame at that scrim.
 */
export function heroSky(world: World, concept: StudioConcept, seed: number): Sky & { hl?: string } {
  const { canvas, text, accent } = concept.palette;
  const cols = colours(world, concept);
  const s = sky(world, cols, canvas, [[text, 4.5]], seed);
  if (!s.html || !isHex(accent) || !isHex(text)) return s;
  const alpha = Number(/scrim-c"[^>]*opacity:([\d.]+)/.exec(s.html)?.[1] ?? 1);
  for (let k = 0; k <= 20; k++) {
    const hl = mix(accent, text, k / 20);
    if (scrimAlphaFor(hl, cols, canvas, 3) <= alpha) return { ...s, hl };
  }
  return { ...s, hl: text };
}

/** A sky for the accent band (CTA): the accent's own family of colours, band text kept readable. */
export function bandSky(world: World, concept: StudioConcept, seed: number): Sky {
  const { accent, onAccent, secondary, canvas } = concept.palette;
  if (world === 'none' || !isHex(accent) || !isHex(onAccent)) return { world: 'none', html: '' };
  const sec = partner(accent, secondary);
  const cols: [string, string, string, string] = [accent, mix(accent, sec, 0.55), mix(accent, canvas, 0.35), mix(accent, onAccent, 0.18)];
  return sky(world === 'dots' || world === 'topo' ? world : world === 'waves' ? 'waves' : 'flow', cols, accent, [[onAccent, 4.5]], seed + 7);
}

export const seedOf = (s: string) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 9973, 7);

/** CSS for skies: the layer stack, the fade into the page, and the static stand-in for exports. */
export const SKY_CSS = `${SHADER_CSS}
.sky{position:absolute;inset:0;z-index:0;overflow:hidden;pointer-events:none;-webkit-mask-image:linear-gradient(180deg,#000 62%,transparent);mask-image:linear-gradient(180deg,#000 62%,transparent)}
.sky .scrim-c{position:absolute;inset:0;display:block}
.band .sky{-webkit-mask-image:none;mask-image:none}
.di-still .sky canvas,.di-capturing .sky canvas{display:none}`;

/** The shader runtime, once per page that has a sky. */
export const skyScript = (used: boolean) => (used ? `<script>${shaderRuntimeJs()}</script>` : '');
