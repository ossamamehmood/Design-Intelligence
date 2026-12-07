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
