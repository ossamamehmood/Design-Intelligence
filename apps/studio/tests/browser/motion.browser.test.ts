/**
 * Motion in a real browser: the motion critic on designs with known faults, a DI Lottie playing in lottie-web, and
 * an H.264 encode through WebCodecs (the Studio's video export path).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { svgToLottie } from '../../lib/client/lottie';

const ROOT = join(__dirname, '..', '..');
const MOTION = readFileSync(join(ROOT, 'public/vendor/di-motion.js'), 'utf8');
const REDUCED = '@media (prefers-reduced-motion: reduce){*{animation:none!important}}';
const doc = (css: string, body: string) => `<!doctype html><html><head><style>html,body{margin:0;width:800px;height:600px;font:24px sans-serif}${css}</style></head><body>${body}</body></html>`;

async function scan(html: string) {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 800, height: 600 } });
    await p.setContent(html, { waitUntil: 'load' });
    await p.addScriptTag({ content: MOTION });
    await p.waitForTimeout(100);
    return await p.evaluate(() => (window as any).DIMotion.scan());
  } finally {
    await b.close();
  }
}

test('the motion critic passes a clean entrance with reduced motion', async () => {
  const r = await scan(doc(`@keyframes up{from{opacity:0;transform:translateY(30px)}} h1{animation:up .8s both} p{animation:up .8s .2s both} ${REDUCED}`, '<h1>Hello there</h1><p>A clean entrance</p>'));
  assert.equal(r.count, 2);
  assert.ok(r.span > 0.9 && r.span < 1.1, String(r.span));
  assert.equal(r.reduced, true);
  assert.deepEqual(r.issues, []);
  assert.equal(r.score, 100);
});

test('the motion critic catches text cut off and text that ends invisible', async () => {
  const r = await scan(doc(`@keyframes slide{to{transform:translateX(700px)}} @keyframes out{to{opacity:0}} h1{animation:slide 1s both;white-space:nowrap} p{animation:out 1s both} ${REDUCED}`, '<h1>This headline slides away</h1><p>Fades to nothing</p>'));
  const rules = r.issues.map((i: any) => i.rule);
  assert.ok(rules.includes('motion-cutoff'), JSON.stringify(r.issues));
  assert.ok(rules.includes('motion-hidden'), JSON.stringify(r.issues));
  assert.ok(r.score <= 50);
});

test('the motion critic asks for reduced motion and flags layout animation and slow entrances', async () => {
  const r = await scan(doc('@keyframes grow{from{width:0}} @keyframes in{from{opacity:0}} div{height:20px;background:#09f;animation:grow 1s both} h1{animation:in 1s 3s both}', '<div></div><h1>Late</h1>'));
  const rules = r.issues.map((i: any) => i.rule);
  for (const want of ['motion-reduced', 'motion-layout', 'motion-slow']) assert.ok(rules.includes(want), `${want}: ${JSON.stringify(r.issues)}`);
});

test('a logo ticker and text at the fold of a scrolling page are not cut-offs', async () => {
  const r = await scan(doc(`@keyframes tick{to{transform:translateX(-50%)}} .tick{overflow:hidden;width:800px} .tick ul{display:flex;gap:40px;width:max-content;animation:tick 20s linear infinite;margin:0;padding:0;list-style:none} .tick li{white-space:nowrap} .fold{position:absolute;top:580px} body{height:2000px} @keyframes in{from{opacity:0}} h1{animation:in .6s both} ${REDUCED}`, '<h1>Ticker</h1><div class="tick"><ul><li>Alpha Company</li><li>Bravo Studio</li><li>Charlie Works</li><li>Delta Labs</li><li>Echo House</li><li>Foxtrot Supply</li><li>Golf Partners</li><li>Hotel Group</li><li>India Fabric</li><li>Juliet Mills</li><li>Kilo Works</li><li>Lima Line</li><li>Alpha Company</li><li>Bravo Studio</li><li>Charlie Works</li><li>Delta Labs</li></ul></div><p class="fold">This line sits across the fold</p>'));
  assert.ok(!r.issues.some((i: any) => i.rule === 'motion-cutoff'), JSON.stringify(r.issues));
});

test('an ambient pulse that repeats a few times is not a slow entrance', async () => {
  const r = await scan(doc(`@keyframes in{from{opacity:0}} @keyframes pulse{50%{transform:scale(1.05)}} h1{animation:in .6s both} .dot{width:20px;height:20px;background:#f0f;animation:pulse 3s 1s 3} ${REDUCED}`, '<h1>Hello</h1><div class="dot"></div>'));
  assert.ok(!r.issues.some((i: any) => i.rule === 'motion-slow'), JSON.stringify(r.issues));
  assert.ok(r.span > 9, 'the video still plays the pulse');
});

test('a still design scores 100 with nothing to do', async () => {
  const r = await scan(doc('', '<h1>Still</h1>'));
  assert.equal(r.count, 0);
  assert.equal(r.score, 100);
});

test("DI's Lottie plays in lottie-web and draws on", async () => {
  const anim = svgToLottie('<svg viewBox="0 0 24 24"><path d="M4 12 L10 18 L20 6" stroke="#e11" stroke-width="3" fill="none"/></svg>', 200, 2)!;
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 200, height: 200 } });
    await p.setContent('<!doctype html><html><body style="margin:0;background:#fff"><div id="a" style="width:200px;height:200px"></div></body></html>');
    await p.addScriptTag({ path: require.resolve('lottie-web/build/player/lottie.min.js') });
    // A string, so the test runner's helpers never reach the page.
    const red: number[] = await p.evaluate(`new Promise((res) => {
      const L = window.lottie;
      const a = L.loadAnimation({ container: document.getElementById('a'), renderer: 'canvas', loop: false, autoplay: false, animationData: ${JSON.stringify(anim)} });
      const count = (f) => {
        a.goToAndStop(f, true);
        const c = document.querySelector('canvas');
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] > 180 && d[i + 1] < 90 && d[i + 3] > 200) n++;
        return n;
      };
      const run = () => res([count(0), count(a.totalFrames - 1)]);
      if (a.isLoaded) run(); else a.addEventListener('DOMLoaded', run);
      setTimeout(() => res([-1, -1]), 10000);
    })`);
    assert.ok(red[1] > 200, `the finished frame shows the stroke (${red[1]} px)`);
    assert.ok(red[0] < red[1] / 4, `it starts mostly undrawn (${red[0]} vs ${red[1]})`);
  } finally {
    await b.close();
  }
});
