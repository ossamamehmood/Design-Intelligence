import test from 'node:test';
import assert from 'node:assert/strict';
import { askVision, resetVision, visionCandidates, VISION } from '../lib/vision';
import { PROVIDERS } from '../lib/providers';
import { roleMap } from '../lib/roles';
import { critique } from '../lib/critic';

const img = 'data:image/png;base64,iVBORw0KGgo=';
const realFetch = globalThis.fetch;
const KEYS = [...new Set(PROVIDERS.flatMap((p) => p.env ?? []))];
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
test.beforeEach(() => {
  for (const k of KEYS) delete process.env[k];
  resetVision([{ provider: 'kilo', model: 'new/vision-model:free' }]);
});
test.afterEach(() => {
  globalThis.fetch = realFetch;
  for (const [k, v] of Object.entries(saved)) if (v !== undefined) process.env[k] = v;
});

test('every vision model names a real provider, and keyed ones only join when the site has the key', async () => {
  for (const v of VISION) assert.ok(PROVIDERS.some((p) => p.id === v.provider), v.provider);
  const open = (await visionCandidates()).map((c) => `${c.provider}:${c.model}`);
  assert.ok(open.includes('kilo:nvidia/nemotron-3.5-super-vl:free'));
  assert.ok(!open.some((m) => m.startsWith('gemini:') || m.startsWith('huggingface:')));
  assert.equal(open.at(-1), 'kilo:new/vision-model:free'); // discovered models come after the listed ones

  process.env.GEMINI_API_KEY = 'AIza-test';
  const keyed = await visionCandidates();
  assert.equal(keyed[0].provider, 'gemini');
  assert.equal(keyed[0].key, 'AIza-test');
  assert.match(keyed[0].url, /generativelanguage\.googleapis\.com\/v1beta\/openai\/chat\/completions$/);
});

test('the critic moves past a rate-limited model, rests it, and takes the first valid answer', async () => {
  const asked: string[] = [];
  globalThis.fetch = (async (_u: string, init?: RequestInit) => {
    const { model } = JSON.parse(String(init?.body));
    asked.push(model);
    if (model === 'nvidia/nemotron-3.5-super-vl:free') return new Response('slow down', { status: 429 });
    return Response.json({ choices: [{ message: { content: '{"typography":7,"layout":7,"colour":8,"polish":6,"originality":5,"overall":7,"worst":"flat hero","fix":"bigger type"}' } }] });
  }) as typeof fetch;
  const c = await critique(img);
  assert.equal(c?.overall, 7);
  assert.equal(asked[0], 'nvidia/nemotron-3.5-super-vl:free');
  // The rested model now goes to the back of the line.
  assert.notEqual((await visionCandidates())[0].model, 'nvidia/nemotron-3.5-super-vl:free');
});

test('askVision refuses anything that is not an inline image', async () => {
  let called = false;
  globalThis.fetch = (async () => {
    called = true;
    return new Response('{}');
  }) as typeof fetch;
  assert.equal(await askVision('x', 'https://evil.example/a.png', { maxTokens: 10, temperature: 0, accept: () => 'ok' }), null);
  assert.equal(called, false);
});

test('the role map lists each job and the free tiers left to switch on, never a key', async () => {
  process.env.TOGETHER_API_KEY = 'secret-together-key';
  globalThis.fetch = (async () => new Response('down', { status: 503 })) as typeof fetch; // no live catalogues
  const r = await roleMap();
  assert.ok(r.design.social.length && r.design.landing.length && r.refine.length && r.vision.length);
  assert.deepEqual(r.photo.map((p) => p.id), ['together', 'hf-spaces-open', 'browser-spaces', 'pollinations-open']);
  assert.equal(r.spaces[0], 'Tongyi-MAI/Z-Image-Turbo');
  assert.ok(r.unlock.some((u) => u.role === 'photo' && u.env.includes('PEXELS_API_KEY')));
  assert.ok(r.unlock.some((u) => u.env.includes('GEMINI_API_KEY')));
  assert.ok(!JSON.stringify(r).includes('secret-together-key'));
});
