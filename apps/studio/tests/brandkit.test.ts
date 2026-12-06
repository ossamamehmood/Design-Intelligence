import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kitDesignMd, kitFromFile, kitFromPage, pickColours, toHex, withScheme } from '../lib/brandKit';

process.env.DI_GOOGLE_DESIGN = 'off'; // no network in tests: the local scheme is used

const site = `<!doctype html><html><head><title>Kiln Studio | Pottery in Lisbon</title><meta name="theme-color" content="#9a523c">
<link href="https://fonts.googleapis.com/css2?family=Fraunces:wght@400;700&family=Inter:wght@400&display=swap" rel="stylesheet">
<link rel="apple-touch-icon" href="/icons/logo-180.png">
<style>:root{--brand-primary:#9a523c;--ink:#211f1c;--paper:#f7f4ef}body{font-family:'Inter',sans-serif;color:#211f1c;background:#f7f4ef}h1,h2{font-family:'Fraunces',serif}.btn{background:#9a523c;border-radius:12px;color:#fff}.tag{background:rgb(46, 125, 107);border-radius:12px}</style></head>
<body><h1>Kiln</h1></body></html>`;

test('reads a brand kit from a page: primary, neutrals, fonts, radius, logo, name', () => {
  const k = kitFromPage(new URL('https://kiln.studio/'), site, '')!;
  assert.equal(k.name, 'Kiln Studio');
  assert.equal(k.primary, '#9a523c');
  assert.equal(k.accent, '#2e7d6b');
  assert.ok(k.neutrals.includes('#211f1c') && k.neutrals.includes('#f7f4ef'));
  assert.equal(k.fonts.display, 'Fraunces');
  assert.equal(k.radius, '12px');
  assert.equal(k.logo, 'https://kiln.studio/icons/logo-180.png');
});

test('reads a kit from a tokens file and a DESIGN.md', () => {
  const json = kitFromFile('tokens.json', JSON.stringify({ color: { primary: '#0b6bcb', text: '#101418', bg: '#ffffff' }, fontFamily: { display: 'Sora', body: 'Manrope' }, radius: '8px' }))!;
  assert.equal(json.primary, '#0b6bcb');
  assert.deepEqual([json.fonts.display, json.fonts.body], ['Sora', 'Manrope']);
  const md = kitFromFile('DESIGN.md', '---\nname: Tidewell\n---\n# Tidewell\n- Primary: #00758d\n- Display: Bebas Neue\n- Body: Inter\nText #080c0d on #f3f6f6')!;
  assert.equal(md.name, 'Tidewell');
  assert.equal(md.primary, '#00758d');
  assert.equal(md.fonts.display, 'Bebas Neue');
});

test('colour parsing and picking', () => {
  assert.equal(toHex('#abc'), '#aabbcc');
  assert.equal(toHex('rgb(255, 0, 128)'), '#ff0080');
  assert.equal(toHex('rgba(0,0,0,0.1)'), null);
  assert.equal(toHex('hsl(0, 100%, 50%)'), '#ff0000');
  assert.equal(pickColours(['#ffffff', '#ffffff', '#000000', '#e11d48'])!.primary, '#e11d48');
});

test('a kit gets a full scheme even when Google is unreachable, and reads as a DESIGN.md', async () => {
  const k = await withScheme(kitFromPage(new URL('https://kiln.studio/'), site, '')!);
  assert.equal(k.schemeVia, 'local');
  assert.ok(k.scheme?.primary && k.scheme.on_primary && k.scheme.background);
  const md = kitDesignMd(k);
  assert.match(md, /^---\nname: Kiln Studio\n---/);
  assert.match(md, /Primary: #9a523c/);
  assert.match(md, /Display: Fraunces\n/);
  assert.match(md, /Corner radius: 12px/);
});
