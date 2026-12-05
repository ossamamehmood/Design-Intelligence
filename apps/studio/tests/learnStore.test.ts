import test from 'node:test';
import assert from 'node:assert/strict';
import { storeEvents } from '../lib/learnStore';

test('the learning store turns off Vercel builds on its branch once, then stores events', async () => {
  const calls: Array<{ method: string; url: string; body?: { content?: string; branch?: string } }> = [];
  const realFetch = globalThis.fetch;
  const saved = process.env.DI_LEARN_GITHUB_TOKEN;
  process.env.DI_LEARN_GITHUB_TOKEN = 'test';
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ method: init?.method ?? 'GET', url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (url.includes('vercel.json') && !init?.method) return new Response('{}', { status: 404 });
    return new Response('{}', { status: 201 });
  }) as typeof fetch;
  try {
    const ev = [{ kind: 'run' }] as unknown as Parameters<typeof storeEvents>[0];
    assert.equal(await storeEvents(ev), true);
    assert.equal(await storeEvents(ev), true);
    const config = calls.filter((c) => c.method === 'PUT' && c.url.endsWith('/contents/apps/studio/vercel.json'));
    assert.equal(config.length, 1);
    assert.equal(config[0].body?.branch, 'di-learning');
    assert.deepEqual(JSON.parse(Buffer.from(config[0].body!.content!, 'base64').toString()), { git: { deploymentEnabled: false } });
    assert.equal(calls.filter((c) => c.method === 'PUT' && c.url.includes('/contents/events/')).length, 2);
    assert.equal(calls.filter((c) => c.method === 'GET').length, 1);
  } finally {
    globalThis.fetch = realFetch;
    if (saved === undefined) delete process.env.DI_LEARN_GITHUB_TOKEN;
    else process.env.DI_LEARN_GITHUB_TOKEN = saved;
  }
});
