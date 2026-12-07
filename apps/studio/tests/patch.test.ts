// Refines that answer with edit blocks instead of a whole new page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyPatches, isPatchReply } from '../lib/patch';
import { refinePrompt } from '../lib/prompt';

const PAGE = '<!DOCTYPE html><html><head></head><body>\n  <h1 class="hero">Old title</h1>\n  <p>Keep me</p>\n</body></html>';

test('an exact block is applied and the rest is kept', () => {
  const r = applyPatches(PAGE, '<<<<<<< SEARCH\n  <h1 class="hero">Old title</h1>\n=======\n  <h1 class="hero">New title</h1>\n>>>>>>> REPLACE');
  assert.ok(r);
  assert.equal(r.applied, 1);
  assert.ok(r.html.includes('New title') && r.html.includes('Keep me') && !r.html.includes('Old title'));
});

test('a re-indented block still matches; a missing one is counted as failed', () => {
  const reply = 'Sure!\n<<<<<<< SEARCH\n<h1 class="hero">Old title</h1>\n    <p>Keep me</p>\n=======\n<h1 class="hero">T</h1><p>Kept</p>\n>>>>>>> REPLACE\n<<<<<<< SEARCH\n<footer>nope</footer>\n=======\n<footer>x</footer>\n>>>>>>> REPLACE';
  const r = applyPatches(PAGE, reply);
  assert.ok(r);
  assert.equal(r.applied, 1);
  assert.equal(r.failed, 1);
  assert.ok(r.html.includes('<h1 class="hero">T</h1><p>Kept</p>'));
});

test('a whole document is not a patch reply', () => {
  assert.equal(isPatchReply(PAGE), false);
  assert.equal(applyPatches(PAGE, PAGE), null);
  assert.equal(isPatchReply('<<<<<<< SEARCH\n<h1>'), true);
});

test('only large pages are refined with edit blocks', () => {
  assert.match(refinePrompt(PAGE + 'x'.repeat(7000), 'bigger title'), /SEARCH/);
  assert.match(refinePrompt(PAGE, 'bigger title'), /complete updated HTML document only/);
});
