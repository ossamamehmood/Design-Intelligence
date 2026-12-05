import test from 'node:test';
import assert from 'node:assert/strict';
import { availableSources, credsFor, findPhoto, fluxSize, parsePhotoUrl, resetSources, SOURCES } from '../lib/images';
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

test('with only a Hugging Face token, the photo comes from FLUX, authorised with the token', async () => {
  const auth: string[] = [];
  const seen = stubFetch((u, init) => {
    auth.push(String((init?.headers as Record<string, string>)?.authorization ?? ''));
    if (u.endsWith('/gradio_api/call/infer')) return Response.json({ event_id: 'abc123' });
    if (u.endsWith('/gradio_api/call/infer/abc123'))
      return new Response('event: complete\ndata: [{"url":"https://black-forest-labs-flux-1-schnell.hf.space/gradio_api/file=/tmp/x.webp"},42]\n\n');
    if (u.includes('/gradio_api/file=')) return new Response(png, { headers: { 'content-type': 'image/webp' } });
    return new Response('no', { status: 500 });
  });
  const photo = await findPhoto(parsePhotoUrl(url)!, { HF_TOKEN: 'hf_test' });
  assert.equal(photo?.source, 'hf-flux');
  assert.equal(photo?.type, 'image/webp');
  assert.equal(seen.length, 3);
  assert.ok(auth.every((a) => a === 'Bearer hf_test'));
});

test('a FLUX answer pointing anywhere but the space is refused', async () => {
  stubFetch((u) => {
    if (u.endsWith('/gradio_api/call/infer')) return Response.json({ event_id: 'abc' });
    if (u.endsWith('/abc')) return new Response('event: complete\ndata: [{"url":"https://evil.example/x.png"},1]\n\n');
    return new Response(png, { headers: { 'content-type': 'image/png' } });
  });
  assert.equal(await findPhoto(parsePhotoUrl(url)!, { HF_TOKEN: 'hf_test' }), null);
});

test('Pexels goes first when its key is set, and FLUX catches what it misses', async () => {
  const seen = stubFetch((u) => {
    if (u.startsWith('https://api.pexels.com/')) return Response.json({ photos: [{ src: { original: 'https://images.pexels.com/photos/1/a.jpeg' } }] });
    if (u.startsWith('https://images.pexels.com/')) return new Response(png, { headers: { 'content-type': 'image/jpeg' } });
    return new Response('no', { status: 500 });
  });
  const photo = await findPhoto(parsePhotoUrl(url)!, { PEXELS_API_KEY: 'px', HF_TOKEN: 'hf_test' });
  assert.equal(photo?.source, 'pexels');
  assert.match(seen[0], /query=handmade\+stoneware\+mug&orientation=landscape/);

  stubFetch((u) => {
    if (u.startsWith('https://api.pexels.com/')) return Response.json({ photos: [] });
    if (u.endsWith('/gradio_api/call/infer')) return Response.json({ event_id: 'e1' });
    if (u.endsWith('/e1')) return new Response('event: complete\ndata: [{"url":"https://black-forest-labs-flux-1-schnell.hf.space/gradio_api/file=/y.webp"},1]\n\n');
    return new Response(png, { headers: { 'content-type': 'image/webp' } });
  });
  assert.equal((await findPhoto(parsePhotoUrl(url)!, { PEXELS_API_KEY: 'px', HF_TOKEN: 'hf_test' }))?.source, 'hf-flux');
});

test('the photo route turns away other sites, bad URLs and servers without a key', async () => {
  const ask = (u: string, headers: Record<string, string> = {}) => GET(new Request(`https://di.example/api/photo?u=${encodeURIComponent(u)}`, { headers }));
  const names = SOURCES.flatMap((s) => s.env.flatMap((e) => e.split('|')));
  const saved = Object.fromEntries(names.map((n) => [n, process.env[n]]));
  for (const n of names) delete process.env[n];
  try {
    assert.equal((await ask(url, { 'sec-fetch-site': 'cross-site' })).status, 403);
    assert.equal((await ask('https://evil.example/x')).status, 400);
    assert.equal((await ask(url, { 'sec-fetch-site': 'same-origin' })).status, 404);
  } finally {
    for (const [n, v] of Object.entries(saved)) if (v !== undefined) process.env[n] = v;
  }
});

const b64 = Buffer.from(new Uint8Array(4000).fill(0xff)).toString('base64');

test('every image source is wired the same way: an id, the env it needs, what is free and where to get a key', () => {
  const ids = SOURCES.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const s of SOURCES) {
    assert.ok(s.env.length && s.free && /^https:\/\//.test(s.keyUrl), s.id);
    assert.ok(s.kind === 'stock' || s.kind === 'generate', s.id);
  }
  assert.equal(SOURCES[0].kind, 'stock'); // real photos lead
});

test('credentials: all variables are needed, aliases work and several keys take turns', () => {
  const cf = SOURCES.find((s) => s.id === 'cloudflare')!;
  assert.deepEqual(credsFor(cf, { CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32) }), []);
  assert.deepEqual(credsFor(cf, { CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), CLOUDFLARE_AI_TOKEN: 't1, t2' }), [['a'.repeat(32), 't1'], ['a'.repeat(32), 't2']]);
  assert.deepEqual(availableSources({ HUGGINGFACE_API_KEY: 'hf_x' }).map((s) => s.id), ['hf-flux']);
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
