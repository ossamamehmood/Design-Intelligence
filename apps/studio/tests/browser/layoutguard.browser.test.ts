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
