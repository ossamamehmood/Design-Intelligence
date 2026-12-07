/**
 * DI's in-chat app, run inside a stand-in chat host: it must start the MCP Apps handshake, draw the design it is
 * handed in a sandboxed frame, and ask the host to open DI Studio when the button is pressed.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APP_HTML, appMeta } from '../../lib/mcpApp';

test('the in-chat app shakes hands, draws the design and opens DI Studio through the host', async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 900, height: 1200 } });
    await p.setContent('<!doctype html><body><iframe id="app" style="width:640px;height:900px;border:0"></iframe></body>');
    const meta = appMeta('<!doctype html><html><body style="margin:0"><h1 id="mark">Halden autumn glaze</h1></body></html>', { studioUrl: 'https://di-studio.vercel.app/studio#d=abc', width: 1080, height: 1350, label: 'Instagram post' });
    await p.evaluate(
      `(() => {
        window.seen = [];
        addEventListener('message', (e) => {
          const m = e.data; if (!m || m.jsonrpc !== '2.0') return;
          window.seen.push(m.method || 'reply');
          const app = document.getElementById('app').contentWindow;
          if (m.method === 'ui/initialize') app.postMessage({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2026-01-26', hostInfo: { name: 'test-host' } } }, '*');
          if (m.method === 'ui/notifications/initialized') app.postMessage({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { content: [], _meta: ${JSON.stringify(meta)} } }, '*');
          if (m.method === 'ui/open-link') { window.opened = m.params.url; app.postMessage({ jsonrpc: '2.0', id: m.id, result: {} }, '*'); }
        });
        document.getElementById('app').srcdoc = ${JSON.stringify(APP_HTML)};
      })()`
    );
    const app = p.frameLocator('#app');
    await app.locator('#stage iframe').waitFor({ timeout: 8000 });
    const inner = p.frameLocator('#app').frameLocator('#stage iframe');
    assert.equal(await inner.locator('#mark').textContent(), 'Halden autumn glaze');
    assert.equal(await app.locator('#stage iframe').getAttribute('sandbox'), 'allow-scripts');
    assert.match((await app.locator('#meta').textContent()) ?? '', /Instagram post · 1080×1350/);
    await app.locator('#open').click();
    await p.waitForFunction('window.opened', null, { timeout: 4000 });
    assert.equal(await p.evaluate('window.opened'), 'https://di-studio.vercel.app/studio#d=abc');
    const seen: string[] = await p.evaluate('window.seen');
    assert.ok(seen.includes('ui/initialize') && seen.includes('ui/notifications/initialized'));
  } finally {
    await b.close();
  }
});
