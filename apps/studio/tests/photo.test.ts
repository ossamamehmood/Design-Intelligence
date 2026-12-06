import test from 'node:test';
import assert from 'node:assert/strict';
import { availableSources, credsFor, findPhoto, fluxSize, parsePhotoUrl, resetSources, SOURCES } from '../lib/images';
import { closestOption, fillInputs, firstFileUrl, forgetPlans, spaceOrigin } from '../lib/images/gradio';
import { photoUrl } from '../lib/compose/kit';
import { GET } from '../app/api/photo/route';

const concept = { mode: 'light' } as Parameters<typeof photoUrl>[3];
const url = photoUrl('handmade stoneware mug, oak table, morning light', 1200, 800, concept);
const png = new Uint8Array(4000).fill(7);

/** Swaps global fetch for a scripted one; returns the URLs it was asked for. */
function stubFetch(answer: (u: string, init?: RequestInit) => Response): string[] {
  const seen: string[] = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const u = String(input instanceof Request ? input.url : input);
    seen.push(u);
    return answer(u, init);
  }) as typeof fetch;
  return seen;
}
const realFetch = globalThis.fetch;
test.afterEach(() => {
  globalThis.fetch = realFetch;
  resetSources();
  forgetPlans();
});

test("DI's photo URLs read back into prompt, subject, size and seed; other URLs don't", () => {
  const ask = parsePhotoUrl(url)!;
  assert.equal(ask.subject, 'handmade stoneware mug');
  assert.match(ask.prompt, /^handmade stoneware mug, oak table, morning light\. Soft natural light/);
  assert.equal(ask.width, 1200);
  assert.equal(ask.height, 800);
  assert.ok(ask.seed > 0);
  for (const bad of ['https://evil.example/prompt/x?width=1', 'http://image.pollinations.ai/prompt/abc', 'https://image.pollinations.ai/other/abc', 'not a url'])
    assert.equal(parsePhotoUrl(bad), null, bad);
});

test('FLUX sizes are multiples of 32 with the long side at 1024 at most', () => {
  assert.deepEqual(fluxSize(1200, 800), { width: 1024, height: 672 });
  assert.deepEqual(fluxSize(512, 512), { width: 512, height: 512 });
  assert.deepEqual(fluxSize(1080, 1920), { width: 576, height: 1024 });
});

const FLUX = 'https://black-forest-labs-flux-1-schnell.hf.space';
const fluxInfo = { named_endpoints: { '/infer': { parameters: [{ parameter_name: 'prompt', type: { type: 'string' } }, { parameter_name: 'seed', parameter_default: 0 }, { parameter_name: 'randomize_seed', parameter_default: true, type: { type: 'boolean' } }, { parameter_name: 'width', parameter_default: 1024 }, { parameter_name: 'height', parameter_default: 1024 }, { parameter_name: 'num_inference_steps', parameter_default: 4 }] } } };
/** A Hugging Face where only the FLUX Space answers; `file` is where its answer points. */
function fluxOnly(file = `${FLUX}/gradio_api/file=/tmp/x.webp`, auth: string[] = []) {
  return stubFetch((u, init) => {
    auth.push(String((init?.headers as Record<string, string>)?.authorization ?? ''));
    if (u === `${FLUX}/gradio_api/info`) return Response.json(fluxInfo);
    if (u === `${FLUX}/gradio_api/call/infer`) {
      assert.deepEqual(JSON.parse(String(init?.body)).data.slice(1, 5), [parsePhotoUrl(url)!.seed, false, 1024, 672]);
      return Response.json({ event_id: 'abc123' });
    }
    if (u === `${FLUX}/gradio_api/call/infer/abc123`) return new Response(`event: complete\ndata: [{"url":"${file}"},42]\n\n`);
    if (u === file) return new Response(png, { headers: { 'content-type': 'image/webp' } });
    return new Response('no', { status: 404 });
  });
}

test('with only a Hugging Face token, the photo comes from a free Space, authorised with the token', async () => {
  const auth: string[] = [];
  fluxOnly(undefined, auth);
  const photo = await findPhoto(parsePhotoUrl(url)!, { HF_TOKEN: 'hf_test' });
  assert.equal(photo?.source, 'hf-spaces:black-forest-labs/FLUX.1-schnell');
  assert.equal(photo?.type, 'image/webp');
  assert.ok(auth.filter(Boolean).every((a) => a === 'Bearer hf_test'));
});

test("a Space answer pointing anywhere but the Space itself is refused", async () => {
  fluxOnly('https://evil.example/x.png');
  assert.equal(await findPhoto(parsePhotoUrl(url)!, { HF_TOKEN: 'hf_test' }), null);
});

test('Pexels goes first when its key is set, and the Spaces catch what it misses', async () => {
  const seen = stubFetch((u) => {
    if (u.startsWith('https://api.pexels.com/')) return Response.json({ photos: [{ src: { original: 'https://images.pexels.com/photos/1/a.jpeg' } }] });
    if (u.startsWith('https://images.pexels.com/')) return new Response(png, { headers: { 'content-type': 'image/jpeg' } });
    return new Response('no', { status: 500 });
  });
  const photo = await findPhoto(parsePhotoUrl(url)!, { PEXELS_API_KEY: 'px', HF_TOKEN: 'hf_test' });
  assert.equal(photo?.source, 'pexels');
  assert.match(seen[0], /query=handmade\+stoneware\+mug&orientation=landscape/);

  const flux = fluxOnly();
  const real = globalThis.fetch;
  globalThis.fetch = (async (u: string, init?: RequestInit) => (String(u).startsWith('https://api.pexels.com/') ? Response.json({ photos: [] }) : real(u, init))) as typeof fetch;
  assert.equal((await findPhoto(parsePhotoUrl(url)!, { PEXELS_API_KEY: 'px', HF_TOKEN: 'hf_test' }))?.source, 'hf-spaces:black-forest-labs/FLUX.1-schnell');
  assert.ok(flux.length > 0);
});

test('the photo route serves other sites at a lower rate, and turns away bad URLs and servers without a key', async () => {
  const ask = (u: string, headers: Record<string, string> = {}) => GET(new Request(`https://di.example/api/photo?u=${encodeURIComponent(u)}`, { headers }));
  const names = SOURCES.flatMap((s) => s.env.flatMap((e) => e.split('|')));
  const saved = Object.fromEntries(names.map((n) => [n, process.env[n]]));
  for (const n of names) delete process.env[n];
  try {
    assert.equal((await ask('https://evil.example/x')).status, 400);
    globalThis.fetch = (async () => new Response('down', { status: 503 })) as typeof fetch; // Hugging Face unreachable
    // A design saved and opened elsewhere still asks DI for its photos: allowed, with CORS, but only a few a minute.
    const away = { 'sec-fetch-site': 'cross-site', 'x-forwarded-for': '203.0.113.77' };
    const first = await ask(url, away);
    assert.notEqual(first.status, 403);
    assert.equal(first.headers.get('access-control-allow-origin'), '*');
    const codes = [];
    for (let i = 0; i < 8; i++) codes.push((await ask(url, away)).status);
    assert.ok(codes.includes(429), `outside requests are rate limited: ${codes}`);
    const r = await ask(url, { 'sec-fetch-site': 'same-origin' });
    assert.equal(r.status, 404); // only the keyless Spaces, and they missed: the Studio moves on
    assert.equal(r.headers.get('x-di-photo-miss'), '1');
  } finally {
    for (const [n, v] of Object.entries(saved)) if (v !== undefined) process.env[n] = v;
  }
});

const b64 = Buffer.from(new Uint8Array(4000).fill(0xff)).toString('base64');

test('every image source is wired the same way: an id, the env it needs, what is free and where to get a key', () => {
  const ids = SOURCES.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const s of SOURCES) {
    assert.ok(s.free && /^https:\/\//.test(s.keyUrl), s.id); // env may be empty: keyless
    assert.ok(s.kind === 'stock' || s.kind === 'generate', s.id);
  }
  assert.equal(SOURCES[0].kind, 'stock'); // real photos lead
});

test('credentials: all variables are needed, aliases work and several keys take turns', () => {
  const cf = SOURCES.find((s) => s.id === 'cloudflare')!;
  assert.deepEqual(credsFor(cf, { CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32) }), []);
  assert.deepEqual(credsFor(cf, { CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), CLOUDFLARE_AI_TOKEN: 't1, t2' }), [['a'.repeat(32), 't1'], ['a'.repeat(32), 't2']]);
  assert.deepEqual(availableSources({ HUGGINGFACE_API_KEY: 'hf_x' }).map((s) => s.id), ['hf-spaces', 'hf-spaces-open']);
});

test('Pollinations with a free key paints with Z-Image first, with no watermark asked for', async () => {
  const seen = stubFetch((u, init) => {
    assert.equal((init?.headers as Record<string, string>).authorization, 'Bearer pk_test');
    return new Response(png, { headers: { 'content-type': 'image/jpeg' } });
  });
  const photo = await findPhoto(parsePhotoUrl(url)!, { POLLINATIONS_API_KEY: 'pk_test' });
  assert.equal(photo?.source, 'pollinations:zimage');
  const u = new URL(seen[0]);
  assert.equal(u.host, 'gen.pollinations.ai');
  assert.equal(u.searchParams.get('model'), 'zimage');
  assert.equal(u.searchParams.get('nologo'), 'true');
});

test('Cloudflare and Together return base64 pictures that come back as real image bytes', async () => {
  const seen = stubFetch((u) => {
    if (u.includes('api.cloudflare.com')) return Response.json({ result: { image: b64 } });
    if (u.includes('api.together.xyz')) return Response.json({ data: [{ b64_json: b64 }] });
    return new Response('no', { status: 500 });
  });
  const cf = await findPhoto(parsePhotoUrl(url)!, { CLOUDFLARE_ACCOUNT_ID: 'f'.repeat(32), CLOUDFLARE_API_TOKEN: 'cf' });
  assert.equal(cf?.source, 'cloudflare');
  assert.equal(cf?.type, 'image/jpeg');
  assert.match(seen[0], /accounts\/f{32}\/ai\/run\/@cf\/black-forest-labs\/flux-1-schnell$/);
  const tg = await findPhoto(parsePhotoUrl(url)!, { TOGETHER_API_KEY: 'tg' });
  assert.equal(tg?.source, 'together');
});

test('a source out of free quota rests, so the next photos go straight to the next source', async () => {
  let pollinationsCalls = 0;
  stubFetch((u) => {
    if (u.includes('gen.pollinations.ai')) {
      pollinationsCalls++;
      return new Response('slow down', { status: 429 });
    }
    if (u.includes('api.together.xyz')) return Response.json({ data: [{ b64_json: b64 }] });
    return new Response('no', { status: 500 });
  });
  const env = { POLLINATIONS_API_KEY: 'pk', TOGETHER_API_KEY: 'tg' };
  assert.equal((await findPhoto(parsePhotoUrl(url)!, env))?.source, 'together');
  assert.equal((await findPhoto(parsePhotoUrl(url)!, env))?.source, 'together');
  assert.equal(pollinationsCalls, 1);
  assert.ok(availableSources(env).find((s) => s.id === 'pollinations')!.coolingFor > 0);
});

test("Space names map to their hosts the way Hugging Face does it", () => {
  assert.equal(spaceOrigin('black-forest-labs/FLUX.1-schnell'), 'https://black-forest-labs-flux-1-schnell.hf.space');
  assert.equal(spaceOrigin('stabilityai/stable-diffusion-3.5-large-turbo'), 'https://stabilityai-stable-diffusion-3-5-large-turbo.hf.space');
  assert.equal(spaceOrigin('Tongyi-MAI/Z-Image-Turbo'), 'https://tongyi-mai-z-image-turbo.hf.space');
});

test("any Space's inputs are filled from their names: real Z-Image and Qwen Image schemas", () => {
  const ask = { prompt: 'a mug', width: 1200, height: 800, seed: 77 };
  const zimage = [
    { parameter_name: 'prompt', label: 'Prompt', type: { type: 'string' } },
    { parameter_name: 'resolution', label: 'Width x Height (Ratio)', parameter_default: '1024x1024 ( 1:1 )', type: { type: 'string', enum: ['1024x1024 ( 1:1 )', '1152x864 ( 4:3 )', '1248x832 ( 3:2 )', '1872x1248 ( 3:2 )', '832x1248 ( 2:3 )'] } },
    { parameter_name: 'seed', label: 'Seed', parameter_default: 42 },
    { parameter_name: 'steps', label: 'Steps', parameter_default: 8 },
    { parameter_name: 'shift', label: 'Time Shift', parameter_default: 3 },
    { parameter_name: 'random_seed', label: 'Random Seed', parameter_default: true, type: { type: 'boolean' } },
    { parameter_name: 'gallery_images', label: 'Generated Images', parameter_default: [] },
  ];
  assert.deepEqual(fillInputs(zimage, ask), ['a mug', '1248x832 ( 3:2 )', 77, 8, 3, false, []]);
  const qwen = [
    { parameter_name: 'prompt', type: { type: 'string' } },
    { parameter_name: 'seed', parameter_default: 0 },
    { parameter_name: 'randomize_seed', parameter_default: true, type: { type: 'boolean' } },
    { parameter_name: 'aspect_ratio', parameter_default: '16:9', type: { type: 'string', enum: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'] } },
    { parameter_name: 'guidance_scale', parameter_default: 4 },
    { parameter_name: 'num_inference_steps', parameter_default: 50 },
    { parameter_name: 'prompt_enhance', parameter_default: true, type: { type: 'boolean' } },
  ];
  assert.deepEqual(fillInputs(qwen, ask), ['a mug', 77, false, '3:2', 4, 28, false]);
  assert.equal(closestOption(['Square', 'Portrait', 'Landscape'], 800, 1200), 'Portrait');
});

test('the first picture is found in an Image or a Gallery answer', () => {
  assert.equal(firstFileUrl([{ url: 'https://s.hf.space/a.webp' }, 42]), 'https://s.hf.space/a.webp');
  assert.equal(firstFileUrl([[{ image: { url: 'https://s.hf.space/g.png' }, caption: null }], 'seed', 1]), 'https://s.hf.space/g.png');
  assert.equal(firstFileUrl([null, 'x']), undefined);
});

test('out of free GPU time rests the token, and the keyless Spaces still get a turn', async () => {
  let tokenCalls = 0;
  stubFetch((u, init) => {
    const authed = Boolean((init?.headers as Record<string, string> | undefined)?.authorization);
    if (u === `${FLUX}/gradio_api/info`) return Response.json(fluxInfo);
    if (u === `${FLUX}/gradio_api/call/infer`) {
      if (authed) tokenCalls++;
      return Response.json({ event_id: authed ? 'tok' : 'anon' });
    }
    if (u.endsWith('/tok')) return new Response('event: error\ndata: "You have exceeded your free GPU quota"\n\n');
    if (u.endsWith('/anon')) return new Response(`event: complete\ndata: [{"url":"${FLUX}/gradio_api/file=/a.webp"}]\n\n`);
    if (u.endsWith('/a.webp')) return new Response(png, { headers: { 'content-type': 'image/webp' } });
    return new Response('no', { status: 404 });
  });
  const env = { HF_TOKEN: 'hf_test' };
  assert.equal((await findPhoto(parsePhotoUrl(url)!, env))?.source, 'hf-spaces-open:black-forest-labs/FLUX.1-schnell');
  assert.equal((await findPhoto(parsePhotoUrl(url)!, env))?.source, 'hf-spaces-open:black-forest-labs/FLUX.1-schnell');
  assert.equal(tokenCalls, 1); // the spent token was not asked again
});
