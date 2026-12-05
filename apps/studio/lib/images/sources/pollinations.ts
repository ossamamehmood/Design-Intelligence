import { readImage, fluxSize, type ImageSource } from '../types';

/**
 * Pollinations with the owner's free key: no watermark, and cheap models that the free daily allowance covers
 * many times over (Z-Image Turbo, FLUX.2 Klein, FLUX.1 Schnell). POLLINATIONS_IMAGE_MODELS changes the order or
 * adds models from https://gen.pollinations.ai/image/models.
 */
export const pollinations: ImageSource = {
  id: 'pollinations',
  name: 'Pollinations (free key)',
  kind: 'generate',
  env: ['POLLINATIONS_API_KEY'],
  free: 'Free key: Z-Image Turbo and FLUX at a fraction of the daily free allowance per picture, no watermark',
  keyUrl: 'https://enter.pollinations.ai',
  async run(ask, [key], signal) {
    const models = (process.env.POLLINATIONS_IMAGE_MODELS ?? 'zimage,klein,flux').split(',').map((m) => m.trim()).filter(Boolean);
    const { width, height } = fluxSize(ask.width, ask.height, 1280);
    for (const model of models) {
      const u = new URL(`https://gen.pollinations.ai/image/${encodeURIComponent(ask.prompt)}`);
      for (const [k, v] of Object.entries({ model, width, height, seed: ask.seed, nologo: 'true', private: 'true' })) u.searchParams.set(k, String(v));
      const photo = await readImage(await fetch(u, { headers: { authorization: `Bearer ${key}` }, signal }), `pollinations:${model}`);
      if (photo) return photo;
    }
    return null;
  },
};
