/**
 * DI's finishing pass: the small typographic and surface details that separate a designed page from a generated one,
 * applied the same way every time instead of left to each model. It only adds what a page did not set itself
 * (everything sits in a low-specificity layer), so a model's own choices win.
 *
 * - Headlines balance their lines and paragraphs avoid one-word last lines.
 * - Text renders crisply, with kerning and optical sizes on.
 * - Selection and keyboard focus use the brand's accent.
 * - Warm, editorial and retro directions get a fine film grain over the canvas, which is what makes flat colour read
 *   as print rather than as a template.
 */
import type { StudioConcept } from './engine/engine.mjs';

const BASE = `:where(h1,h2,h3,h4,blockquote){text-wrap:balance}:where(p,li,figcaption,dd){text-wrap:pretty}
:where(html){-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility;font-kerning:normal;font-optical-sizing:auto}
::selection{background:var(--color-accent);color:var(--color-on-accent,#fff)}
:where(a,button,input,select,textarea,summary,[tabindex]):focus-visible{outline:2px solid var(--color-accent);outline-offset:3px}`;

// A 160px SVG noise tile: fractal noise, desaturated, kept faint.
export const noiseTile = (alpha: number) => `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${alpha} 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;;
export const NOISE_TILE = noiseTile(0.55);

/** Directions whose look comes from print and paper: grain makes their flat colour feel made. */
const GRAINY = /editorial|gallery|magazine|retro|nostalg|riso|zine|warm|organic|craft|brutal|vintage|deco|punk|y2k|earth|natural/i;

export function finishCss(concept: Pick<StudioConcept, 'archetypeId' | 'archetype' | 'mode'>): string {
  const grain = GRAINY.test(`${concept.archetypeId} ${concept.archetype}`)
    ? `\nhtml::after{content:"";position:fixed;inset:0;pointer-events:none;z-index:2147483000;background-image:${NOISE_TILE};opacity:${concept.mode === 'dark' ? 0.09 : 0.06};mix-blend-mode:${concept.mode === 'dark' ? 'screen' : 'multiply'}}`
    : '';
  return `<style data-di-finish>${BASE}${grain}</style>`;
}

/** Adds the finishing layer once, early in <head> so the page's own CSS comes after it and wins. */
export function withFinish(html: string, concept: Pick<StudioConcept, 'archetypeId' | 'archetype' | 'mode'>): string {
  if (html.includes('data-di-finish')) return html;
  const css = finishCss(concept);
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (h) => `${h}${css}`) : css + html;
}
