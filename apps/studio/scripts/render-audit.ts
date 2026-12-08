/**
 * Renders a design in Chromium and runs the same audit the Studio preview uses (lib/client/bridge). Returns the
 * audit score and issues, and a compact JPEG of the first screens for DI's visual critic. Shared by the model
 * sweep (test-free-models.ts) and the fixed eval set (eval-designs.ts).
 */
import type { Browser } from 'playwright';
import { withBridge } from '../lib/client/bridge';
import { KINDS } from '../lib/prompt';

export async function audit(browser: Browser, html: string, kind: string, shot?: string, opts: { fonts?: boolean } = {}): Promise<{ score: number; issues: string[]; serious: string[]; jpeg?: string }> {
  // Each format's own canvas width (a 1080px story rendered in a 1440px window looked broken to the critic).
  const k = KINDS.find((x) => x.id === kind);
  const width = k?.width ?? 1440;
  // A fixed canvas opens at its own height, as the Studio shows it; pages at a laptop's.
  const page = await browser.newPage({ viewport: { width, height: k?.height && !k.responsive ? k.height : 900 } });
  try {
    // Fonts come from Google Fonts. The model sweep skips them (speed); di-bench loads them, because type is half of
    // what the critic is judging.
    if (!opts.fonts) await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
    await page.setContent(withBridge(html, 'http://localhost'), { waitUntil: 'load', timeout: 30_000 });
    await page.waitForTimeout(600);
    if (opts.fonts) await page.evaluate(() => Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 8000))])).catch(() => undefined);
    // DI's loader fetches generated photos one at a time after load. Wait for the ones in the first screens (what the
    // critic sees), or an empty photo slot gets judged as an unfinished design.
    await page
      .waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>('img[data-di-src]')].filter((i) => i.getBoundingClientRect().top < 1800).every((i) => i.classList.contains('in') || (i.complete && i.naturalWidth > 1)), null, { timeout: 60_000, polling: 500 })
      .catch(() => undefined);
    const r = await page.evaluate(
      () =>
        new Promise<{ score: number; issues: Array<{ msg: string; sev?: string; rule?: string }> }>((resolve) => {
          addEventListener('message', (e) => {
            const m = (e as MessageEvent).data;
            if (m?.__di && m.type === 'audit' && typeof m.score === 'number') resolve(m);
          });
          postMessage({ __di: 1, type: 'audit' }, '*');
          setTimeout(() => resolve({ score: -1, issues: [{ msg: 'audit timed out' }] }), 8000);
        })
    );
    // Show what a reveal animation still hides, as the Studio does before every capture.
    await page.evaluate(() => postMessage({ __di: 1, type: 'reveal' }, '*'));
    await page.waitForTimeout(700);
    await page.evaluate(() => document.documentElement.classList.add('di-still')); // motion in its finished state
    if (shot) await page.screenshot({ path: shot, fullPage: kind !== 'landing', clip: kind === 'landing' ? { x: 0, y: 0, width, height: 2400 } : undefined }).catch(() => page.screenshot({ path: shot }));
    // What the critic sees: the first screens, as a compact JPEG.
    const tall = await page.evaluate(() => document.documentElement.scrollHeight);
    const jpeg = await page.screenshot({ type: 'jpeg', quality: 70, clip: { x: 0, y: 0, width, height: Math.min(tall, kind === 'landing' ? 2400 : 2000) } }).catch(() => null);
    // The issues the Studio fixes on its own, at once, after a design lands (components/studio/Studio.tsx).
    const serious = r.issues.filter((i) => i.sev === 'serious' && /^(overlap|clipped|js-error|overflow|empty-space)$/.test(i.rule ?? '')).map((i) => i.msg);
    return { score: r.score, issues: r.issues.map((i) => i.msg), serious, jpeg: jpeg ? `data:image/jpeg;base64,${jpeg.toString('base64')}` : undefined };
  } finally {
    await page.close();
  }
}
