// Paid API keys are write-only: sealed by the server, shown as ***abc, opened only by the server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sealKey, unsealKey, keyTail } from '../lib/keySeal';
import { buildCandidates } from '../lib/providers';

const KEY = 'sk-ant-api03-EXAMPLEexampleEXAMPLE-xyz';

test('a sealed key opens only on the server, and hides the key', () => {
  const s = sealKey(KEY);
  assert.ok(s.startsWith('dik1.'));
  assert.ok(!s.includes('EXAMPLE') && !s.includes('xyz'));
  assert.notEqual(sealKey(KEY), s, 'each seal is different');
  assert.equal(unsealKey(s), KEY);
  assert.equal(keyTail(KEY), 'xyz');
});

test('a changed or foreign sealed key does not open', () => {
  const s = sealKey(KEY);
  const at = s.length - 3;
  const flipped = s.slice(0, at) + (s[at] === 'A' ? 'B' : 'A') + s.slice(at + 1);
  assert.notEqual(flipped, s);
  assert.equal(unsealKey(flipped), null);
  assert.equal(unsealKey('dik1.' + Buffer.from('nope').toString('base64url')), null);
  assert.equal(unsealKey(KEY), null);
  assert.equal(unsealKey(undefined), null);
});

test('designs use a sealed key without the browser ever holding it', () => {
  const c = buildCandidates([{ id: 'k1', key: '', sealed: sealKey(KEY), tail: 'xyz', provider: 'anthropic' }]);
  assert.ok(c.length > 0);
  assert.equal(c[0].key, KEY);
  assert.equal(buildCandidates([{ id: 'k2', key: '', sealed: 'dik1.broken', provider: 'anthropic' }]).length, 0);
});
