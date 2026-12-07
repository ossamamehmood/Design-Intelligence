/**
 * Re-captures the live showcase sites (lib/liveSites.ts) as full-page screenshots, for "Scroll the pages it built".
 *
 *   npx tsx scripts/live-shots.mts --out <dir>
 *
 * <dir> holds <id>-long.webp and index.json. A site is shot again only when its content fingerprint (visible text,
 * image sources and title) changed since the last run, so the daily workflow commits nothing on a quiet day. A site
 * that is down, empty or blank keeps its last good image. Run by .github/workflows/live-shots.yml.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { LIVE_SITES } from '../lib/liveSites.ts';

const out = process.argv[process.argv.indexOf('--out') + 1];
if (!out || out.startsWith('--')) throw new Error('usage: live-shots.mts --out <dir>');
mkdirSync(out, { recursive: true });
const indexFile = join(out, 'index.json');
type Entry = { hash: string; shotAt: string; height: number };
const index: Record<string, Entry> = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')) : {};
const force = process.argv.includes('--force');
const MAX_H = 14_000;

const browser = await chromium.launch();
let changed = 0;
for (const site of LIVE_SITES) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  try {
    const res = await page.goto(site.url, { waitUntil: 'networkidle', timeout: 60_000 });
    if (!res || !res.ok()) throw new Error(`HTTP ${res?.status() ?? 'no response'}`);
    // Scroll through once so lazy images and scroll reveals load, then come back to the top.
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += 700) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(1500);
    // Freeze motion and show anything still waiting to fade in, so the shot is complete and repeatable.
    await page.addStyleTag({ content: '*,*::before,*::after{animation-delay:-60s!important;animation-play-state:paused!important;transition:none!important;caret-color:transparent!important}' });
    await page.evaluate(() => document.querySelectorAll<HTMLElement>('*').forEach((e) => { if (Number(getComputedStyle(e).opacity) === 0 && e.getBoundingClientRect().height > 0 && e.children.length < 50) e.style.opacity = '1'; }));
    const probe = await page.evaluate(() => ({
      text: document.body.innerText.replace(/\s+/g, ' ').trim(),
      // Live counters and clocks change every visit; digits are left out of the fingerprint so they don't count as a change.
      stable: document.body.innerText.replace(/[0-9]/g, '').replace(/\s+/g, ' ').trim(),
      imgs: [...document.images].map((i) => i.currentSrc || i.src).join('|'),
      title: document.title,
      height: document.documentElement.scrollHeight,
    }));
    if (probe.text.length < 200 || probe.height < 900) throw new Error(`looks empty (${probe.text.length} chars, ${probe.height}px)`);
    const hash = createHash('sha256').update(probe.title + '\n' + probe.stable + '\n' + probe.imgs).digest('hex').slice(0, 16);
    const file = join(out, `${site.id}-long.webp`);
    if (!force && index[site.id]?.hash === hash && existsSync(file)) { console.log(`${site.id}: unchanged`); continue; }
    const h = Math.min(probe.height, MAX_H);
    const png = await page.screenshot({ clip: { x: 0, y: 0, width: 1440, height: h }, fullPage: true });
    const webp = await sharp(png).resize({ width: 960 }).webp({ quality: 66 }).toBuffer();
    writeFileSync(file, webp);
    index[site.id] = { hash, shotAt: new Date().toISOString(), height: h };
    changed++;
    console.log(`${site.id}: captured ${h}px, ${Math.round(webp.length / 1024)} KB`);
  } catch (e) {
    console.log(`${site.id}: kept the last image (${(e as Error).message})`);
  } finally {
    await page.close();
  }
}
await browser.close();
writeFileSync(indexFile, JSON.stringify(index, null, 1) + '\n');
console.log(`${changed} changed`);
