/**
 * The slice of DI's deterministic design engine that DI Studio runs server-side (pure TypeScript, no Node APIs):
 * brief analysis, three distinct creative directions, and a contrast-solved design system per direction.
 * Bundled by scripts/build-brain.mjs into lib/engine/engine.mjs.
 */
import { analyzeBrief } from '../../../src/design/direction/brief.js';
import { generateConcepts, type PreferenceWeights } from '../../../src/design/direction/concepts.js';
import { buildDesignSystem, systemVariablesCss } from '../../../src/design/system.js';
import { hexToOklch } from '../../../src/design/color/oklch.js';
import { FONT_PAIRINGS } from '../../../src/design/typography/type-system.js';

export interface StudioConcept {
  id: string;
  title: string;
  tagline: string;
  rationale: string[];
  archetypeId: string;
  archetype: string;
  summary: string;
  layoutSignature: string;
  imagery: string;
  motion: string;
  hero: string;
  density: string;
  radius: string;
  mode: 'light' | 'dark';
  fontPairingId: string;
  fonts: { display: string; body: string; mono: string; url: string };
  palette: { canvas: string; surface: string; text: string; muted: string; accent: string; onAccent: string; secondary: string; border: string };
  accentHue: number;
  css: string;
}

export interface StudioPlan {
  brandName: string;
  industry: string;
  audience: string;
  tone: string[];
  deliverables: string[];
  mode?: 'light' | 'dark';
  contrast: 'AA' | 'AAA';
  direction: 'ltr' | 'rtl';
  colorHints: string[];
  fontHints: string[];
  concepts: StudioConcept[];
}

export function planDesign(brief: string, opts: { prefs?: PreferenceWeights; mode?: 'light' | 'dark'; brandColor?: string; fontPairingId?: string; fontPairingIds?: string[] } = {}): StudioPlan {
  const spec = analyzeBrief(brief, opts.mode ? { mode: opts.mode } : {});
  if (opts.brandColor && /^#[0-9a-f]{6}$/i.test(opts.brandColor) && !spec.colorHints.hexes.includes(opts.brandColor)) spec.colorHints.hexes.unshift(opts.brandColor);
  const font = opts.fontPairingId && FONT_PAIRINGS.some((f) => f.id === opts.fontPairingId) ? opts.fontPairingId : undefined;
  // A style's ranked pairings: concept 1 gets the first, concept 2 the second... (a font the person picked wins).
  const ranked = (opts.fontPairingIds ?? []).filter((id) => FONT_PAIRINGS.some((f) => f.id === id));
  const concepts = generateConcepts(spec, opts.prefs).map((c0, i): StudioConcept => {
    const pick = font ?? ranked[i] ?? ranked[0];
    const c = pick ? { ...c0, fontPairingId: pick } : c0;
    const sys = buildDesignSystem(spec.brandName, c);
    const t = sys.theme;
    return {
      id: c.id,
      title: c.title,
      tagline: c.tagline,
      rationale: c.rationale,
      archetypeId: c.archetypeId,
      archetype: c.archetype.name,
      summary: c.archetype.summary,
      layoutSignature: c.archetype.layoutSignature,
      imagery: c.archetype.imagery,
      motion: String(c.archetype.motion),
      hero: String(c.archetype.hero),
      density: String(c.archetype.density),
      radius: String(c.archetype.radius),
      mode: c.mode,
      fontPairingId: c.fontPairingId,
      fonts: { display: sys.type.pairing.display.family, body: sys.type.pairing.body.family, mono: sys.type.stacks.mono, url: sys.type.fontsUrl },
      palette: {
        canvas: t.canvas, surface: t.surface, text: t.textPrimary, muted: t.textSecondary,
        accent: t.accent, onAccent: t.onAccent, secondary: t.secondary, border: t.borderSubtle,
      },
      accentHue: Math.round(hexToOklch(t.accent).h),
      css: systemVariablesCss(sys),
    };
  });
  return {
    brandName: spec.brandName,
    industry: spec.industry,
    audience: spec.audience,
    tone: spec.tone,
    deliverables: spec.deliverables,
    mode: spec.mode,
    contrast: spec.contrastLevel,
    direction: spec.direction,
    colorHints: [...spec.colorHints.hexes, ...spec.colorHints.words],
    fontHints: spec.fontHints,
    concepts,
  };
}

/** The type pairings a person can pick in the Studio's theme panel. */
export const FONT_CHOICES = FONT_PAIRINGS.map((f) => ({ id: f.id, name: f.name, display: f.display.family, body: f.body.family, tags: f.personality.slice(0, 3) }));

// Live WebGL backgrounds (brand-palette shaders) and the scrim that proves text contrast over them.
export { scrimAlphaFor, shaderCanvasHtml, shaderRuntimeJs, SHADER_CSS, SHADER_PRESETS, type ShaderId } from '../../../src/design/three/shaders.js';
