// Renders the PNG side of the brand pack (app icons and the social card) from the SVGs in assets/brand.
//   node scripts/brand/render_png.mjs
// Needs Playwright with Chromium. Fonts load from Google Fonts, so run it online.
import { createRequire } from 'node:module';
import { readFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require(process.env.PW || 'playwright'); }
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BRAND = join(ROOT, 'assets', 'brand');
const PUBLIC = join(ROOT, 'apps', 'studio', 'public');
const svg = (f) => readFileSync(join(BRAND, f), 'utf8');

const FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Host+Grotesk:wght@400..700&family=Geist+Mono:wght@400;500&display=block">';
const page = (w, h, body, css = '') => `<!doctype html><html><head>${FONTS}<style>html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden}${css}</style></head><body>${body}</body></html>`;

// Apple masks its own corners, so the touch icon is full bleed.
const TOUCH = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="180" height="180"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#02FEDC"/><stop offset=".5" stop-color="#5A5CFF"/><stop offset="1" stop-color="#F502FD"/></linearGradient></defs><rect width="128" height="128" fill="#0B0D14"/><rect x="24" y="40" width="40" height="48" fill="#F2F4F8"/><path d="M71 40a24 24 0 0 1 0 48z" fill="url(#g)"/></svg>`;

const OG = page(1200, 630, `
<div class="og">
  <div class="ruler"><span>0</span><span>240</span><span>480</span><span>720</span><span>960</span><span>1200</span></div>
  <div class="brand">${svg('di-mark-glyph.svg').replace(/width="128" height="128"/, 'width="44" height="44"')}<b>Design Intelligence</b></div>
  <div class="sel">
    <h1>Brief in.<i></i><br><span>Finished design out.</span></h1>
    <em>H1</em>
    <s class="h tl"></s><s class="h tr"></s><s class="h bl"></s><s class="h br"></s>
  </div>
  <div class="foot"><span><i></i>Free models · No API keys · Works inside any AI</span><span>di-studio.vercel.app</span></div>
</div>`, `
.og{position:relative;width:1200px;height:630px;box-sizing:border-box;padding:64px 72px;background:radial-gradient(circle at 1px 1px,rgba(160,170,195,.16) 1px,transparent 0) 0 0/24px 24px,#07080F;color:#F2F4F8;font-family:'Host Grotesk',sans-serif;display:flex;flex-direction:column}
.ruler{position:absolute;left:0;right:0;top:0;height:26px;border-bottom:1px solid rgba(160,170,195,.2);font:500 11px 'Geist Mono',monospace;color:#737B90;background:repeating-linear-gradient(90deg,rgba(160,170,195,.3) 0 1px,transparent 1px 40px) bottom/100% 6px no-repeat}
.ruler span{position:absolute;top:6px}.ruler span:nth-child(1){left:6px}.ruler span:nth-child(2){left:240px}.ruler span:nth-child(3){left:480px}.ruler span:nth-child(4){left:720px}.ruler span:nth-child(5){left:960px}.ruler span:nth-child(6){right:6px}
.brand{display:flex;align-items:center;gap:12px;margin-top:10px}.brand b{font-weight:600;font-size:26px;letter-spacing:-.03em}
.sel{position:relative;margin-top:auto;margin-bottom:auto;align-self:flex-start;padding:10px 14px;outline:1.5px solid #7577FF}
h1{margin:0;font-weight:580;font-size:112px;line-height:.98;letter-spacing:-.055em}
h1 span{color:#A3ABBD}
h1 i{display:inline-block;width:9px;height:92px;margin-left:10px;vertical-align:-6px;border-radius:2px;background:linear-gradient(180deg,#02FEDC,#5A5CFF 55%,#F502FD)}
em{position:absolute;right:-1px;top:calc(100% + 8px);font:500 13px 'Geist Mono',monospace;font-style:normal;color:#fff;background:#F24DF7;padding:4px 7px;border-radius:4px}
.h{position:absolute;width:9px;height:9px;background:#07080F;border:1.5px solid #7577FF;box-sizing:border-box}.tl{left:-5px;top:-5px}.tr{right:-5px;top:-5px}.bl{left:-5px;bottom:-5px}.br{right:-5px;bottom:-5px}
.foot{display:flex;justify-content:space-between;font:500 17px 'Geist Mono',monospace;color:#A3ABBD}
.foot i{display:inline-block;width:9px;height:9px;border-radius:50%;background:#2BF5D8;margin-right:12px;box-shadow:0 0 0 4px rgba(43,245,216,.2)}`);

const JOBS = [
  { out: 'icon-512.png', w: 512, h: 512, html: page(512, 512, svg('di-mark.svg').replace(/width="128" height="128"/, 'width="512" height="512"')) },
  { out: 'icon-192.png', w: 192, h: 192, html: page(192, 192, svg('di-mark.svg').replace(/width="128" height="128"/, 'width="192" height="192"')) },
  { out: 'apple-touch-icon.png', w: 180, h: 180, html: page(180, 180, TOUCH) },
  { out: 'og.png', w: 1200, h: 630, html: OG },
];

const browser = await pw.chromium.launch();
for (const j of JOBS) {
  const p = await browser.newPage({ viewport: { width: j.w, height: j.h } });
  await p.setContent(j.html, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  // The selection label shows the headline frame's real size, measured after the fonts load.
  await p.evaluate(() => { const s = document.querySelector('.sel'); const e = s && s.querySelector('em'); if (e) { const r = s.getBoundingClientRect(); e.textContent = `H1 · ${Math.round(r.width)} × ${Math.round(r.height)}`; } });
  await p.screenshot({ path: join(BRAND, j.out), omitBackground: j.out.startsWith('icon') });
  await p.close();
  console.log('wrote', j.out);
}
await browser.close();

// Copy the web-facing files into the Studio.
for (const f of ['icon-512.png', 'icon-192.png', 'apple-touch-icon.png', 'og.png', 'favicon.svg']) copyFileSync(join(BRAND, f), join(PUBLIC, f));
console.log('copied icons, social card and favicon to apps/studio/public');
