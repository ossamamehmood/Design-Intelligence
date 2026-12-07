/**
 * Product scenes: a product photo placed into a new setting and relit to match it, by IC-Light (a free Space on
 * Hugging Face, creativeml-openrail-m). Works on the server with the site's HF_TOKEN and anonymously. Other relight
 * Spaces can be listed in DI_SCENE_SPACES (comma separated, owner/name:endpoint).
 */
import { callSpace, fetchSpaceFile, lastFileUrl, type Param, type Space } from './gradio';

/** IC-Light's inputs, in order (its app.py `ips`), for when its Gradio 4.29 /info can't be read. */
const IC_LIGHT_PARAMS = [
  ['input_fg', 'Image', null],
  ['prompt', 'Prompt', ''],
  ['image_width', 'Image Width', 512],
  ['image_height', 'Image Height', 640],
  ['num_samples', 'Images', 1],
  ['seed', 'Seed', 12345],
  ['steps', 'Steps', 25],
  ['a_prompt', 'Added Prompt', 'best quality'],
  ['n_prompt', 'Negative Prompt', 'lowres, bad anatomy, bad hands, cropped, worst quality'],
  ['cfg', 'CFG Scale', 2],
  ['highres_scale', 'Highres Scale', 1.5],
  ['highres_denoise', 'Highres Denoise', 0.5],
  ['lowres_denoise', 'Lowres Denoise (for initial latent)', 0.9],
  ['bg_source', 'Lighting Preference (Initial Latent)', 'None'],
].map(([parameter_name, label, parameter_default]) => ({ parameter_name: String(parameter_name), label: String(label), parameter_default }));

export const SCENE_SPACES: Space[] = [{ id: 'lllyasviel/IC-Light', api: 'process_relight', params: IC_LIGHT_PARAMS }];

export function sceneSpaces(env: Record<string, string | undefined> = process.env): Space[] {
  const extra = (env.DI_SCENE_SPACES ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[\w.-]+\/[\w.-]+(:[\w/-]+)?$/.test(s))
    .map((s) => {
      const [id, api] = s.split(':');
      return api ? { id, api } : { id };
    });
  return extra.length ? extra : SCENE_SPACES;
}

export type SceneAsk = { image: string; prompt: string; width: number; height: number; seed: number };

/** A size the model accepts: a multiple of 64 between 256 and 1024, keeping the shape. */
export function sceneSize(w: number, h: number): { width: number; height: number } {
  const k = Math.min(1, 1024 / Math.max(w, h));
  const snap = (v: number) => Math.max(256, Math.min(1024, Math.round((v * k) / 64) * 64));
  return { width: snap(w), height: snap(h) };
}

/** Fills a relight Space's inputs by name: the product, the scene prompt, the size, one sample, and the light left to the prompt. */
export function sceneInputs(params: Param[], ask: SceneAsk): unknown[] {
  return params.map((p) => {
    const name = `${p.parameter_name ?? ''} ${p.label ?? ''}`.toLowerCase();
    if (/input_fg|foreground|image/.test(name) && !/width|height|bg_source|num/.test(name)) return { url: ask.image, meta: { _type: 'gradio.FileData' } };
    if (/^\s*prompt\b/.test(name) || name.trim() === 'prompt') return ask.prompt;
    if (/a_prompt|added/.test(name)) return 'best quality, product photography, sharp focus';
    if (/n_prompt|negative/.test(name)) return 'lowres, bad anatomy, worst quality, low quality, text, watermark';
    if (/width/.test(name)) return ask.width;
    if (/height/.test(name)) return ask.height;
    if (/num_samples|samples/.test(name)) return 1;
    if (/seed/.test(name)) return ask.seed;
    if (/steps/.test(name)) return 25;
    if (/bg_source|light/.test(name)) return 'None';
    return p.parameter_default ?? null;
  });
}

/** Relights the product into the scene. Returns the image response, null on a miss; throws SpaceBusy when out of GPU time. */
export async function relight(space: Space, ask: SceneAsk, opts: { token?: string; signal?: AbortSignal; trace?: (s: string) => void } = {}): Promise<Response | null> {
  const out = await callSpace(space, (params) => sceneInputs(params, ask), opts);
  if (!out) return null;
  // IC-Light answers [the cut-out foreground, the result gallery]: the relit picture is the last file.
  const url = lastFileUrl(out);
  if (!url) {
    opts.trace?.(`${space.id}: no picture in the answer`);
    return null;
  }
  const file = await fetchSpaceFile(space, url, opts, /^image\//);
  if (!file) opts.trace?.(`${space.id}: could not fetch the picture`);
  return file;
}

/** A scene prompt from what the designer typed, with a sensible default. */
export function scenePrompt(text: string): string {
  const t = text.replace(/\s+/g, ' ').trim().slice(0, 240);
  return t || 'on a warm stone surface, soft window light, shallow depth of field';
}
