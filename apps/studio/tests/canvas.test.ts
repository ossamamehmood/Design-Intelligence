// Campaign mode and the wireframe view: pure helpers, no browser needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS, layout, pinned } from '../lib/campaign';
import { wireframe } from '../lib/wireframe';
import { KINDS } from '../lib/prompt';

test('every preset names real formats, and the lead sets the direction for the rest', () => {
  const ids = new Set(KINDS.map((k) => k.id));
  for (const p of PRESETS) for (const k of p.kinds) assert.ok(ids.has(k), `${p.id}: ${k}`);
  const pin = pinned({ mode: 'dark', fontPairingId: 'swiss-inter', palette: { accent: '#3163C4' } });
  assert.deepEqual(pin, { theme: 'dark', brandColor: '#3163C4', style: { mode: 'dark', accent: '#3163C4', font: 'swiss-inter' } });
  assert.equal(pinned({ mode: 'light', fontPairingId: '', palette: { accent: 'blue' } }).brandColor, undefined);
});

test('the canvas lays frames in rows without overlap', () => {
  const items = [1080, 1080, 1440, 1280, 1200, 1440].map((w, i) => ({ id: String(i), w, h: 600 + i * 100 }));
  const out = layout(items, 4200, 120);
  for (const a of out) for (const b of out) if (a !== b) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.id} overlaps ${b.id}`);
  assert.ok(out.every((o) => o.x + o.w <= 4200));
});

test('wireframe view adds one structure-only stylesheet and leaves the design alone', () => {
  const html = '<!doctype html><html><head><title>x</title></head><body><h1 style="color:red">Hi</h1></body></html>';
  const w = wireframe(html);
  assert.match(w, /<style id="di-wireframe">[^<]*background-image:none!important[^<]*<\/style><\/head>/);
  assert.ok(w.includes('<h1 style="color:red">Hi</h1>'));
  assert.equal(wireframe(w), w, 'applied once');
});
