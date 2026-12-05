'use client';
/**
 * One image queue for every preview on the page. The same picture is fetched once, the design being looked at asks
 * first, and a rate-limit reply (which comes with a placeholder picture) is never shown: only a real image is handed
 * back.
 *
 * Two lanes. The fast lane runs a few at a time: first DI's own photo route (/api/photo: whichever free image sources
 * the site has keys for, cached on the CDN), then free Hugging Face Spaces called from this browser on the visitor's
 * own free GPU allowance. What neither can serve falls to the keyless Pollinations URL, which adds a watermark and
 * allows about one picture per visitor every 45 seconds, so that lane runs one at a time, in priority order.
 */
import { fromBrowserSpaces } from './spaces';

type Job = { url: string; prio: number; resolve: (b: Blob | null) => void };
const cache = new Map<string, Promise<Blob | null>>();
const fast = new Map<string, Job>();
const slow = new Map<string, Job>();
const FAST_AT_ONCE = 3;
let fastRunning = 0;
let slowBusy = false;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const next = (q: Map<string, Job>) => [...q.values()].sort((a, b) => a.prio - b.prio)[0];

let ownRoute = true;
async function fromOwnRoute(url: string): Promise<Blob | null> {
  if (!ownRoute || !/^https:\/\/image\.pollinations\.ai\/prompt\//.test(url)) return null;
  try {
    const r = await fetch(`/api/photo?u=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(65_000) });
    if (r.status === 400 || r.status === 403) ownRoute = false; // this deployment can't serve photos: stop asking
    if (r.status === 404 && !r.headers.get('x-di-photo-miss')) ownRoute = false; // no image keys on this site
    const ct = r.headers.get('content-type') ?? '';
    return r.ok && ct.startsWith('image') ? await r.blob() : null;
  } catch {
    return null;
  }
}

async function fromKeyless(url: string): Promise<Blob | null> {
  for (let n = 0; n < 6; n++) {
    try {
      const r = await fetch(url);
      const ct = r.headers.get('content-type') ?? '';
      if (r.status === 200 && ct.startsWith('image')) return await r.blob();
      if (r.status === 403 || r.status === 400) return null; // refused outright (e.g. a localhost origin): no point retrying
      const ra = Number(r.headers.get('retry-after') ?? 0) * 1000;
      await sleep(Math.max(ra, r.status === 503 ? 12_000 : 46_000) + Math.random() * 3000);
    } catch {
      await sleep(20_000);
    }
  }
  return null;
}

function pumpFast() {
  while (fastRunning < FAST_AT_ONCE && fast.size) {
    const job = next(fast);
    fast.delete(job.url);
    fastRunning++;
    void fromOwnRoute(job.url).then(async (own) => {
      const blob = own ?? (await fromBrowserSpaces(job.url).catch(() => null));
      fastRunning--;
      if (blob) job.resolve(blob);
      else {
        slow.set(job.url, job);
        void pumpSlow();
      }
      pumpFast();
    });
  }
}

async function pumpSlow() {
  if (slowBusy) return;
  slowBusy = true;
  while (slow.size) {
    const job = next(slow);
    slow.delete(job.url);
    job.resolve(await fromKeyless(job.url));
  }
  slowBusy = false;
}

/** prio 0 = the design being looked at, 1 = thumbnails. Asking again with a better priority moves it up. */
export function loadImage(url: string, prio: number): Promise<Blob | null> {
  const queued = fast.get(url) ?? slow.get(url);
  if (queued) queued.prio = Math.min(queued.prio, prio);
  let p = cache.get(url);
  if (!p) {
    p = new Promise<Blob | null>((resolve) => fast.set(url, { url, prio, resolve }));
    cache.set(url, p);
    pumpFast();
  }
  return p;
}
