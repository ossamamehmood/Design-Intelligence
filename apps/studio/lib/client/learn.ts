'use client';
/**
 * Anonymous learning events from the Studio: picks, exports, refines and ratings. Batched, sent with
 * sendBeacon when the tab hides, never containing brief text, names or keys. Turned off in Settings.
 */
import { loadSettings } from './store';

type Ev = Record<string, unknown> & { kind: 'rating' | 'pick' | 'export' | 'refine' };
let queue: Array<Ev & { v: 1; ts: string; source: 'studio' }> = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let wired = false;

function flush(useBeacon = false) {
  if (!queue.length) return;
  const body = JSON.stringify({ events: queue.splice(0, 50) });
  try {
    if (useBeacon && navigator.sendBeacon) navigator.sendBeacon('/api/learn', new Blob([body], { type: 'application/json' }));
    else void fetch('/api/learn', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => undefined);
  } catch {
    /* learning is best-effort */
  }
}

export function track(ev: Ev) {
  if (typeof window === 'undefined' || !loadSettings().shareFeedback) return;
  queue.push({ v: 1, ts: new Date().toISOString(), source: 'studio', ...ev });
  if (!wired) {
    wired = true;
    addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush(true));
    addEventListener('pagehide', () => flush(true));
  }
  if (queue.length >= 20) flush();
  else if (!timer) timer = setTimeout(() => { timer = null; flush(); }, 15_000);
}

/** "DI free · kilo · baidu/ernie-5.5" or "gemini · gemini-3-flash" → "kilo:baidu/ernie-5.5", the id learning uses. */
export function modelIdOf(label: string | undefined): string | undefined {
  const parts = (label ?? '').split(' · ').map((x) => x.trim()).filter(Boolean);
  if (parts.length < 2 || /^DI( theme)?$/.test(parts[parts.length - 2]) || parts[parts.length - 1] === 'composer') return undefined;
  return `${parts[parts.length - 2]}:${parts[parts.length - 1]}`.toLowerCase().slice(0, 80);
}
