'use client';
/**
 * One image queue for every preview on the page. Free image generation allows roughly one picture per visitor every
 * 45 seconds, so the main design asks first, thumbnails wait, the same picture is fetched once, and a rate-limit
 * reply (which comes with a placeholder picture) is never shown: only a real image is handed back.
 */
type Job = { url: string; prio: number; resolve: (b: Blob | null) => void };
const cache = new Map<string, Promise<Blob | null>>();
const jobs = new Map<string, Job>();
let busy = false;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * DI's own photo route first: it returns the same photo without a watermark when the site has a free key for it
 * (Pexels, FLUX on Hugging Face). One try per photo; a miss falls back to the original URL below.
 */
let ownRoute = true;
async function fromOwnRoute(url: string): Promise<Blob | null> {
  if (!ownRoute || !/^https:\/\/image\.pollinations\.ai\/prompt\//.test(url)) return null;
  try {
    const r = await fetch(`/api/photo?u=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(65_000) });
    if (r.status === 400 || r.status === 403) ownRoute = false; // this deployment can't serve photos: stop asking
    const ct = r.headers.get('content-type') ?? '';
    return r.ok && ct.startsWith('image') ? await r.blob() : null;
  } catch {
    return null;
  }
}

async function fetchImage(url: string): Promise<Blob | null> {
  const own = await fromOwnRoute(url);
  if (own) return own;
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

async function pump() {
  if (busy) return;
  busy = true;
  while (jobs.size) {
    const job = [...jobs.values()].sort((a, b) => a.prio - b.prio)[0];
    jobs.delete(job.url);
    job.resolve(await fetchImage(job.url));
  }
  busy = false;
}

/** prio 0 = the design being looked at, 1 = thumbnails. Asking again with a better priority moves it up. */
export function loadImage(url: string, prio: number): Promise<Blob | null> {
  const queued = jobs.get(url);
  if (queued) queued.prio = Math.min(queued.prio, prio);
  let p = cache.get(url);
  if (!p) {
    p = new Promise<Blob | null>((resolve) => jobs.set(url, { url, prio, resolve }));
    cache.set(url, p);
    void pump();
  }
  return p;
}
