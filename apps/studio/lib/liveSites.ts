/**
 * Real products shipped with DI's skills, shown first in "Scroll the pages it built". A site that allows framing shows
 * as the running site itself (liveFrames re-checks its headers every hour); otherwise its full-page screenshots
 * refresh themselves: the "DI live site shots" workflow re-captures each site every 3 hours, and only when its content
 * changed publishes a new image to the `di-learning` branch. /api/live-shot/<id> serves the newest image (cached for
 * at most 5 minutes) and falls back to the copy bundled in public/showcase/live. Only the ids listed here are ever fetched.
 */
export type LiveSite = { id: string; name: string; url: string; brief: string; palette: string[] };

export const LIVE_SITES: LiveSite[] = [
  { id: 'hourpath', name: 'HourPath', url: 'https://hourpath.vercel.app', brief: 'Project time tracking for agencies and studios: a timer, client budgets and reports.', palette: ['#F5F5F0', '#6B6C67'] },
  { id: 'leadpureai', name: 'LeadPure', url: 'https://leadpureai.vercel.app', brief: 'Email verification and list hygiene: check an inbox exists before you send.', palette: ['#07080F', '#2E3448'] },
  { id: 'minimsam', name: 'Minimsam', url: 'https://minimsam.vercel.app', brief: 'A studio that designs and builds modern websites and automation.', palette: ['#0A0510', '#373747'] },
  { id: 'nexorabeta', name: 'Nexora', url: 'https://nexorabeta.vercel.app', brief: 'A Windows PC maintenance and performance suite with privacy built in.', palette: ['#1F2047', '#101521', '#334A6B'] },
];

/** The origin DI's own pages are served from, the one a live site must let frame it. */
export const DI_ORIGIN = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') ?? 'https://di-studio.vercel.app';

/** Whether a site's response headers let DI's page show it in a frame: no X-Frame-Options DENY or SAMEORIGIN, and
 *  a CSP frame-ancestors (if any) that names * or DI's origin. */
export function framesAllowed(headers: Headers, origin = DI_ORIGIN): boolean {
  const xfo = (headers.get('x-frame-options') ?? '').trim().toLowerCase();
  if (xfo === 'deny' || xfo === 'sameorigin') return false;
  const csp = headers.get('content-security-policy') ?? '';
  const m = /(?:^|;)\s*frame-ancestors\s+([^;]*)/i.exec(csp);
  if (!m) return true;
  const list = m[1].trim().split(/\s+/);
  const host = origin.replace(/^https?:\/\//, '');
  return list.some((s) => s === '*' || s.replace(/\/$/, '') === origin || s === host || s === 'https:');
}

/** Which live sites DI can show live, checked against their real headers (the landing page re-asks every hour).
 *  A site that blocks framing, is down or is slow keeps its auto-refreshed screenshot. */
export async function liveFrames(): Promise<Record<string, boolean>> {
  const out: Record<string, boolean> = {};
  await Promise.all(LIVE_SITES.map(async (s) => {
    try {
      const res = await fetch(s.url, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(4000), next: { revalidate: 3600 } } as RequestInit);
      out[s.id] = res.ok && framesAllowed(res.headers);
    } catch {
      out[s.id] = false;
    }
  }));
  return out;
}
