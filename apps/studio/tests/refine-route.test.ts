// The whole refine path against a local provider: edits land, the theme stays, a rewrite is refused.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { DESIGN, startMock, type MockServer } from './mock-provider';

process.env.DI_LEARNING = 'off';
process.env.DI_FREE_KEYLESS = 'off';
process.env.DI_TEST_PIN = '1';

let mock: MockServer;
before(async () => {
  mock = await startMock();
});
after(async () => {
  await mock.close();
});

const THEME = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces"><style id="di-tokens">:root{--color-accent:#123456}</style>';
const PAGE = DESIGN.replace('<!-- DI:TOKENS -->', THEME);

async function refine(models: string[]) {
  const { POST } = await import('../app/api/generate/route');
  const keys = models.map((m, i) => ({ id: `r${i}`, provider: 'custom', baseUrl: mock.url, key: 'test', pinnedModel: m }));
  const res = await POST(new Request('http://localhost/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'refine', brief: 'Landing page for Brewlab', kind: 'landing', html: PAGE, instruction: 'change the headline', content: { agent: true }, keys, useFree: false }) }));
  const text = await res.text();
  return [...text.matchAll(/event: (\w+)\ndata: (.*)\n/g)].map((m) => ({ e: m[1], d: JSON.parse(m[2]) })).find((x) => x.e === 'done')?.d;
}

test('an edit changes what was asked and nothing else', async () => {
  const d = await refine(['edit']);
  assert.ok(d.html.includes('Konga, roasted this week'));
  assert.ok(d.html.includes('--color-accent:#123456'), 'the page keeps its theme');
  assert.ok(d.html.includes('Ripe stone fruit'));
});

test('a model that rewrites the page is skipped for one that edits it', async () => {
  const d = await refine(['rewrite', 'edit']);
  assert.equal(d.model, 'edit');
  assert.ok(!d.html.includes('Acme Cloud'));
});
