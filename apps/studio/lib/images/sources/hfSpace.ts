import { Busy, fluxSize, readImage, usable, type ImageSource } from '../types';

const SPACE = 'https://black-forest-labs-flux-1-schnell.hf.space';

/** FLUX.1 Schnell on Hugging Face's free GPUs (ZeroGPU), billed to the token's free daily GPU minutes. */
export const hfSpace: ImageSource = {
  id: 'hf-flux',
  name: 'Hugging Face FLUX.1 Schnell',
  kind: 'generate',
  env: ['HF_TOKEN|HUGGINGFACE_API_KEY'],
  free: 'Free account: a few minutes of free GPU a day (dozens of pictures)',
  keyUrl: 'https://huggingface.co/settings/tokens',
  async run(ask, [token], signal) {
    const auth = { authorization: `Bearer ${token}` };
    const { width, height } = fluxSize(ask.width, ask.height);
    const start = await fetch(`${SPACE}/gradio_api/call/infer`, {
      method: 'POST',
      headers: { ...auth, 'content-type': 'application/json' },
      body: JSON.stringify({ data: [ask.prompt, ask.seed, false, width, height, 4] }),
      signal,
    });
    if (!usable(start, 'hf-flux')) return null;
    const { event_id } = (await start.json()) as { event_id?: string };
    if (!event_id || !/^[\w-]+$/.test(event_id)) return null;
    const stream = await fetch(`${SPACE}/gradio_api/call/infer/${event_id}`, { headers: auth, signal });
    if (!usable(stream, 'hf-flux')) return null;
    const text = await stream.text();
    // Out of free GPU time shows up as an error event, not an HTTP status.
    if (/quota|exceeded/i.test(text) && !/event: complete/.test(text)) throw new Busy('hf-flux quota', 60 * 60_000);
    const done = text.match(/event: complete\ndata: (.*)/);
    if (!done) return null;
    const out = JSON.parse(done[1]) as Array<{ url?: string } | number>;
    const file = typeof out[0] === 'object' ? out[0]?.url : undefined;
    if (!file || !file.startsWith(`${SPACE}/`)) return null;
    return readImage(await fetch(file, { headers: auth, signal }), 'hf-flux');
  },
};
