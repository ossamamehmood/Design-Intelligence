import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PROVIDERS } from '../lib/providers';

const byId = (id: string) => PROVIDERS.find((p) => p.id === id)!;

test('new keyless services need no key and only offer free models', () => {
  for (const id of ['vlmrun', 'flm', 'grexlabs']) assert.equal(byId(id).keyless, true, id);
  assert.equal(byId('grexlabs').freeOnly!('openai/gpt-4o', {}), false);
  assert.equal(byId('grexlabs').freeOnly!('deepseek/deepseek-v4:free', {}), true);
  assert.equal(byId('vlmrun').freeOnly!('qwen/qwen3.8-27b', {}), true);
  assert.equal(byId('vlmrun').freeOnly!('openai/gpt-5.5', {}), false);
});

test('every keyless service is named on the privacy page', () => {
  const page = readFileSync(new URL('../app/privacy/page.tsx', import.meta.url), 'utf8').toLowerCase();
  for (const p of PROVIDERS.filter((x) => x.keyless)) {
    const word = p.name.toLowerCase().split(/[ .]/)[0];
    assert.ok(page.includes(word === 'chat' ? 'ch.at' : word), p.id);
  }
});
