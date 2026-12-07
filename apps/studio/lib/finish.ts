/**
 * DI's finishing pass: the small typographic and surface details that separate a designed page from a generated one,
 * applied the same way every time instead of left to each model. It only adds what a page did not set itself
 * (everything sits in a low-specificity layer), so a model's own choices win.
 *
 * - Headlines balance their lines and paragraphs avoid one-word last lines.
 * - Text renders crisply, with kerning and optical sizes on.
 * - Selection and keyboard focus use the brand's accent.
 * - Long headings wrap inside their column instead of pushing the page sideways.
 * - Under reduced motion, every animation and transition settles at once on its end state.
 * - `transition: all` becomes a list of the properties worth animating, so layout changes never animate.
 * - Warm, editorial and retro directions get a fine film grain over the canvas, which is what makes flat colour read
 *   as print rather than as a template.
 */
import type { StudioConcept } from './engine/engine.mjs';

const BASE = `:where(h1,h2,h3,h4,blockquote){text-wrap:balance}:where(p,li,figcaption,dd){text-wrap:pretty}
:where(html){-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility;font-kerning:normal;font-optical-sizing:auto}
::selection{background:var(--color-accent);color:var(--color-on-accent,#fff)}
:where(a,button,input,select,textarea,summary,[tabindex]):focus-visible{outline:2px solid var(--color-accent);outline-offset:3px}
:where(h1,h2,h3){overflow-wrap:break-word;min-width:0}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}`;

/** What `transition: all` should have meant: paint and compositor properties, never layout. */
const CHEAP = ['color', 'background-color', 'border-color', 'outline-color', 'text-decoration-color', 'fill', 'stroke', 'opacity', 'transform', 'translate', 'scale', 'rotate', 'box-shadow', 'filter', 'backdrop-filter'];

/**
 * Rewrites `transition: all ...` in the page's own CSS into the same timing on each cheap property, and
 * `transition-property: all` into the list, so a hover that changes a width or padding no longer animates layout.
 * A transition that lists several properties (with commas) is left alone.
 */
export function tidyTransitions(html: string): string {
  return html.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (_m, open: string, css: string, close: string) =>
    open +
    css
      .replace(/(transition\s*:\s*)all\b([^;{}]*)/gi, (whole, lead: string, rest: string) => (rest.includes(',') ? whole : lead + CHEAP.map((p) => p + rest.replace(/\s+$/, '')).join(', ') + (/\s$/.test(rest) ? ' ' : '')))
      .replace(/(transition-property\s*:\s*)all\b/gi, (_w, lead: string) => lead + CHEAP.join(', ')) +
    close);
}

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
  html = tidyTransitions(html);
  const css = finishCss(concept);
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (h) => `${h}${css}`) : css + html;
}
