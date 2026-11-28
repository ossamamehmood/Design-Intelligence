/**
 * Creative Concept Generator.
 *
 * Scores every archetype against the brief (tone, industry, explicit constraints), blends in
 * learned preferences from validated feedback, and returns three deliberately distinct
 * directions — the way a studio presents options instead of a single guess.
 */
import { moodSeed, type ColorSystemInput } from '../color/palette.js';
import { hexToOklch } from '../color/oklch.js';
import { getFontPairing, selectFontPairing } from '../typography/type-system.js';
import { ARCHETYPES, type Archetype } from './archetypes.js';
import type { DesignSpec } from './brief.js';

export interface PreferenceWeights {
  archetypes: Record<string, number>; // -1..+1 learned affinity
  fontPairings: Record<string, number>;
  hues: Array<{ hue: number; weight: number }>;
}

export interface CreativeConcept {
  id: 'A' | 'B' | 'C';
  archetypeId: string;
  title: string;
  tagline: string;
  rationale: string[];
  score: number;
  scoreBreakdown: Record<string, number>;
  mode: 'light' | 'dark';
  colorInput: ColorSystemInput;
  fontPairingId: string;
  archetype: Archetype;
}

function scoreArchetype(a: Archetype, spec: DesignSpec, prefs?: PreferenceWeights): { score: number; breakdown: Record<string, number> } {
  const breakdown: Record<string, number> = {};
  breakdown.tone = spec.tone.reduce((acc, t) => acc + (a.tags.includes(t) ? 2 : 0), 0);
  breakdown.industry = a.industries.includes(spec.industry) ? 3 : 0;
  breakdown.mode = spec.mode ? (spec.mode === a.mode ? 1.5 : -2.5) : 0;
  breakdown.accessibility = spec.contrastLevel === 'AAA' ? (a.id === 'civic-accessible' ? 3 : a.tags.includes('accessible') ? 1 : -0.5) : 0;
  breakdown.deliverable = 0;
  if (spec.deliverables.includes('dashboard') && a.id === 'data-dense-pro') breakdown.deliverable += 2.5;
  if (spec.deliverables.includes('portfolio') && (a.id === 'gallery-avant' || a.id === 'editorial-warmth')) breakdown.deliverable += 1.5;
  if (spec.deliverables.includes('poster') && a.typeContext === 'display') breakdown.deliverable += 1;
  breakdown.learned = prefs?.archetypes[a.id] ? prefs.archetypes[a.id] * 2 : 0;
  const score = Object.values(breakdown).reduce((x, y) => x + y, 0);
  return { score: Math.round(score * 100) / 100, breakdown };
}

function taglineFor(a: Archetype, spec: DesignSpec): string {
  const who = spec.audience !== 'general audience' ? ` for ${spec.audience}` : '';
  return `${a.summary.replace(/\.$/, '')} — positioning ${spec.brandName} as ${a.tags.slice(0, 2).join(' and ')}${who}.`;
}

export function generateConcepts(spec: DesignSpec, prefs?: PreferenceWeights, count = 3): CreativeConcept[] {
  const scored = ARCHETYPES.map((a) => ({ a, ...scoreArchetype(a, spec, prefs) })).sort((x, y) => y.score - x.score);

  // Pick top archetype, then the best-scoring options that differ in mode, type or layout signature.
  const chosen: typeof scored = [];
  for (const cand of scored) {
    if (chosen.length >= count) break;
    const tooSimilar = chosen.some(
      (c) => c.a.fontPairings[0] === cand.a.fontPairings[0] || (c.a.mode === cand.a.mode && c.a.hero === cand.a.hero && c.a.radius === cand.a.radius)
    );
    if (chosen.length === 0 || !tooSimilar) chosen.push(cand);
  }
  for (const cand of scored) if (chosen.length < count && !chosen.includes(cand)) chosen.push(cand);

  const mood = moodSeed(`${spec.raw} ${spec.industry}`);
  const learnedHue = prefs?.hues.sort((x, y) => y.weight - x.weight)[0];
  const ids: Array<'A' | 'B' | 'C'> = ['A', 'B', 'C'];

  return chosen.slice(0, count).map(({ a, score, breakdown }, i) => {
    const explicit = spec.colorHints.hexes[0];
    // Concept A uses the brief's mood hue (or a learned favourite); B and C explore
    // industry-appropriate alternates unless the client fixed a color.
    const conceptHue = explicit
      ? hexToOklch(explicit).h
      : i === 0
        ? learnedHue && learnedHue.weight > 0.5
          ? learnedHue.hue
          : mood.hue
        : mood.alternates[i - 1] ?? (mood.hue + 30 * i) % 360;
    const colorInput: ColorSystemInput = explicit
      ? { seedHex: explicit, secondaryHex: spec.colorHints.hexes[1], harmony: a.harmony, neutral: a.neutral, contrastLevel: spec.contrastLevel, lightCanvasL: a.lightCanvasL, darkCanvasL: a.darkCanvasL }
      : {
          hue: (conceptHue + 360) % 360,
          chroma: Math.min(0.24, Math.max(0.03, mood.chroma * a.chromaBias)),
          harmony: a.harmony,
          neutral: a.neutral,
          contrastLevel: spec.contrastLevel,
          lightCanvasL: a.lightCanvasL,
          darkCanvasL: a.darkCanvasL,
        };

    const fontPref = a.fontPairings.map((id) => getFontPairing(id)).filter(Boolean);
    const learnedFont = prefs ? Object.entries(prefs.fontPairings).sort((x, y) => y[1] - x[1])[0] : undefined;
    let fontPairingId = fontPref[0]?.id ?? selectFontPairing(spec.tone, spec.industry).pairing.id;
    if (learnedFont && learnedFont[1] > 0.5 && a.fontPairings.includes(learnedFont[0])) fontPairingId = learnedFont[0];
    if (spec.contrastLevel === 'AAA' && a.id !== 'civic-accessible' && !['swiss-inter', 'plex-enterprise', 'atkinson-accessible'].includes(fontPairingId)) {
      fontPairingId = a.fontPairings.find((id) => ['swiss-inter', 'plex-enterprise', 'atkinson-accessible', 'hanken-calm', 'manrope-modern'].includes(id)) ?? fontPairingId;
    }

    const rationale = [
      breakdown.tone > 0 ? `Matches the brief's tone (${spec.tone.filter((t) => a.tags.includes(t)).join(', ')}).` : `Introduces a ${a.tags[0]} counterpoint to the expected direction.`,
      breakdown.industry > 0 ? `Proven fit for ${spec.industry} audiences.` : `Differentiates ${spec.brandName} from typical ${spec.industry} visuals.`,
      `Layout signature: ${a.layoutSignature}.`,
      `Imagery: ${a.imagery}.`,
      explicit ? `Built around the client color ${explicit}.` : `Color seeded from brief mood (${mood.matched.join(', ')}).`,
    ];

    return {
      id: ids[i],
      archetypeId: a.id,
      title: a.name,
      tagline: taglineFor(a, spec),
      rationale,
      score,
      scoreBreakdown: breakdown,
      mode: spec.mode ?? a.mode,
      colorInput,
      fontPairingId,
      archetype: a,
    };
  });
}
