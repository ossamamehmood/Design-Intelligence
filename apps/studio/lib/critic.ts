/**
 * DI's visual critic: a free vision model looks at a rendered design and scores its craft the way a design
 * director would (typography, layout, colour, polish, originality), and names the weakest point.
 *
 * The checks in lib/quality.ts and the in-browser audit catch defects; only eyes catch "competent but generic".
 * The critic runs on free vision models (lib/vision: keyless ones always, keyed ones when the site has the key). DI uses it to measure free
 * models (scripts/test-free-models.ts), to show people an honest critique with a one-click fix, and as a learning
 * signal for which models and strategies produce work people would keep.
 */
import { askVision } from './vision';
import { TELL_NAMES } from './tells';

export interface Critique {
  typography: number;
  layout: number;
  colour: number;
  polish: number;
  originality: number;
  overall: number; // 1-10: 5 is a generic template, 8 portfolio-worthy, 10 award level
  worst: string; // the single weakest point, as a short phrase
  fix: string; // one concrete change that would raise the score most
  tells?: string[]; // named tells of AI-made design the critic saw (lib/tells.ts), never just "generic"
  model: string;
}

const RUBRIC = `You are a senior design director judging a screenshot of a design for craft, honestly and strictly.
Score each from 1 to 10: typography (hierarchy, pairing, scale leaps), layout (grid, rhythm, spacing, alignment), colour (restraint, contrast, accent use), polish (detail, finish, nothing broken or default-looking), originality (avoids the generic AI-template look).
Then overall from 1 to 10, where 5 is a generic template, 8 is portfolio-worthy and 10 is award level.
The fix is a design change (scale, layout, type, colour, imagery, spacing, composition). Never ask to add facts: no address, date, time, price, ticket, phone, URL, statistic, review or offer, because the design may state only what its brief gives. Empty space is fixed with composition or imagery, not invented details.
Name what makes it look AI-made instead of saying "generic" or "template": list up to three tells you can actually see, chosen from: ${TELL_NAMES}, weak hierarchy, an empty band of the canvas, text too small to read. The worst point names one specific, visible problem.
Reply ONLY with JSON: {"typography":n,"layout":n,"colour":n,"polish":n,"originality":n,"overall":n,"tells":["up to three visible tells"],"worst":"the weakest point in under 8 words","fix":"the one concrete change that would raise the score most, in under 25 words"}`;

const n = (v: unknown) => Math.max(1, Math.min(10, Math.round(Number(v) || 0)));

export function parseCritique(text: string, model: string): Critique | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    if (!Number(j.overall)) return null;
    return {
      typography: n(j.typography),
      layout: n(j.layout),
      colour: n(j.colour ?? j.color),
      polish: n(j.polish),
      originality: n(j.originality),
      overall: n(j.overall),
      worst: String(j.worst ?? '').slice(0, 80),
      fix: String(j.fix ?? '').slice(0, 200),
      tells: Array.isArray(j.tells) ? j.tells.map((t: unknown) => String(t).slice(0, 60)).filter(Boolean).slice(0, 3) : [],
      model,
    };
  } catch {
    return null;
  }
}

/** Critiques one screenshot (a data: URL, PNG or JPEG) with the best free vision model available (lib/vision). */
/** The critic's prompt: the rubric, the brief, and a note about photos still loading (an empty frame there is a
 *  photo on its way, not a design flaw). */
export function criticPrompt(brief?: string, pendingImages = 0): string {
  const n = Math.max(0, Math.min(20, Math.floor(pendingImages) || 0));
  const loading = n ? `\n\n${n} photo area${n > 1 ? 's are' : ' is'} still loading and shows as a plain block or caption. Judge the design as if a fitting photo fills ${n > 1 ? 'them' : 'it'}; do not ask to replace or add an image there.` : '';
  return (brief ? `${RUBRIC}\n\nThe brief it was made for: ${brief.slice(0, 400)}` : RUBRIC) + loading;
}

export async function critique(image: string, opts: { signal?: AbortSignal; brief?: string; pendingImages?: number } = {}): Promise<Critique | null> {
  const prompt = criticPrompt(opts.brief, opts.pendingImages);
  return askVision(prompt, image, { maxTokens: 400, temperature: 0, signal: opts.signal, accept: parseCritique });
}

const DESCRIBE = `You are a senior designer. Describe the design in this image as a DESIGN.md another designer could rebuild its look from, for a different brand. Cover: palette (each colour as hex with its role), typography (font families or the closest Google Fonts, display and body sizes, weights, letter spacing, case), layout and grid, spacing density, corner radius, borders and shadows, signature components and how they look, imagery and illustration style, and the mood in three words. Plain text, under 350 words. Do not transcribe its text.`;

/** A free vision model reads a reference image (a screenshot, a moodboard) into a DESIGN.md-style description. */
export async function describeDesign(image: string, signal?: AbortSignal): Promise<{ text: string; model: string } | null> {
  return askVision(DESCRIBE, image, {
    maxTokens: 900,
    temperature: 0.2,
    signal,
    accept: (raw, model) => {
      const text = raw.trim();
      return text.length > 120 ? { text: text.slice(0, 5000), model } : null;
    },
  });
}
