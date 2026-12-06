/**
 * The quick formats: DI's card renderer (lib/card, served at /api/card) and the composer's wide and square
 * canvases (thumbnail, link preview, cover). Run: npm test (in apps/studio). No network.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { AD_SET, CARD_SIZES, cardElement, cardFromDesign, readCard, titleSize } from '../lib/card';
import { draft } from '../lib/compose/index';
import { GRAPHIC_SIZE } from '../lib/compose/graphic';
import { planDesign } from '../lib/engine/engine.mjs';
import { KINDS } from '../lib/prompt';

describe('card renderer', () => {
  test('reads only safe settings from the query string', () => {
    const c = readCard(new URLSearchParams({ title: 'A\u0000b  c'.repeat(40), size: 'huge', accent: 'red', mode: 'neon' }));
    assert.equal(c.size, 'og');
    assert.equal(c.accent, '#d4ff3a');
    assert.equal(c.mode, 'dark');
    assert.ok(c.title.length <= 90 && !/\u0000/.test(c.title));
    assert.equal(readCard(new URLSearchParams()).title, 'Designed with DI');
  });

  test('every size draws at its own canvas, and the ad set is the five campaign sizes', () => {
    for (const size of Object.keys(CARD_SIZES) as Array<keyof typeof CARD_SIZES>) {
      const { width, height } = cardElement(readCard(new URLSearchParams({ size, title: 'Six mugs', brand: 'Halden', site: 'halden.studio' })));
      assert.deepEqual([width, height], CARD_SIZES[size]);
    }
    assert.deepEqual(AD_SET.map((s) => CARD_SIZES[s].join('x')), ['1080x1080', '1080x1350', '1080x1920', '1200x628', '1200x300']);
  });

  test('short hooks are set bigger than long titles, and both stay inside the box', () => {
    const short = titleSize('Six mugs', 1080, 400);
    const long = titleSize('Six stoneware mugs in iron-red and ash glaze, thrown by hand in Bristol', 1080, 400);
    assert.ok(short > long, `${short} vs ${long}`);
    assert.ok(long >= 36 && short <= 1080 * 0.16);
  });

  test('a finished design carries its headline, copy and colours into the quick sizes', () => {
    const html = '<style id="di-tokens">:root{--color-accent:#b5452a;--color-canvas:#f6f4ef}</style><body><span>Shop</span><h1>Six mugs, <em>thrown</em> by hand</h1><p>Iron-red &amp; ash glazes.</p></body>';
    const q = cardFromDesign(html, 'Halden');
    assert.equal(q.get('title'), 'Six mugs, thrown by hand');
    assert.equal(q.get('sub'), 'Iron-red & ash glazes.');
    assert.equal(q.get('accent'), '#b5452a');
    assert.equal(q.get('mode'), 'light');
    assert.equal(cardFromDesign('<style>:root{--color-canvas:#0d0e10}</style><h2>Night Shift</h2>', 'NS').get('mode'), 'dark');
  });
});

describe('thumbnail, link preview and cover', () => {
  const brief = 'Brewlab, a specialty coffee roaster in Lahore';
  const plan = planDesign(brief);

  test('the formats exist at the sizes the platforms use, and the composer agrees', () => {
    const size = (id: string) => { const k = KINDS.find((x) => x.id === id)!; return [k.width, k.height]; };
    assert.deepEqual(size('thumbnail'), [1280, 720]);
    assert.deepEqual(size('linkpreview'), [1200, 630]);
    assert.deepEqual(size('cover'), [1500, 1500]);
    assert.deepEqual(size('adset'), [1200, 1080]);
    for (const id of ['thumbnail', 'linkpreview', 'cover']) assert.deepEqual(GRAPHIC_SIZE[id], size(id), id);
    assert.match(KINDS.find((k) => k.id === 'adset')!.contract, /1080x1080.*1080x1350.*1080x1920.*1200x628.*1200x300/);
  });

  test('a thumbnail is the hook alone: no button, no eyebrow; a link preview names its site; a cover has no button', () => {
    for (const c of plan.concepts) {
      const thumb = draft('thumbnail', plan, c, brief);
      assert.match(thumb, /width:1280px/);
      assert.doesNotMatch(thumb, /class="btn"|class="eb"/, c.archetypeId);
      const lp = draft('linkpreview', plan, c, brief);
      assert.match(lp, /class="site"/);
      assert.doesNotMatch(lp, /class="btn"/);
      assert.match(draft('cover', plan, c, brief), /\.cv \.btn\{display:none\}/);
    }
  });
});
