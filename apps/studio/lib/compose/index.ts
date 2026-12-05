/**
 * DI Composer: models write a small JSON brief, DI renders it with its own section library.
 *   compose(kind, plan, concept, brief, raw)  -> finished HTML (tokens injected)
 *   draft(kind, plan, concept, brief)         -> the same from the plan alone (instant first paint, last resort)
 */
import { planDesign, type PreferenceWeights, type StudioConcept, type StudioPlan } from '../engine/engine.mjs';
import { injectTokens } from '../prompt';
import { COMPOSABLE, normalizeGraphic, normalizeLanding, normalizeSlides, parseJsonLoose, type Content } from './content';
import { fallbackGraphic, fallbackLanding, fallbackSlides } from './fallback';
import { renderGraphic, renderSlides } from './graphic';
import { renderLanding } from './landing';

export { COMPOSABLE, contentSystemPrompt, contentUserPrompt, parseJsonLoose, type Content } from './content';

/** Rough size of the content JSON per job, for choosing models that can write it in time. */
export const CONTENT_CHARS: Record<string, number> = { landing: 9000, deck: 6500, carousel: 2600, social: 1100, story: 1100, poster: 1200 };

export const canCompose = (kind: string) => COMPOSABLE.has(kind);

/** The finished content: the model's JSON (parsed and repaired) over DI's defaults. */
export function contentFor(kind: string, plan: StudioPlan, brief: string, raw: Record<string, unknown> | null, base?: Content): Content {
  // On a refine, anything the model leaves out keeps the current design's content.
  if (kind === 'landing') return normalizeLanding(raw, (base as never) ?? fallbackLanding(plan, brief));
  if (kind === 'carousel' || kind === 'deck') return normalizeSlides(raw, (base as never) ?? fallbackSlides(plan, brief, kind), kind === 'deck' ? 8 : 5);
  return normalizeGraphic(raw, (base as never) ?? fallbackGraphic(plan, brief, kind));
}

export function render(kind: string, plan: StudioPlan, concept: StudioConcept, content: Content): string {
  const html =
    kind === 'landing'
      ? renderLanding(content as never, plan, concept)
      : kind === 'carousel' || kind === 'deck'
        ? renderSlides(kind, content as never, plan, concept)
        : renderGraphic(kind, content as never, plan, concept);
  return injectTokens(html, concept);
}

export function compose(kind: string, plan: StudioPlan, concept: StudioConcept, brief: string, reply: string | Record<string, unknown> | null, base?: Content): { html: string; content: Content; parsed: boolean } {
  const raw = typeof reply === 'string' ? parseJsonLoose(reply) : reply;
  const content = contentFor(kind, plan, brief, raw, base);
  return { html: render(kind, plan, concept, content), content, parsed: !!raw };
}

export const draft = (kind: string, plan: StudioPlan, concept: StudioConcept, brief: string) => compose(kind, plan, concept, brief, null).html;

/** How much of the model's JSON was usable (0-1): drives the quality gate and learning. */
export function coverage(kind: string, raw: Record<string, unknown> | null): number {
  if (!raw) return 0;
  const want = kind === 'landing' ? ['hero', 'features', 'showcase', 'steps', 'stats', 'testimonials', 'faq', 'cta', 'footer', 'nav'] : kind === 'carousel' || kind === 'deck' ? ['slides'] : ['headline', 'sub', 'cta', 'eyebrow'];
  return want.filter((k) => raw[k] != null).length / want.length;
}

/** A light/dark or accent change asked for in a refine. Stored in the content so later refines keep it. */
export interface Style {
  mode?: 'light' | 'dark';
  accent?: string;
}

export function readStyle(v: unknown): Style | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const st: Style = {};
  if (o.mode === 'light' || o.mode === 'dark') st.mode = o.mode;
  if (typeof o.accent === 'string' && /^#[0-9a-f]{6}$/i.test(o.accent)) st.accent = o.accent;
  return st.mode || st.accent ? st : null;
}

const FONT_LINES = /^\s*--(font-display|font-body|font-mono|heading-weight|heading-case):.*$/gm;

/**
 * Re-plan the tokens for a new mode or accent while keeping the direction the user picked: same archetype, same
 * fonts, same accent hue unless they asked for a new one.
 */
export function restyle(brief: string, concept: StudioConcept, index: number, style: Style, opts: { prefs?: PreferenceWeights; brandColor?: string } = {}): { plan: StudioPlan; concept: StudioConcept } {
  const plan = planDesign(brief, { prefs: opts.prefs, mode: style.mode ?? concept.mode, brandColor: style.accent ?? opts.brandColor ?? concept.palette.accent });
  let cc = plan.concepts.find((x) => x.archetypeId === concept.archetypeId) ?? plan.concepts[Math.min(index, plan.concepts.length - 1)];
  if (cc.fontPairingId !== concept.fontPairingId) {
    const keep = new Map([...concept.css.matchAll(FONT_LINES)].map((m) => [m[1], m[0]]));
    cc = { ...cc, fontPairingId: concept.fontPairingId, fonts: concept.fonts, css: cc.css.replace(FONT_LINES, (line, name: string) => keep.get(name) ?? line) };
  }
  plan.concepts = plan.concepts.map((x) => (x.id === cc.id ? cc : x));
  return { plan, concept: cc };
}
