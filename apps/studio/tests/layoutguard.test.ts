// What DI mends in a model-written page before anyone sees it: CSS a slip of the keyboard would break, and the
// layout faults a phone-first page shows on a laptop (the guard that ships in every design).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repairCss, repairStyles } from '../lib/cssRepair';
import { withLayoutGuard, withoutLayoutGuard, GUARD_SCRIPT, GUARD_CSS, READABLE_MIN } from '../lib/layoutGuard';
import { extractHtml, finishAgentHtml, forModel } from '../lib/prompt';
import { scoreDesign } from '../lib/quality';
import { textFreePhoto } from '../lib/compose/kit';

const page = (css: string, body = '<main><section><h1>Hi</h1></section></main>') => `<!doctype html><html><head><style>${css}</style></head><body>${body}</body></html>`;

test('a brace typed for a parenthesis is mended without moving any rule', () => {
  assert.equal(repairCss('.a{gap:var(--space-4};flex:1}.b{color:red}'), '.a{gap:var(--space-4);flex:1}.b{color:red}');
  assert.equal(repairCss('.a{gap:var(--space-4}}\n.b{color:red}'), '.a{gap:var(--space-4)}\n.b{color:red}');
  assert.equal(repairCss('.a{padding:0 var(--space-8} var(--space-6)}'), '.a{padding:0 var(--space-8) var(--space-6)}');
  assert.equal(repairCss('.a{margin:0 0 var(--space-6}\n}\n.b svg{width:60%}'), '.a{margin:0 0 var(--space-6)\n}\n.b svg{width:60%}');
  // Inside a media query the rules stay inside it.
  assert.equal(repairCss('@media (min-width:768px){.a{gap:var(--x}}.b{color:red}}'), '@media (min-width:768px){.a{gap:var(--x)}.b{color:red}}');
});

test('stray braces go, open rules close, and valid CSS is returned untouched', () => {
  assert.equal(repairCss('.a{color:red}}.b{color:blue}'), '.a{color:red}.b{color:blue}');
  assert.equal(repairCss('.a{color:red'), '.a{color:red\n}');
  const ok = '.a{background:url(data:image/svg+xml;utf8,<svg/>)} .b::before{content:"}{;"} /* } */ .c{width:calc(100% - (2 * 1rem))}';
  assert.equal(repairCss(ok), ok);
});

test('extractHtml repairs every stylesheet, so the score and the page see mended CSS', () => {
  const html = extractHtml('```html\n' + page('.a{gap:var(--s};}') + '\n```');
  assert.ok(html.includes('.a{gap:var(--s);}'));
  assert.equal(repairStyles(page('.a{color:red}')).fixed, 0);
});

test('every finished design carries the guard once, and a fixed canvas gets only its safe fixes', () => {
  const web = finishAgentHtml(page('.a{color:red}'), { photos: [] } as never, true);
  assert.equal(web.split('data-di-guard>').length - 1, 2, 'one guard style and one guard script');
  assert.ok(web.includes('box-sizing:border-box'), 'a page without border-box gets it');
  assert.ok(web.indexOf('<script data-di-guard>') < web.indexOf('</body>'));
  assert.equal(withLayoutGuard(web), web, 'idempotent');
  const poster = finishAgentHtml(page('.a{color:red}', '<section class="di-slide"><h1>Hi</h1></section>'), { photos: [] } as never);
  assert.ok(poster.includes('<script data-di-guard data-di-fixed>'));
  const own = withLayoutGuard(page('*{box-sizing:border-box}'));
  assert.ok(!own.includes('data-di-guard="base"'), 'a page with its own reset keeps it');
});

test('the guard and its marks come out before a page goes back to a model', () => {
  const marked = withLayoutGuard(page('.a{color:red}', '<ul data-di-fix="navshow"><li>a</li></ul><div data-di-cols="3"></div>'));
  const back = withoutLayoutGuard(marked);
  assert.ok(!/data-di-guard|data-di-fix|data-di-cols/.test(back));
  // A page saved from the live preview spells the attributes out (data-di-guard="").
  const saved = marked.replace(/<(style|script) data-di-guard>/g, '<$1 data-di-guard="">');
  assert.ok(!/data-di-guard/.test(withoutLayoutGuard(saved)));
  assert.ok(!/data-di-guard|data-di-fix/.test(forModel(finishAgentHtml(page('.a{color:red}'), { photos: [] } as never))));
});

test('the guard script is valid JavaScript', () => {
  const src = GUARD_SCRIPT.replace(/^<script[^>]*>/, '').replace(/<\/script>$/, '');
  assert.doesNotThrow(() => new Function(src));
});

test('a landing page with phone-only layout loses to one with a desktop layout', () => {
  const body = '<header><nav><ul class="nav-list"><li><a href="#">A</a></li></ul><button class="menu-btn">Menu</button></nav></header><main><section></section></main>';
  const phone = scoreDesign(page('.hero{display:grid;grid-template-columns:1fr}.cards{display:grid;grid-template-columns:1fr}.nav-list{display:none}@media (min-width:768px){.footer{flex-direction:row}}', body), 'landing');
  const desk = scoreDesign(page('.hero{display:grid;grid-template-columns:1fr}.cards{display:grid;grid-template-columns:1fr}.nav-list{display:none}@media (min-width:768px){.hero{grid-template-columns:1fr 1fr}.nav-list{display:flex}}', body), 'landing');
  assert.ok(phone.issues.some((i) => /Phone layout only/.test(i)));
  assert.ok(!desk.issues.some((i) => /Phone layout only/.test(i)));
  assert.ok(desk.score > phone.score);
});

test('a heading width the guard set comes out with the guard', () => {
  const marked = page('.a{color:red}', '<div class="t" style="max-width: 48ch; --di-w:460px;" data-di-fix="widen"><h2>How it works</h2></div><p style="--di-w:300px">x</p>');
  const back = withoutLayoutGuard(withLayoutGuard(marked));
  assert.ok(back.includes('style="max-width: 48ch;"'));
  assert.ok(!/--di-w|style=""/.test(back));
});

test('a photo asked to show a screen becomes a text-free scene', () => {
  assert.match(textFreePhoto('clean product UI screenshot of a notes app'), /screen turned away/);
  assert.match(textFreePhoto('analytics dashboard on a monitor'), /screen turned away/);
  assert.equal(textFreePhoto('a ceramic mug on oak, morning light'), 'a ceramic mug on oak, morning light');
  assert.equal(textFreePhoto('a quiet building at dusk'), 'a quiet building at dusk', '"ui" inside a word is not a match');
});

test('the guard keeps big headings from splitting a word across lines', () => {
  // Order matters: after the steps that size headings (scale, fit, heads), before buttons.
  assert.match(GUARD_SCRIPT, /\[scale,small,fit,slides,heads,unbreak,fill,buttons,shut,unclip,ink,calm,title\]/);
  // It looks for a word whose pieces land on two lines, lifts a percentage max-width first, then shrinks in steps,
  // and restores the heading when neither helps.
  assert.match(GUARD_SCRIPT, /function split\(el\)/);
  assert.match(GUARD_SCRIPT, /function unbreak\(\)/);
  assert.match(GUARD_SCRIPT, /\/%\$\/\.test\(cs\.maxWidth\)/);
  assert.match(GUARD_SCRIPT, /removeProperty\('--di-fs'\)/);
});

test('a slide whose copy runs past its bottom edge is fitted, never below 75%', () => {
  assert.match(GUARD_SCRIPT, /function slides\(\)/);
  // Type first, in steps, then the whole slide scaled inside its own size.
  assert.match(GUARD_SCRIPT, /Math\.max\(0\.75,/);
  assert.match(GUARD_CSS, /\[data-di-fix~="zoom"\]\{zoom:var\(--di-z\)!important;width:var\(--di-zw\)!important;height:var\(--di-zh\)!important/);
});

test('a portrait canvas with an empty band grows its display type, only while every check passes', () => {
  assert.match(GUARD_SCRIPT, /function band\(H,W\)/);
  assert.match(GUARD_SCRIPT, /function fill\(\)/);
  // Once per page, portrait canvases only, never on slides; reverts unless the band shrinks by 5 points.
  assert.match(GUARD_SCRIPT, /data-di-filled/);
  assert.match(GUARD_SCRIPT, /H<W\*1\.1/);
  assert.match(GUARD_SCRIPT, /bb>b0-0\.05\)set\(1\)/);
});

test('slides stay stacked whatever a model scripts, and an app shell locked to the window can scroll', () => {
  assert.match(GUARD_CSS, /html:has\(\.di-slide~\.di-slide\) \.di-slide\{position:relative!important;inset:auto!important;transform:none!important/);
  assert.match(GUARD_SCRIPT, /function right\(\)/);
  assert.match(GUARD_CSS, /\[data-di-fix~="wrap"\]\{flex-wrap:wrap!important/);
  assert.match(GUARD_SCRIPT, /\[nav,cols,orphans,narrow,page\]/);
  assert.match(GUARD_CSS, /\[data-di-fix~="scroll"\]\{overflow-y:auto!important/);
});

test('graphic canvases carry their readable text floor to the guard, pages and other canvases do not', () => {
  assert.match(withLayoutGuard('<html><head></head><body></body></html>', false, 22), /<script data-di-guard data-di-fixed data-di-min="22">/);
  assert.doesNotMatch(withLayoutGuard('<html><head></head><body></body></html>', true, 22), /<script[^>]*data-di-min=/);
  assert.doesNotMatch(withLayoutGuard('<html><head></head><body></body></html>', false), /<script[^>]*data-di-min=/);
  assert.doesNotMatch(withoutLayoutGuard(withLayoutGuard('<html><head></head><body></body></html>', false, 22)), /data-di-guard/);
  assert.equal(READABLE_MIN.social, 22);
  assert.equal(READABLE_MIN.deck, undefined, 'decks and app boards keep their own small print');
});
