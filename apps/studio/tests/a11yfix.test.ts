import { test } from 'node:test';
import assert from 'node:assert/strict';
import { a11yStatic } from '../lib/a11yFix';

const page = `<!doctype html><html><head><style>body{background:#ffffff;font:16px sans-serif}.dim{color:#bbbbbb}.dark{background:#111;color:#444;padding:20px}</style></head><body>
<h1>Title</h1><p class="dim">Hard to read grey text on white</p><div class="dark"><p>Dark grey on near black</p></div><p>Fine text</p>
<img src="a.png"><button title="Close"><svg viewBox="0 0 10 10"><path d="M0 0L10 10"/></svg></button><a href="#"><svg><title>Home</title></svg></a></body></html>`;

test('static fixes: lang, alt, icon names, focus ring', () => {
  const r = a11yStatic(page);
  assert.match(r.html, /<html lang="en">/);
  assert.match(r.html, /<img alt="" src="a.png">/);
  assert.match(r.html, /<button aria-label="Close" title="Close">/);
  assert.match(r.html, /<a aria-label="Home" href="#">/);
  assert.match(r.html, /:focus-visible\{outline/);
  assert.equal(r.fixed.length, 4);
  assert.equal(a11yStatic(r.html).fixed.length, 0, 'running it again changes nothing');
});
