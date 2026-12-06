/**
 * Icons and small animations from a sentence, on free open models:
 *   OmniSVG 3B (Apache 2.0) writes an SVG icon or illustration from text.
 *   OmniLottie (Apache 2.0) writes a Lottie animation from text.
 * Both run on free Hugging Face Spaces. When a Space is busy, /api/icon asks a free text model for the SVG and
 * animates it with DI's own Lottie builder.
 *
 * Whatever a model writes is cleaned before anyone sees it: no scripts, no event handlers, no outside links.
 */
import { callSpace, fetchSpaceFile, SpaceBusy, type Param, type Space } from './images/gradio';

export const OMNISVG: Space = { id: 'OmniSVG/OmniSVG-3B', api: 'gradio_text_to_svg' };
export const OMNILOTTIE: Space = { id: 'OmniLottie/OmniLottie', api: 'process_text_to_lottie' };

const MAX_SVG = 200_000;
const MAX_LOTTIE = 1_500_000;

/** An SVG safe to show and ship: only drawing elements, no script, handlers, foreign content or outside URLs. */
export function safeSvg(raw: string): string | null {
  const m = raw.match(/<svg\b[\s\S]*<\/svg>/i);
  if (!m || m[0].length > MAX_SVG) return null;
  let svg = m[0]
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|foreignObject|iframe|object|embed|style|audio|video|animate\w*|set)\b[^>]*\/>/gi, '')
    .replace(/<(script|foreignObject|iframe|object|embed|style|audio|video|animate\w*|set)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<\/?(script|foreignObject|iframe|object|embed|style|audio|video|animate\w*|set)\b[^>]*>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+(xlink:)?href\s*=\s*("(?!#)[^"]*"|'(?!#)[^']*')/gi, '')
    .replace(/url\(\s*['"]?(?!#)[^)]*\)/gi, 'none')
    .replace(/javascript:/gi, '');
  if (!/<(path|rect|circle|ellipse|polygon|polyline|line|g)\b/i.test(svg)) return null;
  if (!/\sxmlns=/.test(svg.match(/<svg\b[^>]*>/i)![0])) svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  return svg;
}

/** A Lottie the players can open: frame rate, size, frames and layers, and nothing executable. */
export function safeLottie(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;
  const l = raw as Record<string, unknown>;
  const ok = typeof l.fr === 'number' && typeof l.w === 'number' && typeof l.h === 'number' && typeof l.op === 'number' && Array.isArray(l.layers) && l.layers.length > 0;
  if (!ok) return null;
  const text = JSON.stringify(l);
  if (text.length > MAX_LOTTIE) return null;
  // Expressions (layer "x" fields) run JavaScript in lottie-web: drop them.
  return JSON.parse(text, (k, v) => (k === 'x' && typeof v === 'string' ? undefined : v));
}

const fillFor = (prompt: string, extra: (name: string, def: unknown) => unknown) => (params: Param[]) =>
  params.map((p) => {
    const name = `${p.parameter_name ?? ''} ${p.label ?? ''}`.toLowerCase();
    if (/text|prompt|description/.test(name) && (p.type?.type === 'string' || typeof p.parameter_default === 'string' || p.parameter_default == null) && !/size|model/.test(name)) return prompt;
    return extra(name, p.parameter_default);
  });

/** OmniSVG: one SVG for the prompt, or null. */
export async function omniSvg(prompt: string, opts: { token?: string; signal?: AbortSignal; trace?: (step: string) => void } = {}): Promise<string | null> {
  const out = await callSpace(OMNISVG, fillFor(prompt, (name, def) => (/candidate/.test(name) ? 1 : def ?? null)), opts);
  if (!out) return null;
  for (const v of out) if (typeof v === 'string' && /<svg\b/i.test(v)) return safeSvg(v);
  opts.trace?.(`OmniSVG: no SVG in ${JSON.stringify(out).slice(0, 160)}`);
  return null;
}

/** OmniLottie: one animation for the prompt, or null. */
export async function omniLottie(prompt: string, opts: { token?: string; signal?: AbortSignal; trace?: (step: string) => void } = {}): Promise<Record<string, unknown> | null> {
  const out = await callSpace(OMNILOTTIE, fillFor(prompt, (_n, def) => def ?? null), opts);
  if (!out) return null;
  for (const v of out) {
    const url = v && typeof v === 'object' ? (v as { url?: string }).url : undefined;
    if (typeof url === 'string') {
      const r = await fetchSpaceFile(OMNILOTTIE, url, opts, /json|octet-stream|text/);
      if (!r) continue;
      try {
        return safeLottie(await r.json());
      } catch {
        continue;
      }
    }
    if (typeof v === 'string' && v.includes('"layers"')) {
      const j = v.match(/\{[\s\S]*"layers"[\s\S]*\}/);
      if (j) {
        try {
          return safeLottie(JSON.parse(j[0]));
        } catch {
          /* not JSON */
        }
      }
    }
  }
  opts.trace?.(`OmniLottie: no animation in ${JSON.stringify(out).slice(0, 160)}`);
  return null;
}

export { SpaceBusy };
