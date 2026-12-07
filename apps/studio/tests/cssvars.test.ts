// CSS variables a model used but never defined get a value, so sections keep their padding and headings their
// line height; variables the page defines, or that have a fallback, are left alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fillMissingVars, guessVar } from '../lib/cssVars';
import { finishAgentHtml } from '../lib/prompt';

const page = (css: string, body = '<main><section>Hi</section></main>') => `<!doctype html><html><head><style>${css}</style></head><body>${body}</body></html>`;

test('undefined spacing, leading and tracking variables get values; defined ones and fallbacks do not', () => {
  const html = page(':root{--space-5:1rem;--color-border-subtle:#ddd}section{padding:var(--space-24) 0;gap:var(--space-5)}h2{line-height:var(--leading-tight);letter-spacing:var(--tracking-tight);border:1px solid var(--border-subtle);margin:var(--made-up-thing);width:var(--w, 10px)}');
  const r = fillMissingVars(html);
  assert.deepEqual(r.filled.sort(), ['--border-subtle', '--leading-tight', '--space-24', '--tracking-tight']);
  assert.match(r.html, /<head><style id="di-vars">:root\{[^}]*--space-24:6rem/);
  assert.match(r.html, /--border-subtle:var\(--color-border-subtle\)/);
  assert.doesNotMatch(r.html, /di-vars">[^<]*--space-5:/);
  assert.doesNotMatch(r.html, /--made-up-thing:|--w:/);
  assert.equal(fillMissingVars(r.html).html, r.html, 'runs once');
});

test('a page with nothing missing is returned unchanged', () => {
  const html = page(':root{--a:1rem}p{margin:var(--a)}');
  assert.equal(fillMissingVars(html).html, html);
});

test('skip links stay hidden until focused', () => {
  const r = fillMissingVars(page('', '<a href="#main" class="skip-link">Skip to content</a><main id="main">x</main>'));
  assert.match(r.html, /a\[class\*="skip"\]:not\(:focus\)/);
});

test('names it guesses and names it leaves unset', () => {
  const d = new Set(['--font-display', '--color-canvas']);
  assert.equal(guessVar('--section-padding', d), 'clamp(4rem, 3rem + 5vw, 8rem)');
  assert.equal(guessVar('--bg', d), 'var(--color-canvas)');
  assert.equal(guessVar('--font-heading', d), 'var(--font-display)');
  assert.equal(guessVar('--radius-full', d), '9999px');
  assert.equal(guessVar('--hero-glow', d), null);
  assert.equal(guessVar('--color-tomato', d), null);
});

test('finishAgentHtml applies it to every model-written page', () => {
  const out = finishAgentHtml(page('section{padding:var(--space-20) 0}'), { photos: [] } as never);
  assert.match(out, /--space-20:5rem/);
});

test('pages with photos get the text-on-photo check once; pages without photos do not', async () => {
  const { withPhotoInk, PHOTO_INK } = await import('../lib/photoInk');
  const withImg = '<html><body><img src="https://image.pollinations.ai/prompt/x"><h1>Hi</h1></body></html>';
  const once = withPhotoInk(withImg);
  assert.ok(once.includes(PHOTO_INK) && once.indexOf(PHOTO_INK) < once.indexOf('</body>'));
  assert.equal(withPhotoInk(once), once);
  const bg = withPhotoInk('<html><head><style>.h{background-image:url(a.jpg)}</style></head><body><h1 class="h">Hi</h1></body></html>');
  assert.ok(bg.includes('data-di-ink'));
  const plain = '<html><body><h1>Hi</h1></body></html>';
  assert.equal(withPhotoInk(plain), plain);
});
