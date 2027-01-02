// One free model refusing ("payment required") must not take the rest of its keyless provider offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DI_TEST_PIN = '1';
process.env.DI_LEARNING = 'off';
process.env.DI_ALLOW_PRIVATE_PROVIDERS = '1';

const called: string[] = [];
globalThis.fetch = (async (u: string | URL, init?: RequestInit) => {
  if (String(u).includes('/models')) return new Response('no', { status: 500 });
  called.push(JSON.parse(String(init?.body)).model);
  return new Response('{"error":"payment required"}', { status: 402 });
}) as typeof fetch;

async function design(only: string) {
  const { POST } = await import('../app/api/generate/route');
  const res = await POST(new Request('http://localhost/api/generate', { method: 'POST', body: JSON.stringify({ brief: 'Post for a bakery', kind: 'social', keys: [], useFree: true, only }) }) as never);
  return [...(await res.text()).matchAll(/event: (\w+)\ndata: (.*)\n/g)].map((m) => ({ e: m[1], d: JSON.parse(m[2]) })).find((x) => x.e === 'done')?.d;
}

test('a refusal rests one keyless model, not its whole provider', async () => {
  await design('blockrun:nvidia/nemotron-3.5-lightning');
  const second = await design('blockrun:poolside/laguna-xs-2.1');
  assert.deepEqual(called, ['nvidia/nemotron-3.5-lightning', 'poolside/laguna-xs-2.1']);
  assert.equal(second.called, 1);
});

test('a model that is resting is reported as never called', async () => {
  const again = await design('blockrun:nvidia/nemotron-3.5-lightning');
  assert.equal(again.called, 0);
  assert.match(again.skipped, /resting/);
});
