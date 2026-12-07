'use client';
import type { KeyConfig } from '../providers';
import type { PlanInfo } from './store';

export interface GenerateRequest {
  mode: 'generate' | 'refine';
  brief: string;
  kind: string;
  concept: number;
  brandColor?: string;
  theme: 'auto' | 'light' | 'dark';
  keys: KeyConfig[];
  cooldown: Record<string, number>;
  offset?: number;
  html?: string;
  instruction?: string;
  issues?: string[];
  arm?: string;
  useFree?: boolean;
  best?: boolean;
  /** A fresh design's theme: fill (solid, gradient), radius, font pairing. */
  style?: Record<string, unknown>;
  look?: string;
  lang?: string;
  prefer?: string;
  /** The current design's content JSON: refines of a composed design edit this instead of the HTML. */
  content?: unknown;
  engine?: 'agent' | 'compose' | 'freeform';
  /** The user's own reference: a website URL, a DESIGN.md or an image (data URL). */
  reference?: { kind: 'url' | 'md' | 'image'; value: string; name?: string };
}

export interface StreamHandlers {
  plan?: (p: PlanInfo) => void;
  direct?: (d: { plan: string }) => void;
  model?: (m: { provider: string; providerName: string; model: string; attempt: number; keyId: string }) => void;
  delta?: (text: string) => void;
  /** A complete design from DI's own content, sent before any model replies (instant first paint). */
  draft?: (html: string) => void;
  rotate?: (r: { keyId: string; provider: string; model: string; kind: string; message: string; cooldownMs: number; partial: boolean; keep?: boolean }) => void;
  done?: (d: { did?: string; html: string; provider: string; model: string; keyId: string; quality?: number; seconds?: number; content?: unknown; composed?: boolean; fix?: string[]; issues?: string[]; reference?: { name: string; named: boolean; via?: string; read?: string; seen?: { sheets: number; cssKb: number; shot: boolean } } | null; referenceNote?: string }) => void;
  /** Best mode: another model's finished design, after the first. The Studio's critic compares the two. */
  alternate?: (a: { html: string; provider: string; model: string; keyId: string; quality?: number; content?: unknown }) => void;
  error?: (message: string) => void;
  /** The first try didn't finish (busy models, a dropped connection): DI is starting again on backup models. */
  retrying?: (n: number, why: string) => void;
}

type Try = { ok: true } | { ok: false; retry: boolean; message: string };

/** Errors that a second try can fix: busy or failing models, a dropped connection, a server hiccup. */
export const transient = (message: string) => /none finished|no model is available|models (are|may be) busy|busy|try again in a minute|connection dropped|network error|request failed \(5\d\d\)/i.test(message);

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((r) => {
    const t = setTimeout(r, ms);
    signal?.addEventListener('abort', () => (clearTimeout(t), r()), { once: true });
  });

/**
 * Streams one design. If a try ends without a design for a reason that can pass (every free model busy, the
 * connection dropped, the server cut off), DI tries again by itself, up to twice, before telling the user.
 */
export async function generate(req: GenerateRequest, h: StreamHandlers, signal?: AbortSignal, tries = 3) {
  for (let n = 1; ; n++) {
    const r = await generateOnce(req, h, signal);
    if (r.ok || signal?.aborted) return;
    if (!r.retry || n >= tries) {
      h.error?.(r.message);
      return;
    }
    if (h.retrying) h.retrying(n, r.message);
    else h.rotate?.({ keyId: 'house', provider: 'DI', model: 'backup models', kind: 'busy', message: r.message, cooldownMs: 0, partial: false, keep: false });
    await wait(n === 1 ? 2500 : 8000, signal);
    if (signal?.aborted) return;
  }
}

async function generateOnce(req: GenerateRequest, h: StreamHandlers, signal?: AbortSignal): Promise<Try> {
  let res: Response;
  try {
    res = await fetch('/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(req), signal });
  } catch (e) {
    if ((e as Error).name === 'AbortError') return { ok: true };
    return { ok: false, retry: true, message: 'Network error. Check your connection.' };
  }
  if (!res.ok || !res.body) {
    const j = await res.json().catch(() => ({}));
    const message = (j as { error?: string }).error ?? `Request failed (${res.status})`;
    return { ok: false, retry: res.status >= 500 || transient(message), message };
  }
  let finished = false;
  let failed: string | null = null;
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i: number;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i);
        buf = buf.slice(i + 2);
        const ev = chunk.match(/^event: (.+)$/m)?.[1];
        const data = chunk.match(/^data: (.*)$/m)?.[1];
        if (!ev || !data) continue;
        const d = JSON.parse(data);
        if (ev === 'plan') h.plan?.(d);
        else if (ev === 'direct') h.direct?.(d);
        else if (ev === 'model') h.model?.(d);
        else if (ev === 'delta') h.delta?.(d.t);
        else if (ev === 'draft') h.draft?.(d.html);
        else if (ev === 'rotate') h.rotate?.(d);
        else if (ev === 'done') {
          finished = true;
          h.done?.(d);
        } else if (ev === 'alternate') h.alternate?.(d);
        else if (ev === 'error') failed = String(d.message ?? 'Something went wrong.');
      }
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError' || finished) return { ok: true };
    return { ok: false, retry: true, message: 'The connection dropped mid-design. Try again.' };
  }
  if (finished) return { ok: true };
  if (failed) return { ok: false, retry: transient(failed), message: failed };
  // The stream ended with neither a design nor an error: the server was cut off. Never leave the user waiting.
  return { ok: false, retry: true, message: 'The connection dropped mid-design. Try again.' };
}
