import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PROVIDERS } from '../lib/providers';

const byId = (id: string) => PROVIDERS.find((p) => p.id === id)!;

test('the community service needs no key', () => {
  assert.equal(byId('flm').keyless, true);
  assert.equal(byId('flm').community, true);
});

test('every keyless service is named on the privacy page', () => {
  const page = readFileSync(new URL('../app/privacy/page.tsx', import.meta.url), 'utf8').toLowerCase();
  for (const p of PROVIDERS.filter((x) => x.keyless)) {
    const word = p.name.toLowerCase().split(/[ .]/)[0];
    assert.ok(page.includes(word === 'chat' ? 'ch.at' : word), p.id);
  }
});
