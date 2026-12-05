import { fromBase64, usable, type ImageSource } from '../types';

/** FLUX.1 Schnell on Cloudflare Workers AI, inside its free daily allowance (no card needed). */
export const cloudflare: ImageSource = {
  id: 'cloudflare',
  name: 'Cloudflare Workers AI',
  kind: 'generate',
  env: ['CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN|CLOUDFLARE_AI_TOKEN'],
  free: 'Free account: FLUX.1 Schnell within the free daily Workers AI allowance (a few hundred pictures)',
  keyUrl: 'https://dash.cloudflare.com/profile/api-tokens',
  async run(ask, [account, token], signal) {
    if (!/^[a-f0-9]{32}$/i.test(account)) return null;
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/@cf/black-forest-labs/flux-1-schnell`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: ask.prompt.slice(0, 2048), steps: 6, seed: ask.seed }),
      signal,
    });
    if (!usable(r, 'cloudflare')) return null;
    const j = (await r.json()) as { result?: { image?: string } };
    return fromBase64(j.result?.image, 'cloudflare');
  },
};
