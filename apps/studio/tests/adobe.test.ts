// The Photoshop and Illustrator exports are ExtendScript (ES3). These tests run the generated scripts in Node against
// small mocks of each app's scripting DOM and check what they would build: layers, text anchors, groups, images.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { layersToIllustrator, layersToPhotoshop } from '../lib/client/adobe';
import { flatten, layersToSvg, textBlocks, type LayerDoc } from '../lib/client/layers';
import { illustratorRun, photoshopRun, UV } from './adobe-mocks';

const same = (a: unknown, b: unknown, m?: string) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, m);

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const doc: LayerDoc = {
  title: 'Test',
  pages: [{
    name: 'Home', width: 1440, height: 900, fill: [250, 248, 244, 1],
    root: {
      type: 'frame', x: 0, y: 0, w: 1440, h: 900, children: [
        {
          type: 'frame', name: 'Hero', section: 'Hero', x: 0, y: 0, w: 1440, h: 600, fill: [20, 20, 20, 1], children: [
            { type: 'text', name: 'Headline', x: 100, y: 100, w: 600, h: 120, rows: [{ t: 'Café for the', x: 100, y: 100, w: 500, b: 148 }, { t: 'whole street', x: 100, y: 160, w: 480, b: 208 }], font: 'Fraunces', size: 56, weight: 700, lh: 60, ls: -1.12, color: [255, 255, 255, 1], align: 'left' },
            { type: 'text', name: 'Centred', x: 600, y: 300, w: 240, h: 48, rows: [{ t: 'One line', x: 660, y: 300, w: 120, b: 318 }, { t: 'and a longer line', x: 600, y: 324, w: 240, b: 342 }], font: 'Inter', size: 16, weight: 400, lh: 24, color: [255, 255, 255, 0.7], align: 'center' },
            { type: 'frame', name: 'Card', x: 800, y: 100, w: 400, h: 300, fill: [255, 255, 255, 1], radius: [24, 24, 24, 24], border: { t: { w: 1, c: [0, 0, 0, 0.1] }, r: { w: 1, c: [0, 0, 0, 0.1] }, b: { w: 1, c: [0, 0, 0, 0.1] }, l: { w: 1, c: [0, 0, 0, 0.1] } }, shadows: [{ x: 0, y: 12, blur: 32, spread: -8, c: [0, 0, 0, 0.18], inset: false }], clip: true, children: [
              { type: 'image', name: 'Photo', x: 800, y: 100, w: 400, h: 200, src: PNG, baked: true, alt: 'A bright café' },
              { type: 'svg', name: 'Icon', x: 820, y: 320, w: 24, h: 24, svg: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M4 12h16" stroke="#111111"/></svg>' },
            ] },
          ],
        },
        { type: 'frame', name: 'Footer', section: 'Footer', x: 0, y: 600, w: 1440, h: 300, border: { t: { w: 1, c: [0, 0, 0, 0.12] } }, children: [] },
      ],
    },
  }],
};

test('flatten keeps paint order, sections and splits text into point-text blocks', () => {
  const f = flatten(doc.pages[0]);
  same(f.sections, ['Hero', 'Footer']);
  const kinds = f.ops.map((o) => o.k).join('');
  assert.equal(kinds, 'rttrivr');
  const head = f.ops[1] as Extract<(typeof f.ops)[number], { k: 't' }>;
  same(head.rows, ['Café for the', 'whole street']);
  assert.equal(head.b, 148);
  const centred = f.ops.filter((o) => o.k === 't')[1] as Extract<(typeof f.ops)[number], { k: 't' }>;
  assert.equal(centred.al, 'center');
  assert.equal(centred.x, 720);
  const footer = f.ops[f.ops.length - 1] as Extract<(typeof f.ops)[number], { k: 'r' }>;
  assert.equal(footer.h, 1, 'a top-only border becomes a hairline rect');
  // An inline run that starts mid-line cannot share a point-text layer with the rows under it.
  const blocks = textBlocks({ type: 'text', x: 0, y: 0, w: 0, h: 0, lh: 20, align: 'left', rows: [{ t: 'tail of a line', x: 140, y: 0, w: 90, b: 15 }, { t: 'next line', x: 20, y: 20, w: 60, b: 35 }] });
  assert.equal(blocks.length, 2);
});

test('SVG export has exact rows, embedded image, clip path and shadow filter', () => {
  const svg = layersToSvg(doc);
  assert.match(svg, /<tspan x="100" y="148">Café for the<\/tspan><tspan x="100" y="208">whole street<\/tspan>/);
  assert.match(svg, /<image href="data:image\/png;base64,/);
  assert.match(svg, /<clipPath id="c\d+"><rect x="800" y="100" width="400" height="300" rx="24"\/><\/clipPath>/);
  assert.match(svg, /<feOffset in="effect1_dropShadowm" dx="0" dy="12"\/>/);
  assert.match(svg, /fill="#ffffff" fill-opacity="0.7"/);
  assert.doesNotMatch(svg, /oklch|color-mix|rgba/);
});

function es3Check(src: string) {
  const runtime = src.slice(src.indexOf('\nfunction DI_b64'));
  assert.doesNotMatch(runtime, /=>|\blet |\bconst |`|\.forEach\(|\.map\(|\.filter\(|JSON\./, 'runtime must stay ES3');
  assert.match(src.split('\n').find((l) => l.startsWith('var DI = '))!, /^[\x20-\x7e]+$/, 'data must be ASCII');
  new vm.Script(src.replace(/^#target.*$/m, ''));
}

test('Photoshop script rebuilds shapes, text, image and icon in place', () => {
  const src = layersToPhotoshop(doc, 'Test');
  es3Check(src);
  const { made, alerted, app } = photoshopRun(src);
  assert.match(alerted, /DI Studio: 7 layers created\./);
  assert.equal(app.preferences.rulerUnits, 'IN', 'preferences restored');
  const text = made.filter((l) => l.kind === 'TEXT');
  assert.equal(text.length, 2);
  assert.equal(text[0].textItem.contents, 'Café for the\rwhole street');
  assert.equal(text[0].textItem.font, 'Fraunces-Bold');
  same(text[0].textItem.position.map((u: UV) => u.value), [100, 148]);
  assert.equal(text[0].textItem.tracking, -20);
  assert.equal(text[1].textItem.font, 'ArialMT', 'missing Inter falls back');
  assert.equal(text[1].textItem.horizontalScale, 160, 'fallback text is fitted to the original width');
  assert.equal(text[0].textItem.horizontalScale, undefined, 'installed fonts are left alone');
  assert.match(alerted, /Inter/);
  const photo = made.find((l) => l.placed && l.name === 'A bright café');
  same(photo.bounds.map((u: UV) => Math.round(u.value)), [800, 100, 1200, 300], 'photo lands on its box');
  const icon = made.find((l) => l.placed && l.name === 'Icon');
  const [a, b, c, d] = icon.bounds.map((u: UV) => u.value);
  same([(a + c) / 2, (b + d) / 2], [832, 332], 'icon centred on its box');
  const card = made.find((l) => l.shape && l.name === 'Card');
  assert.equal(card.radius, 24);
  assert.ok(card.fx, 'stroke and shadow effects applied');
  assert.equal(card.parent, 'Hero');
  assert.ok(made.find((l) => l.name === 'Layer 1').removed, 'empty default layer removed');
});

test('Illustrator script places text on its baseline, embeds the photo and restores coordinates', () => {
  const src = layersToIllustrator(doc, 'Test');
  es3Check(src);
  const { items, alerted, app } = illustratorRun(src);
  assert.match(alerted, /DI Studio: 7 layers created\./);
  assert.equal(app.coordinateSystem, 'AB');
  const text = items.filter((i) => i.text);
  same(text[0].anchor, [100, -148]);
  assert.equal(text[0].contents, 'Café for the\rwhole street');
  assert.equal(text[0].textRange.characterAttributes.textFont.name, 'Fraunces-Bold');
  same(text[1].anchor, [720, -318]);
  assert.equal(text[1].textRange.paragraphAttributes.justification, 'C');
  const photo = items.find((i) => i.placed);
  same([photo.width, photo.height, ...photo.position], [400, 200, 800, -100]);
  assert.ok(photo.embedded);
  const icon = items.find((i) => i.svg);
  same([icon.width, icon.height, ...icon.position], [24, 24, 820, -320]);
  const card = items.find((i) => i.path && i.r === 24);
  same([card.left, card.top], [800, -100]);
});
