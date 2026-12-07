import test from 'node:test';
import assert from 'node:assert/strict';
import { isPrivateIp, publicShape, publicUrl, providerUrlOk, publicLookup, guardedFetch } from '../lib/netGuard';

test('private and special addresses are never public', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:169.254.169.254'])
    assert.equal(isPrivateIp(ip), true, ip);
  for (const ip of ['8.8.8.8', '1.1.1.1', '2606:4700:4700::1111']) assert.equal(isPrivateIp(ip), false, ip);
});

test('URL shapes that reach private networks are refused', () => {
  for (const u of ['http://localhost:11434/v1', 'http://169.254.169.254/latest/meta-data', 'https://10.0.0.5/x', 'https://user:pw@example.com', 'https://example.com:8443/', 'file:///etc/passwd', 'http://printer.local/', 'https://[::1]/', 'gopher://example.com'])
    assert.equal(publicShape(u), null, u);
  assert.ok(publicShape('https://api.example.com/v1'));
  assert.equal(publicShape('http://api.example.com/v1', { httpsOnly: true }), null);
});

test('custom model endpoints on private addresses are refused in production', async () => {
  const env = process.env.NODE_ENV, allow = process.env.DI_ALLOW_PRIVATE_PROVIDERS;
  (process.env as Record<string, string>).NODE_ENV = 'production';
  delete process.env.DI_ALLOW_PRIVATE_PROVIDERS;
  try {
    assert.equal(await providerUrlOk('http://localhost:11434/v1'), false);
    assert.equal(await providerUrlOk('http://169.254.169.254/v1'), false);
    assert.equal(await publicUrl('https://127.0.0.1/'), null);
    process.env.DI_ALLOW_PRIVATE_PROVIDERS = '1';
    assert.equal(await providerUrlOk('http://localhost:11434/v1'), true);
  } finally {
    if (allow === undefined) delete process.env.DI_ALLOW_PRIVATE_PROVIDERS; else process.env.DI_ALLOW_PRIVATE_PROVIDERS = allow;
    (process.env as Record<string, string>).NODE_ENV = env as string;
  }
});

test('the connection lookup refuses private answers, so a rebinding DNS server cannot slip past the check', async () => {
  const one = await new Promise<{ err: unknown }>((r) => publicLookup('localhost', {}, (err) => r({ err })));
  assert.match(String((one.err as Error)?.message), /private address/);
  const all = await new Promise<{ err: unknown; v: unknown }>((r) => publicLookup('localhost', { all: true }, (err, v) => r({ err, v })));
  assert.ok(all.err);
  assert.deepEqual(all.v, []);
});

test('guarded fetches are HTTPS-only by default', async () => {
  await assert.rejects(guardedFetch(new URL('http://example.com/')), /not a public address/);
});

test('a flood of new addresses cannot reset the rate limit for one that is over it', async () => {
  const { limiter } = await import('../lib/rateLimit');
  const allow = limiter(2, 60_000, 50);
  assert.ok(allow('a') && allow('a'));
  assert.equal(allow('a'), false);
  for (let i = 0; i < 500; i++) allow('x' + i);
  assert.equal(allow('a'), false);
});
