/**
 * The layout guard measured in a real page (npm run test:browser): a display heading squeezed by a box sized for body
 * text, an unstyled disclosure button, and a collapsed answer whose padding shows a strip of text.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withLayoutGuard } from '../../lib/layoutGuard';

const page = `<!doctype html><html><head><style>*{box-sizing:border-box}body{margin:0;font:16px Georgia,serif}.c{max-width:1200px;margin:0 auto}
h2{font-size:80px;line-height:1.1;margin:0}.faq{max-width:60rem;margin:0 auto;display:grid;grid-template-columns:1fr}.q{display:flex;justify-content:space-between;font-size:20px}
.a{max-height:0;overflow:hidden;padding-bottom:12px}</style></head><body><div class="c">
<div class="head" style="max-width:20ch;margin:0 auto;text-align:center"><h2>What founders say</h2><p>Short line.</p></div>
<div class="head2" style="max-width:20ch"><h2>Hi</h2></div>
<div class="faq"><div><button class="q" aria-expanded="false">How do I charge it? <span>v</span></button><div class="a">Place it on the base.</div></div><div><button class="q" aria-expanded="false">Is there a plan? <span>v</span></button><div class="a">No.</div></div></div>
<div class="plans" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,30rem),1fr));gap:16px"><div class="plan">A plan with enough words to be a card</div><div class="plan">A plan with enough words to be a card</div><div class="plan">A plan with enough words to be a card</div></div>
</div></body></html>`;

test('the guard frees a squeezed heading, cleans an unstyled toggle and shuts a collapsed answer', async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    await p.setContent(withLayoutGuard(page), { waitUntil: 'load' });
    await p.waitForFunction(() => document.querySelector('[data-di-fix~="widen"]'), null, { timeout: 5000 });
    const r = await p.evaluate(() => {
      const h = document.querySelector('.head h2')!, q = document.querySelector('.q')!, a = document.querySelector('.a')!;
      const qs = getComputedStyle(q);
      return {
        lines: Math.round(h.getBoundingClientRect().height / 88),
        short: document.querySelector('.head2')!.hasAttribute('data-di-fix'),
        border: qs.borderTopStyle, bg: qs.backgroundColor, font: qs.fontFamily,
        full: q.getBoundingClientRect().width === q.parentElement!.getBoundingClientRect().width,
        shut: a.getBoundingClientRect().height,
        plans: document.querySelector('.plans')!.getAttribute('data-di-cols'),
        faqCols: document.querySelector('.faq')!.hasAttribute('data-di-cols'),
        errors: (window as any).__diGuardErrors,
      };
    });
    assert.equal(r.errors, undefined);
    assert.equal(r.lines, 1, 'the heading sits on one line');
    assert.equal(r.short, false, 'a heading that already fits is left alone');
    assert.equal(r.border, 'none');
    assert.equal(r.bg, 'rgba(0, 0, 0, 0)');
    assert.match(r.font, /Georgia/);
    assert.ok(r.full, 'the toggle spans its item');
    assert.equal(r.shut, 0, 'nothing of the collapsed answer shows');
    assert.equal(r.plans, '3', 'three cards fill one row instead of leaving one alone');
    assert.equal(r.faqCols, false, 'a FAQ list stays one column');
  } finally {
    await b.close();
  }
});

test('a page shell squeezed into a short grid row fills the canvas, and a placed shell is not split into columns', async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    const shell = `<!doctype html><html><head><style>*{box-sizing:border-box}html,body{width:1440px;height:900px;margin:0;overflow:hidden}
body{display:grid;grid-template-rows:64px 1fr}.app{display:grid;grid-template-rows:64px 1fr;grid-template-columns:1fr}
.top{grid-row:1;grid-column:1;height:64px}main{grid-row:2;grid-column:1;overflow-y:auto;padding:40px}.k{height:300px}</style></head>
<body><div class="app"><nav class="top">Ember</nav><main><h1>Ember sales performance</h1><div class="k">KPI</div><div class="k">Chart</div></main></div></body></html>`;
    await p.setContent(withLayoutGuard(shell, false), { waitUntil: 'load' });
    await p.waitForFunction(() => document.body.hasAttribute('data-di-fix'), null, { timeout: 5000 });
    const r = await p.evaluate(() => ({ main: document.querySelector('main')!.getBoundingClientRect().height, nav: document.querySelector('nav')!.getBoundingClientRect().width }));
    assert.ok(r.main > 700, `main fills the canvas (${r.main}px)`);
    assert.equal(r.nav, 1440, 'the top bar spans the canvas');
    await p.setContent(withLayoutGuard(shell), { waitUntil: 'load' });
    await p.waitForTimeout(1500);
    assert.equal(await p.evaluate(() => document.querySelector('.app')!.hasAttribute('data-di-cols')), false, 'a placed shell keeps one column');
  } finally {
    await b.close();
  }
});

test('a small card with a fixed height grows to show the price it was cutting off', async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
    const card = `<!doctype html><html><head><style>body{margin:0;font:16px sans-serif}.card{width:200px;height:120px;overflow:hidden;padding:12px}.ph{height:90px;background:#ddd}</style></head>
<body><div class="card"><div class="ph"></div><h3>Kenya AA</h3><p class="price">£16 / 250g</p></div></body></html>`;
    await p.setContent(withLayoutGuard(card, false), { waitUntil: 'load' });
    await p.waitForFunction(() => document.querySelector('[data-di-fix~="unclip"]'), null, { timeout: 5000 });
    const r = await p.evaluate(() => {
      const c = document.querySelector('.card')!.getBoundingClientRect(), q = document.querySelector('.price')!.getBoundingClientRect();
      return { inside: q.bottom <= c.bottom + 1 };
    });
    assert.ok(r.inside, 'the price sits inside the card');
  } finally {
    await b.close();
  }
});

test('a fixed canvas keeps three display sizes and never grows any text', async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1080, height: 1080 } });
    const sizes = [120, 96, 72, 56, 40, 30];
    const canvas = `<!doctype html><html><head><style>body{margin:0;width:1080px;height:1080px;font:16px sans-serif}</style></head><body>
${sizes.map((s) => `<div style="font-size:${s}px">Size ${s}</div>`).join('')}<p>Body copy that is long enough to count as the body size of this canvas.</p><p>More body copy to weigh it.</p></body></html>`;
    await p.setContent(withLayoutGuard(canvas, false), { waitUntil: 'load' });
    await p.waitForFunction(() => document.querySelector('[data-di-fix~="scale"]'), null, { timeout: 5000 });
    const got: number[] = await p.evaluate(() => [...document.querySelectorAll('div')].map((d) => parseFloat(getComputedStyle(d).fontSize)));
    assert.equal(new Set(got).size, 3, `three display levels, got ${got.join(', ')}`);
    got.forEach((g, i) => assert.ok(g <= sizes[i], 'no size grew'));
    assert.equal(got[0], 120, 'the focal size stays');
  } finally {
    await b.close();
  }
});

test('a headline that runs off a fixed canvas shrinks until it fits', async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
    const canvas = `<!doctype html><html><head><style>html,body{margin:0;width:1080px;height:1350px;overflow:hidden;font:18px sans-serif}.photo{height:900px;background:#ccc}h1{font-size:150px;line-height:1;margin:0}</style></head>
<body><div class="photo"></div><p>Sourdough subscription</p><h1>Fresh bread, delivered to your door</h1></body></html>`;
    await p.setContent(withLayoutGuard(canvas, false), { waitUntil: 'load' });
    await p.waitForFunction(() => document.querySelector('h1[data-di-fix~="scale"]'), null, { timeout: 5000 });
    await p.waitForTimeout(1500);
    const bottom = await p.evaluate(() => document.querySelector('h1')!.getBoundingClientRect().bottom);
    assert.ok(bottom <= 1352, `the headline ends inside the canvas (bottom ${bottom})`);
  } finally {
    await b.close();
  }
});

test('a deck a model scripted into a sideways slider is stacked again, and a row wider than its slide wraps', async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    const cards = Array.from({ length: 10 }, (_, i) => `<div class="card"><b>Week ${i + 1}</b><p>What shipped this week</p></div>`).join('');
    const deck = `<!doctype html><html><head><style>*{box-sizing:border-box}html,body{margin:0;width:1920px;height:100vh;overflow-x:hidden}body{display:flex;flex-direction:column}
.di-slide{width:1920px;height:1080px;flex-shrink:0;padding:120px;font:24px sans-serif}.track{display:flex;gap:24px;width:3260px}.card{flex:0 0 300px;height:200px;background:#eee}</style></head><body>
<section class="di-slide"><h1>One</h1></section><section class="di-slide"><h1>Two</h1></section><section class="di-slide"><h1>Three</h1><div class="track">${cards}</div></section>
<script>document.querySelectorAll('.di-slide').forEach(function(s,i){s.style.position='absolute';s.style.top='0';s.style.left='0';s.style.transform='translateX('+(i*100)+'%)';s.style.opacity=i?'0.4':'1'})</script></body></html>`;
    await p.setContent(withLayoutGuard(deck, false), { waitUntil: 'load' });
    await p.waitForTimeout(1600);
    const r = await p.evaluate(() => ({
      tops: [...document.querySelectorAll('.di-slide')].map((s) => Math.round(s.getBoundingClientRect().top + scrollY)),
      lefts: [...document.querySelectorAll('.di-slide')].map((s) => Math.round(s.getBoundingClientRect().left)),
      opacity: getComputedStyle(document.querySelectorAll('.di-slide')[1]).opacity,
      wide: document.documentElement.scrollWidth,
      right: Math.max(...[...document.querySelectorAll('.card')].map((c) => c.getBoundingClientRect().right)),
      errors: (window as any).__diGuardErrors,
    }));
    assert.equal(r.errors, undefined);
    assert.deepEqual(r.tops, [0, 1080, 2160], 'the slides stack top to bottom');
    assert.deepEqual(r.lefts, [0, 0, 0]);
    assert.equal(r.opacity, '1', 'no slide is left faded');
    assert.ok(r.wide <= 1920, 'nothing runs off to the side');
    assert.ok(r.right <= 1920, `the long row wraps inside its slide (right edge ${r.right})`);
  } finally {
    await b.close();
  }
});

test('text below AA contrast on a solid background is darkened or lightened; text on a photo, a card layer or gradient text is left alone', async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    const html = `<!doctype html><html><head><style>body{margin:0;font:16px sans-serif;background:#fff}
      .dark{background:#111;padding:20px}.ok{color:#222}.band{background:oklch(0.94 0.015 42);padding:20px}
      .stage{position:relative;height:200px;background:#fff}.card{position:absolute;inset:0;background:#0b0b0b}.over{position:relative;color:#fff;padding:20px}
      .grad{background:linear-gradient(90deg,#ff0,#0ff);-webkit-background-clip:text;background-clip:text;color:transparent;font-size:40px}</style></head><body>
      <p class="pale">Pale grey caption on white</p><div class="dark"><p class="dim">Dim grey on black</p></div>
      <p class="ok">Already readable</p><div class="band"><p class="cap" style="color:#555">Caption on an oklch band</p></div>
      <div class="stage"><div class="card"></div><p class="over">White on a card layer behind it</p></div><h2 class="grad">Gradient words</h2>
      <style>.pale{color:#c8c8c8}.dim{color:#3a3a3a}</style></body></html>`;
    await p.setContent(withLayoutGuard(html), { waitUntil: 'load' });
    await p.waitForTimeout(1600);
    const r = await p.evaluate(() => {
      const out: Record<string, string> = {};
      for (const s of ['pale', 'dim', 'ok', 'cap', 'over', 'grad']) out[s] = getComputedStyle(document.querySelector('.' + s)!).color;
      return { ...out, errors: (window as any).__diGuardErrors } as Record<string, any>;
    });
    assert.equal(r.errors, undefined);
    const ch = (s: string) => (s.match(/\d+/g) ?? []).slice(0, 3).map(Number);
    assert.ok(ch(r.pale)[0] < 0x80, `pale caption darkened (${r.pale})`);
    assert.ok(ch(r.dim)[0] > 0x3a, `dim text on black lightened (${r.dim})`);
    assert.equal(r.ok, 'rgb(34, 34, 34)', 'readable text keeps its colour');
    assert.equal(r.cap, 'rgb(85, 85, 85)', 'a light oklch band is read as light, so a readable caption is untouched');
    assert.equal(r.over, 'rgb(255, 255, 255)', 'white text on a dark card layer is not darkened');
    assert.equal(r.grad, 'rgba(0, 0, 0, 0)', 'gradient text is untouched');
  } finally {
    await b.close();
  }
});

test('tiny text on a graphic canvas grows to the floor unless it would spill or collide', async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
    const post = `<!doctype html><html><head><style>*{box-sizing:border-box}html,body{margin:0;width:1080px;height:1350px;overflow:hidden;font:12px sans-serif}
.hook{font-size:120px;margin:80px}.cap{margin:0 80px}.chip{position:absolute;left:80px;bottom:80px;width:90px;height:20px;overflow:hidden;white-space:nowrap;font-size:12px}
.big{font-size:40px;margin:0 80px}</style></head><body><h1 class="hook">Bake it</h1><p class="cap">Crumb and Co, Leeds</p><p class="big">Join the loaf list</p>
<div class="chip">Sourdough Saturdays</div></body></html>`;
    await p.setContent(withLayoutGuard(post, false, 22), { waitUntil: 'load' });
    await p.waitForFunction(() => document.querySelector('[data-di-fix~="small"]'), null, { timeout: 5000 });
    const r = await p.evaluate(() => ({
      cap: parseFloat(getComputedStyle(document.querySelector('.cap')!).fontSize),
      chip: parseFloat(getComputedStyle(document.querySelector('.chip')!).fontSize),
      big: /small/.test(document.querySelector('.big')!.getAttribute('data-di-fix') || ''),
    }));
    assert.equal(r.cap, 22, 'a 12px caption reads at the floor');
    assert.equal(r.chip, 12, 'a label in a clipped chip stays as it was rather than spill');
    assert.equal(r.big, false, 'text above the floor is not raised');
    await p.setContent(withLayoutGuard(post, false), { waitUntil: 'load' });
    await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.cap')!).fontSize)), 12, 'no floor without one for the format');
  } finally { await b.close(); }
});

test('a looping page gets a pause control, reduced motion starts paused, and a design with no h1 gets one that looks the same', async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const page = `<!doctype html><html><head><style>body{margin:0;font:16px sans-serif}.hero h2{font:700 64px/1.05 Georgia,serif;letter-spacing:-1px;margin:40px 0 12px}
@keyframes spin{to{transform:rotate(360deg)}}.dot{width:20px;height:20px;background:red;animation:spin 2s linear infinite}.tall{height:2000px}</style></head><body>
<section class="hero"><h2>Bake bread at home</h2><p>Small batch.</p><div class="dot"></div></section><div class="tall"></div></body></html>`;
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    await p.setContent(withLayoutGuard(page), { waitUntil: 'load' });
    await p.waitForFunction(() => document.querySelector('[data-di-pause]') && document.querySelector('h1'), null, { timeout: 5000 });
    const r = await p.evaluate(() => {
      const h = document.querySelector('h1')!, cs = getComputedStyle(h);
      return { h1: h.textContent, size: cs.fontSize, family: cs.fontFamily, h2s: document.querySelectorAll('h2').length, hidden: (document.querySelector('[data-di-pause]') as HTMLElement).getBoundingClientRect().width <= 1 };
    });
    assert.equal(r.h1, 'Bake bread at home');
    assert.equal(r.size, '64px', 'the new h1 keeps the headline size');
    assert.match(r.family, /Georgia/);
    assert.equal(r.h2s, 0);
    assert.ok(r.hidden, 'the control stays out of sight until it is focused');
    await p.keyboard.press('Tab');
    assert.equal(await p.evaluate(() => document.activeElement?.hasAttribute('data-di-pause')), true, 'the first Tab reaches it');
    await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(() => document.getAnimations().every((a) => a.playState === 'paused')), true, 'pausing stops the loop');

    const q = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    await q.setContent(withLayoutGuard(page), { waitUntil: 'load' });
    await q.waitForFunction(() => document.querySelector('[data-di-pause]'), null, { timeout: 5000 });
    assert.equal(await q.evaluate(() => document.querySelector('[data-di-pause]')!.getAttribute('aria-pressed')), 'true', 'reduced motion starts paused');

    const g = await b.newPage({ viewport: { width: 1080, height: 1350 } });
    await g.setContent(withLayoutGuard(page, false), { waitUntil: 'load' });
    await g.waitForTimeout(400);
    assert.equal(await g.evaluate(() => !!document.querySelector('[data-di-pause]')), false, 'a graphic gets no control');
    assert.equal(await g.evaluate(() => document.querySelector('h1')?.textContent), 'Bake bread at home', 'a graphic gets its title too');
  } finally { await b.close(); }
});
