import { test } from 'node:test';
import assert from 'node:assert/strict';
import { framesAllowed } from '../lib/liveSites';

const h = (o: Record<string, string>) => new Headers(o);
test('a live site shows running only when its headers let DI frame it', () => {
  assert.equal(framesAllowed(h({})), true, 'no framing rules');
  assert.equal(framesAllowed(h({ 'x-frame-options': 'DENY' })), false);
  assert.equal(framesAllowed(h({ 'x-frame-options': 'SAMEORIGIN' })), false);
  assert.equal(framesAllowed(h({ 'content-security-policy': "default-src 'self'; frame-ancestors 'none'" })), false);
  assert.equal(framesAllowed(h({ 'content-security-policy': "frame-ancestors 'self' https://di-studio.vercel.app" })), true);
  assert.equal(framesAllowed(h({ 'content-security-policy': 'frame-ancestors *' })), true);
  assert.equal(framesAllowed(h({ 'content-security-policy': "frame-ancestors 'self' https://other.example" })), false);
});
