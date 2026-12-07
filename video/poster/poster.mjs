// Renders poster/poster.html to apps/studio/public/film/poster.jpg (1920x1080), the frame the landing page shows
// before the film plays. Needs Playwright with Chromium: `npm i --no-save playwright && npx playwright install chromium`.
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, '../../apps/studio/public/film/poster.jpg');
const { chromium } = await import('playwright');
const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto('file://' + path.join(here, 'poster.html'), { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: out, type: 'jpeg', quality: 86 });
await browser.close();
console.log('Wrote', out);
