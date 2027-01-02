'use client';
/**
 * Anonymous learning events from the Studio: picks, exports, refines and ratings. Batched, sent with
 * sendBeacon when the tab hides, never containing brief text, names or keys.
 */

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
  if (typeof window === 'undefined') return;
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

const ASKS: Array<[string, RegExp]> = [
  ['weak-type', /\b(fonts?|typograph\w*|headline|heading|title)\b.*\b(bigger|larger|bolder|stronger|change|better)|\b(bigger|larger|bolder)\b.*\b(fonts?|headline|heading|title|text|type)\b/],
  ['bad-color', /\b(colou?rs?|palette)\b/],
  ['cramped', /\b(cramped|crowded|busy|cluttered|breathing room|more (white ?)?space|too (dense|tight))\b/],
  ['too-empty', /\b(empty|sparse|more (content|detail|sections?))\b/],
  ['too-much-motion', /\b(less|remove|stop|reduce)\b.*\b(motion|animations?)\b|\bcalmer\b/],
  ['broken-mobile', /\b(mobile|phone|responsive)\b|overflow/],
  ['low-contrast', /\b(contrast|readab\w*|legib\w*|hard to read|can'?t (read|see))\b/],
  ['too-generic', /\b(generic|boring|plain|template|bland|unique|distinctive)\b/],
  ['bad-copy', /\b(copy|wording|rewrite|wordy|shorter text)\b/],
];

/** What a refine asks to fix, in DI's fixed tags. Only the tags are sent, never the words. */
export function askTags(text: string): string[] {
  const t = text.toLowerCase();
  return ASKS.filter(([, re]) => re.test(t)).map(([tag]) => tag);
}
