import { test } from 'node:test';
import assert from 'node:assert/strict';
import { googleFontsIn, selfHostFonts } from '../lib/client/selfHost';

const page = `<!doctype html><html><head><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,700&amp;family=Inter:wght@400;500&amp;family=Nope+Sans:wght@400&display=swap"></head><body><h1>Hi</h1></body></html>`;

test('reads families, weights and ranges from a Google Fonts link', () => {
  const w = googleFontsIn(page);
  assert.deepEqual(w.map((x) => [x.family, x.weights]), [['Fraunces', [400, 700]], ['Inter', [400, 500]], ['Nope Sans', [400]]]);
});

test('embeds what Fontsource serves and keeps a Google link for the rest', async () => {
  const asked: string[] = [];
  const fake = (async (url: string) => {
    asked.push(url);
    if (url.includes('/nope-sans@')) return new Response('missing', { status: 404 });
    return new Response(new Uint8Array([119, 79, 70, 50, 1, 2, 3]));
  }) as unknown as typeof fetch;
  const r = await selfHostFonts(page, fake);
  assert.deepEqual(r.hosted, ['Fraunces', 'Inter']);
  assert.deepEqual(r.kept, ['Nope Sans']);
  assert.ok(asked.some((u) => u.endsWith('/fraunces@latest/latin-700-normal.woff2')));
  assert.match(r.html, /@font-face\{font-family:'Fraunces';font-style:normal;font-weight:700;font-display:swap;src:url\(data:font\/woff2;base64,/);
  assert.match(r.html, /family=Nope\+Sans:wght@400/);
  assert.doesNotMatch(r.html, /family=Fraunces/);
  assert.equal((r.html.match(/fonts\.googleapis\.com\/css2/g) ?? []).length, 1);
});

test('an export with nothing reachable is left exactly as it was', async () => {
  const down = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
  const r = await selfHostFonts(page, down);
  assert.equal(r.html, page);
  assert.equal(r.hosted.length, 0);
});
