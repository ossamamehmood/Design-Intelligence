/**
 * Any free text-to-image Space on Hugging Face (the same Gradio apps that also serve as MCP servers), called through
 * its public API. Works on the server (with the site's HF_TOKEN) and in the visitor's browser (anonymously, on the
 * visitor's own free GPU allowance), so free capacity grows with every visitor instead of sharing one quota.
 *
 * A Space is described by its name alone. DI reads its published API schema and fills the inputs in by name: the
 * prompt, the seed (with randomising off, so a design keeps its picture), the size or the closest aspect ratio it
 * offers, and sensible speed settings. To add a Space, add its name to SPACES (or DI_IMAGE_SPACES on the server).
 */
export interface Space {
  /** owner/name on huggingface.co */
  id: string;
  /** Which endpoint paints; the first one with a prompt input when left out. */
  api?: string;
  /** The endpoint's inputs, for Spaces whose /info can't be read (older Gradio): with these and `api`, DI calls it anyway. */
  params?: Param[];
}

/** Best first: photographic quality, then speed. Licences allow commercial use of the pictures. */
export const SPACES: Space[] = [
  { id: 'Tongyi-MAI/Z-Image-Turbo' }, // Apache 2.0, photoreal in 8 steps
  { id: 'black-forest-labs/FLUX.1-schnell' }, // Apache 2.0 weights, 4 steps
  { id: 'stabilityai/stable-diffusion-3.5-large-turbo' }, // Stability community licence (free under $1M revenue)
  { id: 'ByteDance/SDXL-Lightning' }, // OpenRAIL++
  { id: 'Qwen/Qwen-Image-2512' }, // Apache 2.0; Qwen's newest image model
  { id: 'Qwen/Qwen-Image' }, // Apache 2.0; slower, kept as a backup
];

export type Ask = { prompt: string; width: number; height: number; seed: number };

/** Hugging Face's subdomain rule: owner/Name.v1 → owner-name-v1.hf.space */
export const spaceOrigin = (id: string) => `https://${id.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.hf.space`;

/** The Space is out of free GPU time for this caller (`quota`), or just busy right now. */
export class SpaceBusy extends Error {
  constructor(
    message: string,
    public quota: boolean
  ) {
    super(message);
    this.name = 'SpaceBusy';
  }
}

export type Param = { parameter_name?: string; label?: string; parameter_default?: unknown; type?: { type?: string; enum?: string[] }; component?: string };
type Plan = { base: string; api: string; params: Param[] };
const plans = new Map<string, { at: number; plan: Plan | null }>();

async function plan(space: Space, signal?: AbortSignal): Promise<Plan | null> {
  const hit = plans.get(space.id);
  if (hit && Date.now() - hit.at < (hit.plan ? 6 * 3600_000 : 5 * 60_000)) return hit.plan;
  const origin = spaceOrigin(space.id);
  let result: Plan | null = null;
  // Gradio 5 serves its API under /gradio_api; Gradio 4 at the root.
  for (const prefix of ['/gradio_api', '']) {
    try {
      const r = await fetch(`${origin}${prefix}/info`, { signal });
      if (!r.ok) continue;
      const info = (await r.json()) as { named_endpoints?: Record<string, { parameters: Param[] }> };
      const eps = Object.entries(info.named_endpoints ?? {});
      const named = space.api ? eps.find(([n]) => n === space.api || n === `/${space.api}`) : eps.find(([, e]) => e.parameters.some((p) => /prompt/i.test(p.parameter_name ?? p.label ?? '') && !/neg/i.test(p.parameter_name ?? '')));
      if (named) {
        result = { base: `${origin}${prefix}`, api: named[0].replace(/^\//, ''), params: named[1].parameters };
        break;
      }
    } catch {
      /* try the other prefix */
    }
  }
  // Gradio 4 serves /call at the root: a Space with known inputs is still callable when its /info can't be read.
  if (!result && space.api && space.params?.length) result = { base: origin, api: space.api, params: space.params };
  plans.set(space.id, { at: Date.now(), plan: result });
  return result;
}

const ratio = (w: number, h: number) => Math.abs(Math.log(w / h));

/** Picks the option closest to the wanted shape: "1248x832 ( 3:2 )", "16:9", "Landscape"... */
export function closestOption(options: string[], w: number, h: number): string | undefined {
  const want = Math.log(w / h);
  const scored = options
    .map((o) => {
      const px = o.match(/(\d{3,4})\s*[x×]\s*(\d{3,4})/);
      const ar = o.match(/(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)/);
      const shape = px ? Math.log(+px[1] / +px[2]) : ar ? Math.log(+ar[1] / +ar[2]) : /landscape|wide/i.test(o) ? Math.log(3 / 2) : /portrait|tall/i.test(o) ? Math.log(2 / 3) : /square/i.test(o) ? 0 : null;
      const area = px ? +px[1] * +px[2] : 1024 * 1024;
      return shape == null ? null : { o, s: Math.abs(shape - want) * 10 + Math.abs(Math.log(area / (1024 * 1024))) };
    })
    .filter((x): x is { o: string; s: number } => !!x)
    .sort((a, b) => a.s - b.s);
  return scored[0]?.o;
}

/** Fills a Space's inputs from what each one is called. Unknown inputs keep the Space's own default. */
export function fillInputs(params: Param[], ask: Ask): unknown[] {
  const k = Math.min(1, 1024 / Math.max(ask.width, ask.height));
  const r32 = (x: number) => Math.max(256, Math.round((x * k) / 32) * 32);
  return params.map((p) => {
    const name = `${p.parameter_name ?? ''} ${p.label ?? ''}`.toLowerCase();
    const def = p.parameter_default;
    const text = p.type?.type === 'string' && !p.type.enum;
    // Order matters: "prompt_enhance" is a switch, "Resolution (width x height)" is a list of sizes.
    if (typeof def === 'boolean' || p.type?.type === 'boolean') return /random/.test(name) ? false : /enhance|rewrite|expand|upsampl/.test(name) ? false : def ?? false;
    if (p.type?.enum) return /resolution|size|aspect|ratio|dimension|shape|format/.test(name) ? closestOption(p.type.enum, ask.width, ask.height) ?? def : def;
    if (/prompt/.test(name) && (text || def == null)) return /neg/.test(name) ? '' : ask.prompt;
    if (/seed/.test(name)) return ask.seed;
    if (/width/.test(name)) return r32(ask.width);
    if (/height/.test(name)) return r32(ask.height);
    if (/step/.test(name) && typeof def === 'number' && def > 30) return 28; // keeps slow models inside a free allowance
    if (/gallery|image$|init|reference|mask/.test(name) && Array.isArray(def)) return def;
    return def ?? null;
  });
}

/** The first file URL in a Gradio answer (an Image, or the first picture of a Gallery). */
export function firstFileUrl(out: unknown): string | undefined {
  if (!out || typeof out !== 'object') return undefined;
  if (Array.isArray(out)) {
    for (const x of out) {
      const u = firstFileUrl(x);
      if (u) return u;
    }
    return undefined;
  }
  const o = out as Record<string, unknown>;
  if (typeof o.url === 'string') return o.url;
  return firstFileUrl(o.image) ?? firstFileUrl(Object.values(o));
}

const QUOTA = /quota|zerogpu|exceeded|gpu limit|sign in|log in/i;

/**
 * Paints one picture with a Space and returns the image response (so the caller reads it as bytes or a Blob).
 * Throws SpaceBusy when the caller is out of free GPU time or the queue is full; returns null on any other miss.
 */
export async function paint(space: Space, ask: Ask, opts: { token?: string; signal?: AbortSignal } = {}): Promise<Response | null> {
  const out = await callSpace(space, (params) => fillInputs(params, ask), opts);
  if (!out) return null;
  const file = firstFileUrl(out);
  return file ? fetchSpaceFile(space, file, opts, /^image\//) : null;
}

/**
 * Calls a Space's endpoint (space.api, or the first one with a prompt) with inputs made from its schema and returns
 * the answer's data. Throws SpaceBusy when the caller is out of free GPU time or the queue is full.
 */
export async function callSpace(space: Space, fill: (params: Param[]) => unknown[], opts: { token?: string; signal?: AbortSignal; trace?: (step: string) => void } = {}): Promise<unknown[] | null> {
  const note = (m: string) => opts.trace?.(`${space.id}: ${m}`);
  const p = await plan(space, opts.signal);
  if (!p) {
    note('no API found');
    return null;
  }
  const auth: Record<string, string> = opts.token ? { authorization: `Bearer ${opts.token}` } : {};
  const data = await uploadInputs(p.base, fill(p.params), auth, opts.signal);
  const start = await fetch(`${p.base}/call/${p.api}`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify({ data }), signal: opts.signal });
  if (start.status === 429) throw new SpaceBusy(`${space.id} 429`, false);
  if (!start.ok) {
    note(`start ${start.status}`);
    return null;
  }
  const { event_id } = (await start.json()) as { event_id?: string };
  if (!event_id || !/^[\w-]+$/.test(event_id)) {
    note('no event id');
    return null;
  }
  const stream = await fetch(`${p.base}/call/${p.api}/${event_id}`, { headers: auth, signal: opts.signal });
  if (!stream.ok) {
    note(`stream ${stream.status}`);
    return null;
  }
  const text = await stream.text();
  const done = text.match(/event: complete\ndata: (.*)/);
  if (!done) {
    if (QUOTA.test(text)) throw new SpaceBusy(`${space.id} quota`, true);
    if (/queue|too many|busy/i.test(text)) throw new SpaceBusy(`${space.id} busy`, false);
    note(`no result: ${text.replace(/\s+/g, ' ').slice(0, 160)}`);
    return null;
  }
  try {
    const data = JSON.parse(done[1]);
    return Array.isArray(data) ? data : [data];
  } catch {
    note('unreadable answer');
    return null;
  }
}

/**
 * Gradio 4 reads an input file only from `path`, a file already uploaded to the Space, and ignores `url`. So each
 * picture sent as a data URL is uploaded first and its path added. If the upload fails the input goes as it was,
 * which newer Gradio versions accept.
 */
async function uploadInputs(base: string, inputs: unknown[], auth: Record<string, string>, signal?: AbortSignal): Promise<unknown[]> {
  return Promise.all(
    inputs.map(async (v) => {
      const f = v as { url?: unknown; path?: unknown } | null;
      if (!f || typeof f !== 'object' || f.path || typeof f.url !== 'string') return v;
      const m = /^data:([\w/+.-]+);base64,(.+)$/.exec(f.url);
      if (!m) return v;
      try {
        const form = new FormData();
        form.append('files', new Blob([Buffer.from(m[2], 'base64')], { type: m[1] }), `input.${m[1].split('/')[1]?.replace('jpeg', 'jpg') ?? 'png'}`);
        const r = await fetch(`${base}/upload`, { method: 'POST', headers: auth, body: form, signal });
        const paths = r.ok ? ((await r.json()) as unknown) : null;
        const path = Array.isArray(paths) && typeof paths[0] === 'string' ? paths[0] : null;
        return path ? { ...f, path, url: undefined, orig_name: 'input.png' } : v;
      } catch {
        return v;
      }
    }),
  );
}

/** Fetches a file a Space produced, only from the Space itself, and only of the expected type. */
export async function fetchSpaceFile(space: Space, url: string, opts: { token?: string; signal?: AbortSignal; trace?: (s: string) => void }, type: RegExp): Promise<Response | null> {
  url = spaceFileUrl(space, url);
  if (!url.startsWith(`${spaceOrigin(space.id)}/`)) {
    opts.trace?.(`${space.id}: answer file is not on the Space`);
    return null;
  }
  let r = await fetch(url, { headers: opts.token ? { authorization: `Bearer ${opts.token}` } : {}, signal: opts.signal });
  // A file the Space made for an anonymous call can refuse a token, and the other way round: try once without it.
  if (!r.ok && opts.token) r = await fetch(url, { signal: opts.signal });
  const ct = r.headers.get('content-type') ?? '';
  if (r.ok && type.test(ct)) return r;
  opts.trace?.(`${space.id}: file ${r.status} ${ct.split(';')[0] || 'no type'} at ${url.slice(spaceOrigin(space.id).length, spaceOrigin(space.id).length + 60)}`);
  return null;
}

/** A file URL from a Space's answer, made absolute on the Space: Gradio 4 can answer with a relative or plain-http one. */
export function spaceFileUrl(space: Space, url: string): string {
  const origin = spaceOrigin(space.id);
  // Gradio 4's /call API roots file links at the call's own path (/call/<api>/file=...), which answers 404.
  url = url.replace(/\/call\/[\w-]+\/file=/, '/file=');
  if (url.startsWith('/')) return `${origin}${url}`;
  const host = origin.replace(/^https:/, 'http:');
  return url.startsWith(`${host}/`) ? `${origin}${url.slice(host.length)}` : url;
}

/** For tests. */
export const forgetPlans = () => plans.clear();

/**
 * Background removal Spaces, best first. Both run BiRefNet (MIT licence). The image goes in as a data URL, the
 * cut-out comes back as a transparent PNG.
 */
export const CUTOUT_SPACES: Space[] = [
  { id: 'not-lain/background-removal', api: 'png' },
  { id: 'ZhengPeng7/BiRefNet_demo', api: 'image' },
];

/** The last file URL in a Gradio answer: an image slider holds [before, after], and the cut-out is the after. */
export function lastFileUrl(out: unknown): string | undefined {
  if (!out || typeof out !== 'object') return undefined;
  if (Array.isArray(out)) {
    for (let i = out.length - 1; i >= 0; i--) {
      const u = lastFileUrl(out[i]);
      if (u) return u;
    }
    return undefined;
  }
  const o = out as Record<string, unknown>;
  if (typeof o.url === 'string') return o.url;
  // Older Gradio can leave url empty and give only the file's path on the Space.
  if (typeof o.path === 'string' && (o.meta as { _type?: string } | undefined)?._type === 'gradio.FileData') return `/file=${o.path}`;
  return lastFileUrl(Object.values(o));
}

/** A cut-out Space's inputs: the picture for the image or file input, every other input at its default. */
export function cutoutInputs(params: Param[], dataUrl: string): unknown[] {
  return params.map((p) => {
    const name = `${p.parameter_name ?? ''} ${p.label ?? ''} ${p.component ?? ''}`.toLowerCase();
    if (/image|file|upload/.test(name) && !/weight|resolution|model/.test(name)) return { url: dataUrl, meta: { _type: 'gradio.FileData' } };
    if (/resolution/.test(name)) return p.parameter_default ?? '';
    return p.parameter_default ?? null;
  });
}

/**
 * Removes the background of one picture (a data URL, PNG/JPEG/WebP) with a Space and returns the PNG response.
 * Throws SpaceBusy when the caller is out of free GPU time or the queue is full; returns null on any other miss.
 */
export async function cutout(space: Space, dataUrl: string, opts: { token?: string; signal?: AbortSignal } = {}): Promise<Response | null> {
  const p = await plan(space, opts.signal);
  if (!p) return null;
  const auth: Record<string, string> = opts.token ? { authorization: `Bearer ${opts.token}` } : {};
  const start = await fetch(`${p.base}/call/${p.api}`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify({ data: cutoutInputs(p.params, dataUrl) }), signal: opts.signal });
  if (start.status === 429) throw new SpaceBusy(`${space.id} 429`, false);
  if (!start.ok) return null;
  const { event_id } = (await start.json()) as { event_id?: string };
  if (!event_id || !/^[\w-]+$/.test(event_id)) return null;
  const stream = await fetch(`${p.base}/call/${p.api}/${event_id}`, { headers: auth, signal: opts.signal });
  if (!stream.ok) return null;
  const text = await stream.text();
  const done = text.match(/event: complete\ndata: (.*)/);
  if (!done) {
    if (QUOTA.test(text) || /event: error\ndata: null/.test(text)) throw new SpaceBusy(`${space.id} quota`, true);
    if (/queue|too many|busy/i.test(text)) throw new SpaceBusy(`${space.id} busy`, false);
    return null;
  }
  const file = lastFileUrl(JSON.parse(done[1]));
  if (!file || !file.startsWith(`${spaceOrigin(space.id)}/`)) return null; // only ever fetch from the Space itself
  const img = await fetch(file, { headers: auth, signal: opts.signal });
  return img.ok && (img.headers.get('content-type') ?? '').startsWith('image/') ? img : null;
}
