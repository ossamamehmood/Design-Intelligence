import { test } from 'node:test';
import assert from 'node:assert/strict';
import { a11yStatic, withContrastCss } from '../lib/a11yFix';
import { withBridge } from '../lib/client/bridge';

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

test('contrast fixes are measured in the page and pass AA once applied', async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const p = await b.newPage();
    const ask = (type: string) => p.evaluate((t: string) => new Promise<any>((res) => {
      addEventListener('message', (e) => { const m = (e as MessageEvent).data; if (m?.__di && m.type === t && ('score' in m || 'css' in m)) res(m); });
      postMessage({ __di: 1, type: t, id: 'x' }, '*');
      setTimeout(() => res(null), 8000);
    }), type);
    await p.setContent(withBridge(page, 'http://localhost'), { waitUntil: 'load' });
    await p.waitForTimeout(300);
    const before = await ask('audit');
    assert.ok(before.issues.some((i: any) => i.rule === 'contrast'));
    const fix = await ask('a11yfix');
    assert.equal(fix.count, 2);
    const fixed = withContrastCss(a11yStatic(page).html, fix.css);
    await p.setContent(withBridge(fixed, 'http://localhost'), { waitUntil: 'load' });
    await p.waitForTimeout(300);
    const after = await ask('audit');
    assert.ok(!after.issues.some((i: any) => i.rule === 'contrast'), JSON.stringify(after.issues));
    assert.ok(after.score >= before.score);
  } finally {
    await b.close();
  }
});
