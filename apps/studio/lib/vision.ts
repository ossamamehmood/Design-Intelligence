/**
 * Every free model DI can show a picture to: the visual critic, reading a reference image, any future "look at
 * this" job. One list, best first; a model is used only when its provider is keyless or the site has its key.
 *
 * To add a free vision model: add one line to VISION. Keyless catalogues (Kilo, BlockRun, OVH) are also scanned
 * live, so a new free model that accepts images joins on its own, after the listed ones.
 */
import { houseKeys } from './freePool';
import { listModelsMeta } from './llm';
import { providerById, type Provider } from './providers';

export interface VisionModel {
  provider: string;
  model: string;
  /** Extra request fields (e.g. switching hidden reasoning off). */
  extra?: Record<string, unknown>;
  /** OpenAI-compatible chat URL when it isn't `${baseUrl}/chat/completions`. */
  chatUrl?: string;
}

const NO_THINK = { reasoning: { enabled: false } };

/** Best first. Generous free tiers before thin ones, so small monthly credits are kept for when they're needed. */
export const VISION: VisionModel[] = [
  { provider: 'gemini', model: 'gemini-2.5-flash', chatUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions' },
  { provider: 'kilo', model: 'nvidia/nemotron-3.5-super-vl:free', extra: NO_THINK },
  { provider: 'github', model: 'openai/gpt-4.1' },
  { provider: 'groq', model: 'meta-llama/llama-4-maverick-17b-128e-instruct' },
  { provider: 'ovh', model: 'Qwen2.5-VL-72B-Instruct' },
  { provider: 'openrouter', model: 'qwen/qwen2.5-vl-72b-instruct:free' },
  { provider: 'huggingface', model: 'Qwen/Qwen3-VL-235B-A22B-Instruct' },
  { provider: 'ovh', model: 'qwen3-vl-30b-a3b' },
];

export interface VisionCandidate extends VisionModel {
  key: string;
  url: string;
}

const found = { at: 0, models: [] as VisionModel[] };

/** Free models in keyless catalogues that say they accept images (cached 6 hours). */
async function discovered(): Promise<VisionModel[]> {
  if (Date.now() - found.at < 6 * 3600_000) return found.models;
  found.at = Date.now();
  const lists = await Promise.all(
    ['kilo', 'blockrun'].map(async (id) => {
      const p = providerById(id);
      if (!p?.keyless || !p.freeOnly) return [];
      try {
        const all = await listModelsMeta(p, '', undefined, AbortSignal.timeout(4000));
        return all
          .filter((m) => p.freeOnly!(m.id, m.meta) && ((m.meta.architecture as { input_modalities?: string[] } | undefined)?.input_modalities ?? []).includes('image'))
          .filter((m) => !/(lyria|omni-30b|nano|mini|router|auto)/i.test(m.id)) // music, tiny and routing models judge poorly
          .map((m) => ({ provider: id, model: m.id, extra: p.noThink }));
      } catch {
        return [];
      }
    })
  );
  found.models = lists.flat();
  return found.models;
}

const resting = new Map<string, number>();
const slot = (c: VisionModel) => `${c.provider}:${c.model}`;

/** The vision models this deployment can use right now, best first (keys stay on the server). */
export async function visionCandidates(): Promise<VisionCandidate[]> {
  const keys = new Map<string, string>();
  for (const h of houseKeys()) if (!keys.has(h.provider.id)) keys.set(h.provider.id, h.key);
  const all = [...VISION, ...(await discovered())];
  const out: VisionCandidate[] = [];
  for (const v of all) {
    const p: Provider | undefined = providerById(v.provider);
    if (!p || !keys.has(p.id) || out.some((o) => slot(o) === slot(v))) continue;
    out.push({ ...v, key: keys.get(p.id)!, url: v.chatUrl ?? p.chatUrl ?? `${p.baseUrl}/chat/completions` });
  }
  const now = Date.now();
  return out.sort((a, b) => Number((resting.get(slot(a)) ?? 0) > now) - Number((resting.get(slot(b)) ?? 0) > now));
}

/**
 * Shows one picture and a prompt to each vision model in turn until `accept` takes an answer. A model that is
 * rate limited rests for ten minutes. Returns the accepted value and which model gave it, or null.
 */
export async function askVision<T>(prompt: string, image: string, opts: { maxTokens: number; temperature: number; signal?: AbortSignal; accept: (text: string, model: string) => T | null }): Promise<T | null> {
  if (!/^data:image\/(png|jpe?g|webp);base64,/.test(image)) return null;
  for (const c of await visionCandidates()) {
    if (opts.signal?.aborted) return null;
    try {
      const res = await fetch(c.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(c.key ? { authorization: `Bearer ${c.key}` } : {}) },
        signal: opts.signal ?? AbortSignal.timeout(45_000),
        body: JSON.stringify({ model: c.model, max_tokens: opts.maxTokens, temperature: opts.temperature, ...c.extra, messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: image } }] }] }),
      });
      if (res.status === 429 || res.status === 402) resting.set(slot(c), Date.now() + 10 * 60_000);
      if (!res.ok) continue;
      const body = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const out = opts.accept(body.choices?.[0]?.message?.content ?? '', slot(c));
      if (out) return out;
    } catch {
      /* next model */
    }
  }
  return null;
}

/** For tests. */
export function resetVision(models: VisionModel[] = []) {
  resting.clear();
  found.at = models.length ? Date.now() : 0;
  found.models = models;
}
