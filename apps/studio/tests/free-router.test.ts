/**
 * DI Studio's model routing under failure: the real /api/generate handler against a mock provider that fails on
 * demand, plus the task-aware ranking of free models, the quality gate and the learning signal.
 * Run: npm test (in apps/studio). No network: the keyless pool is switched off and learning is off.
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { bigDesign, DESIGN, startMock, type MockServer } from './mock-provider';

process.env.DI_LEARNING = 'off';
process.env.DI_FREE_KEYLESS = 'off';
process.env.DI_TEST_PIN = '1';
process.env.DI_STALL_MS = '1500';
process.env.DI_FIRST_TOKEN_MS = '3000';

let mock: MockServer;
before(async () => {
  mock = await startMock();
});
after(async () => {
  await mock.close();
});

/** Calls the real route with one custom key per model, in this order (pinned, so the order is kept). */
async function run(models: string[], extra: Record<string, unknown> = {}) {
  const { POST } = await import('../app/api/generate/route');
  const keys = models.map((m, i) => ({ id: `k${i}`, provider: 'custom', baseUrl: mock.url, key: 'test', pinnedModel: m }));
  const res = await POST(new Request('http://localhost/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ brief: 'Instagram post for Brewlab coffee', kind: 'social', keys, useFree: false, engine: 'freeform', ...extra }) }));
  const text = await res.text();
  const events = [...text.matchAll(/event: (\w+)\ndata: (.*)\n/g)].map((m) => ({ e: m[1], d: JSON.parse(m[2]) }));
  return { status: res.status, events, done: events.find((x) => x.e === 'done')?.d, rotations: events.filter((x) => x.e === 'rotate').map((x) => x.d) };
}

describe('rotation and fallback', () => {
  test('a working model delivers a scored design', async () => {
    const r = await run(['ok']);
    assert.ok(r.done, 'done event');
    assert.match(r.done.html, /<\/html>/);
    assert.ok(r.done.html.includes('id="di-tokens"'), 'design system injected');
    assert.ok(r.done.quality >= 60, `quality ${r.done.quality}`);
  });

  test('rate limit → next model, with the retry time read from the error body', async () => {
    const r = await run(['rate', 'ok']);
    assert.equal(r.rotations[0].kind, 'rate');
    assert.equal(r.rotations[0].cooldownMs, 30_000);
    assert.equal(r.done.model, 'ok');
  });

  test('out of credit → next model, cooled for hours', async () => {
    const r = await run(['quota', 'ok']);
    assert.equal(r.rotations[0].kind, 'quota');
    assert.ok(r.rotations[0].cooldownMs >= 3600_000);
    assert.equal(r.done.model, 'ok');
  });

  test('a model that goes silent is abandoned and the next one delivers', async () => {
    const t = Date.now();
    const r = await run(['stall', 'ok']);
    assert.equal(r.rotations[0].kind, 'server');
    assert.match(r.rotations[0].message, /too long/);
    assert.equal(r.done.model, 'ok');
    assert.ok(Date.now() - t < 15_000, 'watchdog fired quickly');
  });

  test('a reply cut at the output cap is continued by the same model and stitched', async () => {
    const r = await run(['cut']);
    assert.equal(r.done.model, 'cut');
    assert.equal(r.done.calls, 2);
    assert.equal(r.done.chars, bigDesign(9000).length, 'no lost or repeated characters');
  });

  test('a model that dies mid-design hands its work to the next model, which finishes it', async () => {
    const r = await run(['die', 'relay-finisher']);
    assert.equal(r.rotations[0].keep, true, 'partial design kept');
    assert.equal(r.done.model, 'relay-finisher');
    assert.equal(r.done.chars, bigDesign(9000).length);
    assert.ok(mock.calls.some((c) => c.model === 'relay-finisher' && c.continuation), 'finisher was asked to continue');
  });

  test('a model that only thinks is abandoned', async () => {
    const r = await run(['think', 'ok']);
    assert.equal(r.rotations[0].kind, 'model');
    assert.equal(r.done.model, 'ok');
  });

  test('junk output fails the quality gate and the next model is used', async () => {
    const r = await run(['junk', 'ok']);
    assert.match(r.rotations[0].message, /Low quality/);
    assert.equal(r.done.model, 'ok');
  });

  test('junk is still delivered when nothing better is left', async () => {
    const r = await run(['junk']);
    assert.ok(r.done);
    assert.ok(r.done.quality < 35);
  });

  test('everything failing ends with a clear error, not a hang', async () => {
    const r = await run(['rate', 'quota']);
    assert.ok(!r.done);
    assert.ok(r.events.some((x) => x.e === 'error'));
  });

  test('a visitor-preferred model goes first', async () => {
    const r = await run(['ok', 'long'], { prefer: 'custom:long' });
    assert.equal(r.done.model, 'long');
  });
});

describe('reasoning switch', () => {
  test('models that insist on reasoning are retried without the switch, and remembered', async () => {
    const { streamChat } = await import('../lib/llm');
    const { providerById } = await import('../lib/providers');
    const p = { ...providerById('custom')!, id: 'mockthink', noThink: { reasoning: { enabled: false } } };
    const c = { keyId: 'x', provider: p, key: 't', baseUrl: mock.url, model: 'mustthink', score: 1 };
    let out = '';
    for await (const t of streamChat(c, 'sys', [{ role: 'user', content: 'go' }])) out += t;
    assert.equal(out, DESIGN);
    const mine = mock.calls.filter((x) => x.model === 'mustthink');
    assert.deepEqual(mine.map((x) => x.noThink), [true, false]);
    out = '';
    for await (const t of streamChat(c, 'sys', [{ role: 'user', content: 'go' }])) out += t;
    assert.equal(mock.calls.filter((x) => x.model === 'mustthink').at(-1)!.noThink, false, 'remembered: no switch next time');
  });
});

describe('choosing free models for the job', () => {
  test('long jobs avoid models too slow or too capped to finish; short jobs take the best writer', async () => {
    const { fitScore } = await import('../lib/freePool');
    const { providerById } = await import('../lib/providers');
    const kilo = providerById('kilo')!;
    const pol = providerById('pollinations-open')!;
    const long = { kind: 'landing', mode: 'generate' as const, promptChars: 9000, expectChars: 30000, budgetMs: 285_000 };
    const short = { ...long, kind: 'social', expectChars: 8000 };
    // Pollinations' anonymous tier writes 1,500 tokens per call and allows one call per 15 s.
    assert.ok(fitScore(pol, 'openai-fast', long) < fitScore(pol, 'openai-fast', short), 'capped provider ranks lower for long pages');
    assert.ok(fitScore(kilo, 'nvidia/nemotron-3.5-super-vl:free', long) > fitScore(pol, 'openai-fast', long));
  });

  test('composer content that must fit one reply puts capped models behind those that fit', async () => {
    const { fitScore } = await import('../lib/freePool');
    const { providerById } = await import('../lib/providers');
    const kilo = providerById('kilo')!;
    const pol = providerById('pollinations-open')!;
    // A deck's content JSON (about 6,500 characters); decks aren't measured per format, so only the cap decides.
    const landing = { kind: 'deck', mode: 'generate' as const, promptChars: 6000, expectChars: 6500, budgetMs: 60_000, oneCall: true };
    const social = { ...landing, kind: 'social', expectChars: 1100 };
    // 1,500 tokens is about 4,800 characters: that does not fit.
    assert.equal(fitScore(pol, 'openai-fast', { ...landing, oneCall: false }) - fitScore(pol, 'openai-fast', landing), 30);
    assert.equal(fitScore(pol, 'openai-fast', { ...social, oneCall: false }), fitScore(pol, 'openai-fast', social), 'short formats unaffected');
    assert.ok(fitScore(kilo, 'nvidia/nemotron-3.5-super-vl:free', landing) > fitScore(pol, 'openai-fast', landing) + 20);
  });

  test('a model that passed posts but failed landing pages is kept for posts only', async () => {
    const { fitScore, useCatalog } = await import('../lib/freePool');
    const base = (await import('../lib/free-models.json')).default as { models: Record<string, unknown> };
    const { providerById } = await import('../lib/providers');
    const ovh = providerById('ovh')!;
    useCatalog({ updatedAt: '2099-01-01', models: { ...(base.models as Record<string, never>), 'ovh:test-27b': { ok: true, quality: 75, kinds: { social: { quality: 75, seconds: 6 }, landing: { error: 'no content from the model (DI fallback used): model: The model gave no reply for too long.' } } }, 'ovh:busy-27b': { ok: true, quality: 75, kinds: { social: { quality: 75 }, landing: { error: 'rate: 429: slow down' } } } } as never });
    const task = { kind: 'landing', mode: 'generate' as const, promptChars: 6000, expectChars: 9000, budgetMs: 60_000, oneCall: true };
    assert.equal(fitScore(ovh, 'test-27b', task), -1);
    assert.ok(fitScore(ovh, 'test-27b', { ...task, kind: 'social', expectChars: 1100 }) > 0);
    assert.ok(fitScore(ovh, 'busy-27b', task) > 0, 'a rate limit is not held against the model');
  });

  test('refines skip models whose context cannot hold the design', async () => {
    const { fitScore } = await import('../lib/freePool');
    const { providerById } = await import('../lib/providers');
    const task = { kind: 'landing', mode: 'refine' as const, promptChars: 90_000, expectChars: 40_000, budgetMs: 285_000 };
    assert.equal(fitScore(providerById('ovh')!, 'some-model', task, 32_000), -1);
    assert.ok(fitScore(providerById('ovh')!, 'some-model', task, 262_000) > -1);
  });

  test('a rewrite too big to finish in time sinks to the bottom', async () => {
    const { fitScore } = await import('../lib/freePool');
    const { providerById } = await import('../lib/providers');
    const ok = { kind: 'landing', mode: 'refine' as const, promptChars: 40_000, expectChars: 30_000, budgetMs: 285_000 };
    assert.ok(fitScore(providerById('ovh')!, 'm', { ...ok, expectChars: 150_000 }, 262_000) < fitScore(providerById('ovh')!, 'm', ok, 262_000) - 30);
  });
});

describe('quality and learning', () => {
  test('the server score separates a real design from junk', async () => {
    const { scoreDesign } = await import('../lib/quality');
    assert.ok(scoreDesign(DESIGN, 'social').score >= 70);
    assert.ok(scoreDesign('<html><body>lorem ipsum 🚀</body>', 'social').score < 35);
  });

  test('learned quality per job moves a model up or down', async () => {
    const { aggregate, modelBonus } = await import('../lib/engine/learning');
    const ev = (model: string, qa: number) => ({ v: 1, ts: new Date().toISOString(), source: 'server', kind: 'model', model, outcome: 'ok', job: 'landing', qa, ms: 1000 });
    const m = aggregate([...Array.from({ length: 8 }, () => ev('kilo:good', 92)), ...Array.from({ length: 8 }, () => ev('kilo:weak', 40))]);
    assert.ok(modelBonus(m, 'kilo:good', 'landing') > 0);
    assert.ok(modelBonus(m, 'kilo:weak', 'landing') < 0);
    assert.ok(modelBonus(m, 'kilo:good', 'landing') > modelBonus(m, 'kilo:weak', 'landing'));
  });
});
