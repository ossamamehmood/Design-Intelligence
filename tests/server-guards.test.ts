import test from 'node:test';
import assert from 'node:assert/strict';
import { AuthThrottle, FILES_CSP, hostAllowed, hostName, isJson, originAllowed, readProduceBody } from '../src/serverGuards.js';

test('without a token only loopback hosts (and listed ones) are served: DNS rebinding gets a refusal', () => {
  const o = { token: false, extra: [] as string[] };
  assert.ok(hostAllowed('localhost:7777', o));
  assert.ok(hostAllowed('127.0.0.1:7777', o));
  assert.ok(hostAllowed('[::1]:7777', o));
  assert.ok(!hostAllowed('attacker.example:7777', o));
  assert.ok(!hostAllowed(undefined, o));
  assert.ok(hostAllowed('di.mytunnel.dev', { token: false, extra: ['di.mytunnel.dev'] }));
  assert.ok(hostAllowed('anything.dev', { token: true, extra: [] }));
  assert.equal(hostName('[::1]:80'), '[::1]');
});

test('another site cannot call the server from a browser; the server\'s own page and non-browser clients can', () => {
  assert.ok(originAllowed(undefined, 'localhost:7777', []));
  assert.ok(originAllowed('http://localhost:7777', 'localhost:7777', []));
  assert.ok(originAllowed('https://di.tunnel.dev', 'di.tunnel.dev', []));
  assert.ok(!originAllowed('https://evil.example', 'localhost:7777', []));
  assert.ok(!originAllowed('null', 'localhost:7777', []));
  assert.ok(!originAllowed('not a url', 'localhost:7777', []));
  assert.ok(originAllowed('https://app.mine.dev', 'localhost:7777', ['https://app.mine.dev']));
});

test('POST bodies must be declared JSON, which a cross-site page cannot send without a preflight', () => {
  assert.ok(isJson('application/json'));
  assert.ok(isJson('application/json; charset=utf-8'));
  assert.ok(!isJson('text/plain'));
  assert.ok(!isJson(undefined));
});

test('repeated wrong tokens from one address are slowed down, others are not affected', () => {
  const t = new AuthThrottle(3, 1000);
  for (let i = 0; i < 3; i++) t.fail('a', 0);
  assert.ok(t.blocked('a', 10));
  assert.ok(!t.blocked('b', 10));
  assert.ok(!t.blocked('a', 2000));
});

test('deliverables are served in a sandbox (opaque origin) and /api/produce bodies are validated', () => {
  assert.match(FILES_CSP, /^sandbox allow-scripts/);
  assert.doesNotMatch(FILES_CSP, /allow-same-origin/);
  assert.equal(readProduceBody('{nope'), null);
  assert.equal(readProduceBody('{"workflow":"rm -rf"}'), null);
  assert.equal(readProduceBody('{"title":5}'), null);
  assert.equal(readProduceBody('[]'), null);
  assert.deepEqual(readProduceBody('{"workflow":"brand-identity","title":"X"}'), { workflow: 'brand-identity', title: 'X', description: 'Design deliverable' });
  assert.equal(readProduceBody('')?.workflow, 'saas-product');
});
