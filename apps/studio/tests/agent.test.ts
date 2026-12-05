/**
 * DI's agent engine: the model designs the whole page from a DESIGN.md reference and the skills, and DI wraps the
 * result (tokens and theme, safety net, generated photos), checks it for invented facts and can swap its theme.
 * Run: npm test (in apps/studio). No network.
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { startMock, type MockServer } from './mock-provider';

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

async function run(models: string[], extra: Record<string, unknown> = {}) {
  const { POST } = await import('../app/api/generate/route');
  const keys = models.map((m, i) => ({ id: `a${i}`, provider: 'custom', baseUrl: mock.url, key: 'test', pinnedModel: m }));
  const res = await POST(new Request('http://localhost/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ brief: 'Landing page for Brewlab, a specialty coffee roaster in Lahore', kind: 'landing', keys, useFree: false, ...extra }) }));
  const text = await res.text();
  const events = [...text.matchAll(/event: (\w+)\ndata: (.*)\n/g)].map((m) => ({ e: m[1], d: JSON.parse(m[2]) }));
  return { events, done: events.find((x) => x.e === 'done')?.d };
}

describe('agent generation', () => {
  test('the model designs the page by default; DI adds tokens, theme, safety net and a reference', async () => {
    const r = await run(['html']);
    assert.ok(r.done, 'done');
    assert.equal(r.done.composed, undefined);
    assert.ok(!r.events.some((x) => x.e === 'draft'), 'no template draft');
    assert.deepEqual(r.done.content, { agent: true });
    assert.ok(r.done.html.includes('id="di-tokens"') && r.done.html.includes('--fill-accent'), 'tokens and theme layer');
    assert.ok(r.done.html.includes('data-di-safe'), 'safety net');
    assert.ok(r.done.reference?.name, 'designed from a DESIGN.md reference');
  });

  test('when every model fails, DI still delivers a composed design, marked as such', async () => {
    const r = await run(['rate', 'quota'], { kind: 'social' });
    assert.ok(r.done, 'done');
    assert.equal(r.done.composed, true);
    assert.match(r.done.model, /composer/);
  });

  test('the system prompt carries the reference, the anti-template brief and the photo contract', async () => {
    const { buildSystemPrompt, kindById } = await import('../lib/prompt');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    const { pickReference } = await import('../lib/refs');
    const brief = 'Ledgerly, an AI bookkeeping app for freelancers';
    const plan = planDesign(brief);
    const ref = pickReference(brief, plan, plan.concepts[0], 0);
    assert.ok(ref && !ref.named);
    const sys = buildSystemPrompt(plan, plan.concepts[0], kindById('landing'), {}, ref);
    assert.match(sys, /DESIGN REFERENCE/);
    assert.match(sys, /DON'T TEMPLATE IT/);
    assert.match(sys, /data-di-photo/);
  });
});

describe('references', () => {
  test('a reference named in the brief is used for its look, never for its name', async () => {
    const { namedReference, pickReference, referenceBlock, REFS } = await import('../lib/refs');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    assert.ok(REFS.length > 100);
    assert.equal(namedReference('A landing page for my tea shop, styled like Stripe')?.name.toLowerCase().includes('stripe'), true);
    assert.equal(namedReference('A checkout page that takes Stripe payments'), undefined);
    const brief = 'Portfolio for a photographer, Linear style';
    const plan = planDesign(brief);
    const r = pickReference(brief, plan, plan.concepts[0]);
    assert.equal(r?.named, true);
    assert.match(referenceBlock(r!.card, true), /never use .*name/);
  });
});

describe('agent output', () => {
  test('photos become generated images with a loader; a second pass changes nothing', async () => {
    const { withPhotos } = await import('../lib/prompt');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    const c = planDesign('Fernhouse plant shop').concepts[0];
    const page = '<html><head></head><body><img data-di-photo="a monstera on a windowsill, soft light" alt="Monstera" width="800" height="600"></body></html>';
    const once = withPhotos(page, c);
    assert.match(once, /data-di-src="[^"]+"/);
    assert.equal((once.match(/data-di-src=/g) ?? []).length, 1);
    assert.equal(withPhotos(once, c), once);
  });

  test('published pieces flag dates, prices and phone numbers the brief never gave', async () => {
    const { inventedFacts } = await import('../lib/prompt');
    const html = '<h1>The lineup</h1><p>13–15 March 2026 · Tickets Rs 4,500 · call 0300 1234567</p><p>Day 01</p>';
    const found = inventedFacts(html, 'Harbour Lights, a music festival in Karachi');
    assert.ok(found.some((f) => /March/.test(f)) && found.some((f) => /4,500/.test(f)) && found.some((f) => /0300/.test(f)), found.join(' | '));
    assert.deepEqual(inventedFacts('<p>Tickets Rs 4,500</p>', 'Harbour Lights, tickets Rs 4,500'), []);
  });

  test('a refine sends the model its own design; a theme change swaps tokens and keeps photos', async () => {
    const { finishAgentHtml, forModel, injectTokens, retheme } = await import('../lib/prompt');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    const plan = planDesign('Brewlab coffee roaster');
    const [a, b] = plan.concepts;
    const page = '<!DOCTYPE html><html><head><!-- DI:TOKENS --></head><body><h1>Brewlab</h1><img data-di-photo="coffee beans" alt="" width="600" height="400"></body></html>';
    const done = finishAgentHtml(injectTokens(page, a), a);
    const model = forModel(done);
    assert.ok(model.includes('<!-- DI:TOKENS -->') && !model.includes('di-tokens') && !model.includes('data-di-safe') && !model.includes('data-di-src'));
    const src = done.match(/data-di-src="([^"]+)"/)![1];
    const next = retheme(done, b);
    assert.ok(next.includes(b.css.slice(0, 200)), 'new tokens');
    assert.ok(!next.includes(a.css.slice(0, 200)) || a.css.slice(0, 200) === b.css.slice(0, 200), 'old tokens gone');
    assert.ok(next.includes(src), 'photo kept');
    assert.equal((next.match(/data-di-safe/g) ?? []).length, 1);
  });
});
