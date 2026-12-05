import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageScale, textBox } from '../lib/client/pptx';

test('a 1920x1080 slide maps to a 13.333 x 7.5 inch PowerPoint slide', () => {
  const s = pageScale(1920, 1080);
  assert.ok(Math.abs(1920 * s - 13.333) < 0.001);
  assert.ok(Math.abs(1080 * s - 7.5) < 0.001);
  // A very tall page stays inside PowerPoint's 56 inch limit.
  assert.ok(9000 * pageScale(1440, 9000) <= 56.0001);
});

test('text boxes sit so the first baseline lands where the browser drew it', () => {
  const op = { k: 't' as const, s: 0, n: 'h1', x: 160, b: 300, rows: ['Coffee roasted the', 'morning it ships'], w: 900, f: 'Georgia', wt: 700, it: false, sz: 100, lh: 120, ls: 0, c: [0, 0, 0, 1] as [number, number, number, number], al: 'left' as const, u: false, o: 1 };
  const box = textBox(op);
  assert.equal(box.x, 160);
  assert.equal(box.y, 300 - 10 - 80);
  assert.equal(box.h, 240);
  assert.ok(box.w > 900);
  const centred = textBox({ ...op, al: 'center', x: 960 });
  assert.ok(Math.abs(centred.x + centred.w / 2 - 960) < 0.001);
});
