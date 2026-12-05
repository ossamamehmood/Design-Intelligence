/**
 * DI's visual critic: a free vision model looks at a rendered design and scores its craft the way a design
 * director would (typography, layout, colour, polish, originality), and names the weakest point.
 *
 * The checks in lib/quality.ts and the in-browser audit catch defects; only eyes catch "competent but generic".
 * The critic runs on keyless vision models, so it costs nothing and needs no setup. DI uses it to measure free
 * models (scripts/test-free-models.ts), to show people an honest critique with a one-click fix, and as a learning
 * signal for which models and strategies produce work people would keep.
 */
import { providerById, type Candidate } from './providers';

export interface Critique {
  typography: number;
  layout: number;
  colour: number;
  polish: number;
  originality: number;
  overall: number; // 1-10: 5 is a generic template, 8 portfolio-worthy, 10 award level
  worst: string; // the single weakest point, as a short phrase
  fix: string; // one concrete change that would raise the score most
  model: string;
}

const RUBRIC = `You are a senior design director judging a screenshot of a design for craft, honestly and strictly.
Score each from 1 to 10: typography (hierarchy, pairing, scale leaps), layout (grid, rhythm, spacing, alignment), colour (restraint, contrast, accent use), polish (detail, finish, nothing broken or default-looking), originality (avoids the generic AI-template look).
Then overall from 1 to 10, where 5 is a generic template, 8 is portfolio-worthy and 10 is award level.
Reply ONLY with JSON: {"typography":n,"layout":n,"colour":n,"polish":n,"originality":n,"overall":n,"worst":"the weakest point in under 8 words","fix":"the one concrete change that would raise the score most, in under 25 words"}`;

/** Vision models that judge for free, best first. */
const JUDGES: Array<{ provider: string; model: string; extra?: Record<string, unknown> }> = [
  { provider: 'kilo', model: 'nvidia/nemotron-3.5-super-vl:free', extra: { reasoning: { enabled: false } } },
  { provider: 'ovh', model: 'Qwen2.5-VL-72B-Instruct' },
  { provider: 'ovh', model: 'qwen3-vl-30b-a3b' },
];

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
      model,
    };
  } catch {
    return null;
  }
}

/** Critiques one screenshot (a data: URL, PNG or JPEG). Tries each free judge in turn; null if none answered. */
export async function critique(image: string, opts: { signal?: AbortSignal; brief?: string } = {}): Promise<Critique | null> {
  if (!/^data:image\/(png|jpe?g|webp);base64,/.test(image)) return null;
  const prompt = opts.brief ? `${RUBRIC}\n\nThe brief it was made for: ${opts.brief.slice(0, 400)}` : RUBRIC;
  for (const j of JUDGES) {
    const p = providerById(j.provider);
    if (!p) continue;
    const c: Candidate = { keyId: `judge:${j.provider}`, provider: p, key: '', baseUrl: p.baseUrl, model: j.model, score: 0 };
    try {
      const res = await fetch(`${c.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: opts.signal ?? AbortSignal.timeout(45_000),
        body: JSON.stringify({ model: j.model, max_tokens: 400, temperature: 0, ...j.extra, messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: image } }] }] }),
      });
      if (!res.ok) continue;
      const body = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const out = parseCritique(body.choices?.[0]?.message?.content ?? '', `${j.provider}:${j.model}`);
      if (out) return out;
    } catch {
      /* next judge */
    }
  }
  return null;
}

const DESCRIBE = `You are a senior designer. Describe the design in this image as a DESIGN.md another designer could rebuild its look from, for a different brand. Cover: palette (each colour as hex with its role), typography (font families or the closest Google Fonts, display and body sizes, weights, letter spacing, case), layout and grid, spacing density, corner radius, borders and shadows, signature components and how they look, imagery and illustration style, and the mood in three words. Plain text, under 350 words. Do not transcribe its text.`;

/** A free vision model reads a reference image (a screenshot, a moodboard) into a DESIGN.md-style description. */
export async function describeDesign(image: string, signal?: AbortSignal): Promise<{ text: string; model: string } | null> {
  if (!/^data:image\/(png|jpe?g|webp);base64,/.test(image)) return null;
  for (const j of JUDGES) {
    const p = providerById(j.provider);
    if (!p) continue;
    try {
      const res = await fetch(`${p.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: signal ?? AbortSignal.timeout(45_000),
        body: JSON.stringify({ model: j.model, max_tokens: 900, temperature: 0.2, ...j.extra, messages: [{ role: 'user', content: [{ type: 'text', text: DESCRIBE }, { type: 'image_url', image_url: { url: image } }] }] }),
      });
      if (!res.ok) continue;
      const body = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const text = (body.choices?.[0]?.message?.content ?? '').trim();
      if (text.length > 120) return { text: text.slice(0, 5000), model: `${j.provider}:${j.model}` };
    } catch {
      /* next model */
    }
  }
  return null;
}
