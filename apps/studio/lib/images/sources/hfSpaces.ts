import { Busy, readImage, type ImageSource, type PhotoAsk } from '../types';
import { paint, SpaceBusy, SPACES, type Space } from '../gradio';

/** SPACES, plus any the owner lists in DI_IMAGE_SPACES ("owner/name, owner/name:api"), theirs first. */
export function spaces(env: Record<string, string | undefined> = process.env): Space[] {
  const extra = (env.DI_IMAGE_SPACES ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[\w.-]+\/[\w.-]+(:[\w/-]+)?$/.test(s))
    .map((s) => {
      const [id, api] = s.split(':');
      return { id, api };
    });
  return [...extra, ...SPACES.filter((s) => !extra.some((e) => e.id === s.id))];
}

/**
 * Tries each Space in turn. Out of free GPU time belongs to the caller, not the Space, so it rests the caller.
 * Gradio often hides the reason for a failure, so when every Space fails, DI assumes the allowance is spent.
 */
async function run(ask: PhotoAsk, token: string | undefined, id: string, signal?: AbortSignal) {
  const list = spaces();
  let failed = 0;
  for (const space of list) {
    try {
      const res = await paint(space, ask, { token, signal });
      const photo = res && (await readImage(res, id));
      if (photo) return { ...photo, source: `${id}:${space.id}` };
      failed++;
    } catch (e) {
      if (e instanceof SpaceBusy && e.quota) throw new Busy(e.message, token ? 60 * 60_000 : 30 * 60_000);
      if ((e as Error).name === 'AbortError') throw e;
      failed++; // a full queue or a broken Space: try the next one
    }
  }
  if (failed === list.length) throw new Busy(`${id}: every Space failed`, 10 * 60_000);
  return null;
}

/** Free Hugging Face Spaces (Z-Image Turbo, FLUX.1 Schnell, SD 3.5 Turbo...) on the site token's free GPU minutes. */
export const hfSpaces: ImageSource = {
  id: 'hf-spaces',
  name: 'Hugging Face Spaces (Z-Image, FLUX, SD 3.5)',
  kind: 'generate',
  env: ['HF_TOKEN|HUGGINGFACE_API_KEY'],
  free: 'Free account: a few minutes of free GPU a day across every Space (dozens of pictures)',
  keyUrl: 'https://huggingface.co/settings/tokens',
  run: (ask, [token], signal) => run(ask, token, 'hf-spaces', signal),
};

/** The same Spaces with no token, on the server's own anonymous allowance: a last free try before a watermark. */
export const hfSpacesOpen: ImageSource = {
  id: 'hf-spaces-open',
  name: 'Hugging Face Spaces (no key)',
  kind: 'generate',
  env: [],
  free: 'No key: the anonymous free GPU allowance',
  keyUrl: 'https://huggingface.co/spaces',
  run: (ask, _creds, signal) => run(ask, undefined, 'hf-spaces-open', signal),
};
