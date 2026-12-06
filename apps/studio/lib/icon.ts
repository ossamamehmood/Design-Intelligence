/**
 * Icons and small animations from a sentence, on free models only. Shared by /api/icon and the MCP make_icon tool.
 *   SVG: OmniSVG on a free Space, else a free text model draws it.
 *   Lottie: OmniLottie on a free Space, else the SVG above, animated by DI (strokes draw on, fills grow in).
 */
import { omniLottie, omniSvg, safeSvg, SpaceBusy } from './vector';
import { svgToLottie } from './client/lottie';
import { houseCandidates, type Task } from './freePool';
import { raceContent } from './compose/race';
import { rankForDesign } from './modelRank';

const SYSTEM = `You draw one icon as clean SVG. Rules: viewBox="0 0 24 24", no width or height, a 2 px stroke in currentColor with round caps and joins and fill="none" (line icon style), or flat fills when the request asks for a solid or filled icon. Use only path, circle, rect, line, polyline, polygon and g. No text, no gradients, no filters, no transforms, no style element. Keep it simple and readable at 24 px: 1 to 6 shapes. Answer with the SVG only.`;

const readSvg = (text: string) => {
  const svg = safeSvg(text);
  return { raw: svg ? { svg } : null, cov: svg ? 1 : 0 };
};

async function llmSvg(prompt: string, signal: AbortSignal): Promise<{ svg: string; model: string } | null> {
  const task: Task = { kind: 'logo', mode: 'refine', promptChars: SYSTEM.length + prompt.length, expectChars: 1200, budgetMs: 60_000, oneCall: true };
  const candidates = rankForDesign(await houseCandidates(() => 0, task, 0), 'logo', () => 0);
  if (!candidates.length) return null;
  const r = await raceContent(candidates, 'logo', SYSTEM, [{ role: 'user', content: `Icon: ${prompt}` }], { signal, deadlineMs: 60_000, parallel: 2, maxParallel: 3, widenMs: 12_000, maxTokens: 2000, good: 1, firstTokenMs: 25_000, read: readSvg });
  const svg = (r.raw as { svg?: string } | null)?.svg;
  return svg ? { svg, model: r.winner ? `${r.winner.provider.id}:${r.winner.model}` : 'free model' } : null;
}

export interface IconResult {
  svg?: string;
  lottie?: Record<string, unknown>;
  source: string;
  note?: string;
  /** Why the open icon models were skipped, when a fallback drew it. */
  trace?: string[];
}

/** One icon for the prompt, or null when every free model is busy. */
export async function makeIcon(prompt: string, format: 'svg' | 'lottie', color: string | null, signal: AbortSignal): Promise<IconResult | null> {
  const token = process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY || undefined;
  const tries = token ? [token, undefined] : [undefined];
  const trace: string[] = [];
  const t0 = (m: string) => trace.push(m.slice(0, 200));
  if (format === 'lottie') {
    for (const t of tries) {
      try {
        const lottie = await omniLottie(prompt, { token: t, trace: t0, signal: AbortSignal.any([signal, AbortSignal.timeout(70_000)]) });
        if (lottie) return { lottie, source: 'OmniLottie' };
      } catch (e) {
        t0(`${(e as Error).name}: ${(e as Error).message}`);
        if (!(e instanceof SpaceBusy)) break;
      }
    }
  }
  let svg: string | null = null;
  let source = '';
  for (const t of tries) {
    try {
      svg = await omniSvg(prompt, { token: t, trace: t0, signal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]) });
      if (svg) {
        source = 'OmniSVG';
        break;
      }
    } catch (e) {
      t0(`${(e as Error).name}: ${(e as Error).message}`);
      if (!(e instanceof SpaceBusy)) break;
    }
  }
  if (!svg) {
    const r = await llmSvg(prompt, signal);
    if (r) ({ svg, model: source } = r);
  }
  if (!svg) return null;
  if (color) svg = svg.replace(/<svg\b/i, `<svg color="${color}"`);
  const why = source === 'OmniSVG' ? undefined : trace;
  if (format === 'svg') return { svg, source, trace: why };
  const lottie = svgToLottie(svg, 512, 2);
  if (!lottie) return { svg, source, note: 'This icon is too detailed to animate; here is the SVG.', trace: why };
  return { lottie: lottie as unknown as Record<string, unknown>, svg, source: `${source}, animated by DI`, trace: why };
}
