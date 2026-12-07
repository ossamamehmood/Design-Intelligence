/**
 * Text over a photo that has not arrived yet (npm run test:browser). The placeholder is pale, so white headline copy
 * vanished until the photo loaded, and for a slow photo that could be the whole first minute. The ink script darkens
 * the placeholder when the copy over it is light, and flips any line that still fails against it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withPhotoInk } from '../../lib/photoInk';
import { PHOTO_CSS } from '../../lib/prompt';

const page = `<!doctype html><html><head>${PHOTO_CSS}<style>body{margin:0;font:16px sans-serif}.hero{position:relative;width:1080px;height:800px}
.hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.copy{position:absolute;left:60px;top:200px}
h1{font-size:96px;color:#fff;margin:0}.brand{color:#1c1917;font-size:20px}</style></head><body><div class="hero">
<img data-di-src="https://image.pollinations.ai/prompt/beans" alt=""><div class="copy"><div class="brand">Ember</div><h1>The new roast</h1></div></div></body></html>`;

test('light copy over a photo still on its way stays readable', async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1080, height: 800 } });
    await p.route(/pollinations/, (r: any) => r.abort());
    await p.setContent(withPhotoInk(page), { waitUntil: 'load' });
    await p.waitForFunction(() => document.querySelector('img[data-di-dim]'), null, { timeout: 5000 });
    const r = await p.evaluate(() => ({
      h1: getComputedStyle(document.querySelector('h1')!).color,
      brand: getComputedStyle(document.querySelector('.brand')!).color,
    }));
    assert.equal(r.h1, 'rgb(255, 255, 255)', 'the headline keeps its white ink');
    assert.equal(r.brand, 'rgb(255, 255, 255)', 'dark text over the darkened placeholder flips to white');
  } finally {
    await b.close();
  }
});
