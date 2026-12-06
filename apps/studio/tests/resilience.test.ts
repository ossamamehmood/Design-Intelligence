import { test } from 'node:test';
import assert from 'node:assert/strict';
import { breakerStates, reportFail, reportOk, waitFor } from '../lib/freePool';
import { generate, transient } from '../lib/client/stream';
import { providerById, type Candidate } from '../lib/providers';

const cand = (provider: string, model = 'm'): Candidate => ({ keyId: `house:${provider}:open`, provider: providerById(provider)!, key: '', baseUrl: providerById(provider)!.baseUrl, model, score: 50 });

test('circuit breaker: a provider that keeps failing rests, longer each time, and one success closes it', () => {
  const c = cand('blockrun', 'a');
  const other = cand('blockrun', 'b');
  const t = Date.now();
  reportFail(c, 'server', t);
  reportFail(c, 'network', t);
  assert.equal(waitFor(other, t), 0, 'two blips are not an outage');
  reportFail(c, 'server', t);
  assert.ok(waitFor(other, t) >= 29_000, 'the third trips it: every model on the provider rests');
  // After the rest, the next call is a probe. It fails: straight back to resting, for longer.
  reportFail(c, 'server', t + 31_000);
  assert.ok(waitFor(other, t + 31_000) >= 59_000);
  assert.equal(breakerStates(t + 31_000).find((b) => b.provider === 'blockrun')?.trips, 2);
  reportOk(other);
  assert.equal(waitFor(other, t + 31_000), 0, 'a success closes it');
  // Rate limits and bad keys are not outages: they never trip the provider breaker.
  for (let i = 0; i < 5; i++) reportFail(c, 'rate', t);
  for (let i = 0; i < 5; i++) reportFail(c, 'auth', t);
  assert.equal(waitFor(other, t), 0);
  // The visitor's own keys are never benched by DI's breaker.
  const own: Candidate = { ...c, keyId: 'k1' };
  for (let i = 0; i < 5; i++) reportFail(own, 'server', t);
  assert.equal(waitFor(own, t), 0);
});

const sse = (events: Array<[string, unknown]>, cut = false) => {
  const body = events.map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join('');
  return new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(body)); if (cut) c.error(new Error('reset')); else c.close(); } }), { headers: { 'content-type': 'text/event-stream' } });
};

const req = { mode: 'generate' as const, brief: 'x', kind: 'social', concept: 0, theme: 'auto' as const, keys: [], cooldown: {} };

async function run(replies: Array<() => Response | Promise<Response>>) {
  const real = globalThis.fetch;
  let n = 0;
  globalThis.fetch = (async () => {
    const r = replies[Math.min(n, replies.length - 1)];
    n++;
    return r();
  }) as typeof fetch;
  const seen: string[] = [];
  try {
    await generate(req, { done: (d) => seen.push(`done:${d.html}`), error: (m) => seen.push(`error:${m}`), retrying: (k) => seen.push(`retry:${k}`) });
  } finally {
    globalThis.fetch = real;
  }
  return { seen, calls: n };
}

test('the Studio starts again by itself when every model was busy, the stream was cut, or the server failed', async () => {
  const ok = () => sse([['plan', {}], ['done', { html: 'A' }]]);
  let r = await run([() => sse([['plan', {}], ['error', { message: 'Tried 9 models and none finished. The free models may be busy: try again in a minute.' }]]), ok]);
  assert.deepEqual(r.seen, ['retry:1', 'done:A']);
  r = await run([() => sse([['plan', {}], ['delta', { t: '<html' }]], true), ok]);
  assert.deepEqual(r.seen, ['retry:1', 'done:A'], 'a dropped connection is retried');
  r = await run([() => sse([['plan', {}]]), ok]);
  assert.deepEqual(r.seen, ['retry:1', 'done:A'], 'a stream that ends with no design is never left hanging');
  r = await run([() => new Response('{"error":"gateway"}', { status: 504 }), ok]);
  assert.deepEqual(r.seen, ['retry:1', 'done:A']);
});

test('the Studio does not retry what a retry cannot fix, and gives up after three tries', async () => {
  let r = await run([() => Response.json({ error: "You've used today's free designs." }, { status: 429 })]);
  assert.deepEqual(r.seen, ["error:You've used today's free designs."]);
  assert.equal(r.calls, 1);
  r = await run([() => Response.json({ error: 'A brief of up to 8000 characters is required.' }, { status: 400 })]);
  assert.equal(r.calls, 1);
  r = await run([() => sse([['error', { message: 'No model is available right now. Try again in a minute.' }]])]);
  assert.equal(r.calls, 3);
  assert.deepEqual(r.seen, ['retry:1', 'retry:2', 'error:No model is available right now. Try again in a minute.']);
  assert.ok(transient('The connection dropped mid-design. Try again.'));
  assert.ok(!transient("You've used today's free designs."));
});
