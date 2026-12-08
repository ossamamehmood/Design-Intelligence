/**
 * The preview audit's empty-space checks, measured in a real page (npm run test:browser): a wide canvas whose right
 * half holds nothing is flagged, a centred layout is not, and text inside a panel that scrolls is not "cut".
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withBridge } from '../../lib/client/bridge';

type Audit = { score: number; issues: Array<{ rule: string; sev: string; msg: string }> };

async function audit(html: string, width: number, height: number): Promise<Audit> {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width, height } });
    await p.setContent(withBridge(html, 'http://localhost'), { waitUntil: 'load' });
    await p.waitForTimeout(400);
    return await p.evaluate(
      () =>
        new Promise<Audit>((resolve) => {
          addEventListener('message', (e) => { const m = (e as MessageEvent).data; if (m?.__di && m.type === 'audit' && typeof m.score === 'number') resolve(m); });
          postMessage({ __di: 1, type: 'audit' }, '*');
        })
    );
  } finally {
    await b.close();
  }
}

const canvas = (inner: string) => `<!doctype html><html><head><style>html,body{margin:0;width:1280px;height:720px;overflow:hidden;font:20px sans-serif;background:#f4f1ea}h1{font-size:96px;margin:0}</style></head><body>${inner}</body></html>`;

test('a wide canvas with an empty right half is flagged; a centred one is not', async () => {
  const left = await audit(canvas('<div style="position:absolute;left:80px;top:200px;width:460px"><h1>Thirty days</h1><p>One pan, every meal.</p></div>'), 1280, 720);
  const empty = left.issues.find((i) => i.rule === 'empty-space');
  assert.ok(empty, 'the empty half is reported');
  assert.equal(empty!.sev, 'serious');
  assert.match(empty!.msg, /column of \d+% of the canvas/);
  const centred = await audit(canvas('<div style="margin:200px auto 0;width:640px;text-align:center"><h1>Thirty days</h1><p>One pan, every meal.</p></div>'), 1280, 720);
  assert.equal(centred.issues.find((i) => /column/.test(i.msg)), undefined, 'even side margins are fine');
  const filled = await audit(canvas('<div style="position:absolute;left:80px;top:200px;width:460px"><h1>Thirty days</h1></div><img alt="" style="position:absolute;right:80px;top:120px;width:520px;height:480px;background:#c63">'), 1280, 720);
  assert.equal(filled.issues.find((i) => /column/.test(i.msg)), undefined, 'a visual in the right half fills it');
});

test('text in an app panel that scrolls is not reported as cut off', async () => {
  const rows = Array.from({ length: 40 }, (_, i) => `<p>Order ${i + 1}</p>`).join('');
  const app = `<!doctype html><html><head><style>html,body{margin:0;width:1440px;height:900px;overflow:hidden;font:16px sans-serif}.shell{display:grid;grid-template-columns:240px 1fr;height:100%}main{overflow-y:auto;padding:24px}</style></head><body><div class="shell"><nav>Menu</nav><main>${rows}</main></div></body></html>`;
  const r = await audit(app, 1440, 900);
  assert.equal(r.issues.find((i) => i.rule === 'clipped'), undefined);
});

test('a closed menu drawer parked off-screen is neither cut text nor sideways overflow; a too-wide row still is', async () => {
  const page = (inner: string) => `<!doctype html><html><head><style>body{margin:0;font:18px sans-serif}h1{font-size:64px}.drawer{position:fixed;inset:0;transform:translateX(100%);background:#111;color:#fff;padding:40px}</style></head><body><h1>Know the water</h1><p>Live tide forecasts.</p>${inner}</body></html>`;
  const parked = await audit(page('<div class="drawer"><a href="#a">How it works</a><a href="#b">Pricing</a></div>'), 1440, 900);
  assert.equal(parked.issues.find((i) => i.rule === 'clipped' || i.rule === 'overflow'), undefined, 'a closed drawer is hidden, not broken');
  const wide = await audit(page('<div style="width:2400px;display:flex;gap:40px"><p>One</p><p>Two</p></div>'), 1440, 900);
  assert.ok(wide.issues.find((i) => i.rule === 'overflow'), 'a row wider than the page scrolls sideways and is reported');
});
