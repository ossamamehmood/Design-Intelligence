import { fluxSize, fromBase64, usable, type ImageSource } from '../types';

/** Together AI's free FLUX.1 Schnell endpoint. Together retires "-Free" models from time to time: a miss simply
 *  moves on to the next source, and TOGETHER_IMAGE_MODEL points it at a newer free one. */
export const together: ImageSource = {
  id: 'together',
  name: 'Together AI',
  kind: 'generate',
  env: ['TOGETHER_API_KEY'],
  free: 'Free key: FLUX.1 Schnell Free endpoint (rate limited)',
  keyUrl: 'https://api.together.ai/settings/api-keys',
  async run(ask, [key], signal) {
    const { width, height } = fluxSize(ask.width, ask.height, 1024);
    const r = await fetch('https://api.together.xyz/v1/images/generations', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.TOGETHER_IMAGE_MODEL ?? 'black-forest-labs/FLUX.1-schnell-Free', prompt: ask.prompt, width, height, steps: 4, n: 1, seed: ask.seed, response_format: 'b64_json' }),
      signal,
    });
    if (!usable(r, 'together')) return null;
    const j = (await r.json()) as { data?: Array<{ b64_json?: string }> };
    return fromBase64(j.data?.[0]?.b64_json, 'together');
  },
};
