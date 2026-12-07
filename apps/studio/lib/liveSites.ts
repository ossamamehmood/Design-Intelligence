/**
 * Real products shipped with DI's skills, shown first in "Scroll the pages it built". Their full-page screenshots
 * refresh themselves: the "DI live site shots" workflow re-captures each site once a day, and only when its content
 * changed publishes a new image to the `di-learning` branch. /api/live-shot/<id> serves the newest image (cached for
 * an hour) and falls back to the copy bundled in public/showcase/live. Only the ids listed here are ever fetched.
 */
export type LiveSite = { id: string; name: string; url: string; brief: string; palette: string[] };

export const LIVE_SITES: LiveSite[] = [
  { id: 'hourpath', name: 'HourPath', url: 'https://hourpath.vercel.app', brief: 'Project time tracking for agencies and studios: a timer, client budgets and reports.', palette: ['#F5F5F0', '#6B6C67'] },
  { id: 'leadpureai', name: 'LeadPure', url: 'https://leadpureai.vercel.app', brief: 'Email verification and list hygiene: check an inbox exists before you send.', palette: ['#07080F', '#2E3448'] },
  { id: 'minimsam', name: 'Minimsam', url: 'https://minimsam.vercel.app', brief: 'A studio that designs and builds modern websites and automation.', palette: ['#0A0510', '#373747'] },
  { id: 'nexorabeta', name: 'Nexora', url: 'https://nexorabeta.vercel.app', brief: 'A Windows PC maintenance and performance suite with privacy built in.', palette: ['#1F2047', '#101521', '#334A6B'] },
];
