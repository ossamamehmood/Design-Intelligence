/**
 * Layout audit: renders every composed landing page (sample briefs x three directions) and checks it at four widths
 * for clipped or broken words, text spilling out of its box, content past the page edge, overlapping siblings and
 * grid rows whose cards do not line up. Run: node scripts/layout-audit.mjs [out-dir] (needs Playwright).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] ?? fs.mkdtempSync(path.join(os.tmpdir(), 'di-layout-'));
fs.mkdirSync(out, { recursive: true });
// Render the pages with the real composer (TypeScript, so via tsx).
execFileSync('npx', ['tsx', path.join(here, 'layout-pages.mts'), out], { cwd: path.join(here, '..'), stdio: 'inherit' });

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(execFileSync('npm', ['root', '-g']).toString().trim(), 'playwright'))); }
const geom = fs.readFileSync(path.join(here, 'layout-geom.js'), 'utf8');
const b = await chromium.launch();
let bad = 0;
const widthsFor = (f) => {
  if (!f.startsWith('g')) return [1440, 1024, 768, 390];
  const m = /html,body\{margin:0;width:(\d+)px/.exec(fs.readFileSync(path.join(out, f), 'utf8'));
  return [m ? +m[1] : 1080];
};
for (const f of fs.readdirSync(out).filter((x) => x.endsWith('.html'))) for (const w of widthsFor(f)) {
  const p = await b.newPage({ viewport: { width: w, height: 900 } });
  await p.route(/^https?:/, (r) => r.abort());
  await p.goto('file://' + path.join(out, f));
  await p.evaluate(() => document.documentElement.classList.add('di-still'));
  await p.addScriptTag({ content: geom });
  const probs = await p.evaluate(() => window.__geom());
  if (probs.length) { bad += probs.length; console.log(`${f} @${w}\n  ` + probs.map((x) => x.join(' ')).join('\n  ')); }
  await p.close();
}
await b.close();
console.log(bad ? `${bad} layout problem(s)` : 'No layout problems');
process.exit(bad ? 1 : 0);
