/**
 * The video check: before a video export is handed over, a free model that watches video (NVIDIA Nemotron 3 Nano
 * Omni, keyless through Kilo) looks at a small copy and lists what a viewer would notice: text cut off at an edge,
 * text that overlaps, a blank or broken frame, a jump or flicker, text on screen too briefly to read.
 *
 * It only reports; the export still downloads. When the model is busy, the check says it could not watch.
 */
import { providerById } from './providers';

export interface VideoVerdict {
  ok: boolean;
  issues: Array<{ at?: string; problem: string }>;
  model: string;
}

/** Free models that accept video, best first. */
export const VIDEO_MODELS = [{ provider: 'kilo', model: 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free', extra: { reasoning: { enabled: false } } }];

export const PROMPT = (kind: string, seconds: number) =>
  `You are checking a ${seconds}-second ${kind} animation before it is published. Watch all of it. The design builds up from its empty background in the first second or two, then holds still: that build-up is intended, so an empty or partly built frame near the start is not a defect. Report only real defects a viewer would notice in the finished, settled design or that last longer than a moment: words cut off at the frame edge or by a box (name the words), text overlapping other text, a black or broken frame after the build-up, a flicker, text gone too fast to read, an element that never finishes arriving. Ignore taste and style. Answer with JSON only: {"ok": true or false, "issues": [{"at": "time like 1.5s", "problem": "short plain sentence naming the element"}]}. ok is true when there are no defects.`;

/** A "problem" that only repeats one of the prompt's own categories names nothing a person could fix. */
const GENERIC = ['words cut off at the frame edge or by a box', 'text cut off at the frame edge or by a box', 'text overlapping other text', 'a black or broken frame', 'a flicker', 'text gone too fast to read', 'an element that never finishes arriving'];
const echo = (p: string) => GENERIC.includes(p.trim().toLowerCase().replace(/[.\s]+$/, ''));
/** The build-up: a frame in the first second is meant to be partly empty. */
const early = (at: string | undefined) => !!at && parseFloat(at) < 1;

/** Reads the model's answer; null when it is not the JSON asked for. */
export function readVerdict(text: string, model: string): VideoVerdict | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const d = JSON.parse(m[0]) as { ok?: unknown; issues?: unknown };
    if (typeof d.ok !== 'boolean') return null;
    const issues = (Array.isArray(d.issues) ? d.issues : [])
      .map((i) => (typeof i === 'string' ? { problem: i } : i && typeof i === 'object' ? { at: typeof (i as { at?: unknown }).at === 'string' ? String((i as { at: string }).at).slice(0, 12) : undefined, problem: String((i as { problem?: unknown }).problem ?? '').slice(0, 200) } : null))
      .filter((i): i is { at: string | undefined; problem: string } => !!i && i.problem.length > 3 && !echo(i.problem) && !(early(i.at) && /blank|empty|black|nothing|not (yet )?(visible|shown)/i.test(i.problem)))
      .slice(0, 6);
    // A fail whose every issue was noise is a pass; a fail that named nothing stays a fail.
    const named = Array.isArray(d.issues) && d.issues.length > 0;
    return { ok: issues.length === 0 && (d.ok || named), issues, model };
  } catch {
    return null;
  }
}

/** Shows the video (an MP4 data URL) to each video model in turn. */
export async function checkVideo(video: string, kind: string, seconds: number, signal?: AbortSignal): Promise<VideoVerdict | null> {
  for (const v of VIDEO_MODELS) {
    const p = providerById(v.provider);
    if (!p) continue;
    const key = (p.env ?? []).map((e) => process.env[e]).find(Boolean);
    try {
      const res = await fetch(`${p.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) },
        signal: signal ?? AbortSignal.timeout(90_000),
        body: JSON.stringify({ model: v.model, max_tokens: 500, temperature: 0.1, ...v.extra, messages: [{ role: 'user', content: [{ type: 'text', text: PROMPT(kind, seconds) }, { type: 'video_url', video_url: { url: video } }] }] }),
      });
      if (!res.ok) continue;
      const body = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const out = readVerdict(body.choices?.[0]?.message?.content ?? '', `${v.provider}:${v.model}`);
      if (out) return out;
    } catch {
      /* next model */
    }
  }
  return null;
}
