import { test } from 'node:test';
import assert from 'node:assert/strict';
import { directorPrompt, readDirection, needsDirection, directionBlock } from '../lib/director';

const good = `<think>hmm</think>Sure! AUDIENCE: owners of small agencies who hate bookkeeping
BIG IDEA: the month closes itself
SIGNATURE MOMENT: a live ledger that balances as you scroll
SECTIONS:
1. Hero with the ledger
2. Plans compared side by side
3. What each plan includes
HEADLINES: Close the month by Friday / Books that keep themselves
DETAILS: hover states on rows, sticky plan header, tabular numbers, reduced-motion safe reveals`;

test('a director reply is read from its first label, thinking and preamble dropped', () => {
  const t = readDirection(good)!;
  assert.ok(t.startsWith('AUDIENCE:'));
  assert.ok(!t.includes('think'));
});

test('a reply without the plan labels is ignored', () => {
  assert.equal(readDirection('Here is a lovely design idea for you.'), null);
  assert.equal(readDirection('AUDIENCE: x\n'.repeat(30)), null);
});

test('only short briefs get a director, and grounded formats keep facts to the brief', () => {
  assert.ok(needsDirection('Pricing page for Tidewell'));
  assert.ok(!needsDirection('x'.repeat(700)));
  assert.ok(!needsDirection('   '));
  assert.ok(!needsDirection('Jazz night poster', 'poster'));
  const p = directorPrompt('landing', 'Pricing page for Tidewell', { grounded: true });
  assert.match(p.system, /Never add a price/);
  assert.match(p.system, /SECTIONS:/);
  assert.match(directorPrompt('poster', 'Jazz night', { grounded: true }).system, /COMPOSITION:/);
  assert.match(directionBlock('AUDIENCE: a'), /Never print these notes/);
});

test('a model measured weak at pages starts lower for pages only', async () => {
  const { rankModel } = await import('../lib/modelRank');
  assert.ok(rankModel('chat-at', 'default', 'landing').prior < rankModel('chat-at', 'default', 'poster').prior);
});
