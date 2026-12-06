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
  prefer?: string;
  /** The current design's content JSON: refines of a composed design edit this instead of the HTML. */
  content?: unknown;
  engine?: 'agent' | 'compose' | 'freeform';
  /** The user's own reference: a website URL, a DESIGN.md or an image (data URL). */
  reference?: { kind: 'url' | 'md' | 'image'; value: string; name?: string };
}

export interface StreamHandlers {
  plan?: (p: PlanInfo) => void;
  model?: (m: { provider: string; providerName: string; model: string; attempt: number; keyId: string }) => void;
  delta?: (text: string) => void;
  /** A complete design from DI's own content, sent before any model replies (instant first paint). */
  draft?: (html: string) => void;
  rotate?: (r: { keyId: string; provider: string; model: string; kind: string; message: string; cooldownMs: number; partial: boolean; keep?: boolean }) => void;
  done?: (d: { html: string; provider: string; model: string; keyId: string; quality?: number; seconds?: number; content?: unknown; composed?: boolean; fix?: string[]; issues?: string[]; reference?: { name: string; named: boolean; via?: string } | null; referenceNote?: string }) => void;
  /** Best mode: another model's finished design, after the first. The Studio's critic compares the two. */
  alternate?: (a: { html: string; provider: string; model: string; keyId: string; quality?: number; content?: unknown }) => void;
  error?: (message: string) => void;
}

export async function generate(req: GenerateRequest, h: StreamHandlers, signal?: AbortSignal) {
  let res: Response;
  try {
    res = await fetch('/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(req), signal });
  } catch (e) {
    if ((e as Error).name !== 'AbortError') h.error?.('Network error. Check your connection.');
    return;
  }
  if (!res.ok || !res.body) {
    const j = await res.json().catch(() => ({}));
    h.error?.((j as { error?: string }).error ?? `Request failed (${res.status})`);
    return;
  }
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
        else if (ev === 'model') h.model?.(d);
        else if (ev === 'delta') h.delta?.(d.t);
        else if (ev === 'draft') h.draft?.(d.html);
        else if (ev === 'rotate') h.rotate?.(d);
        else if (ev === 'done') h.done?.(d);
        else if (ev === 'alternate') h.alternate?.(d);
        else if (ev === 'error') h.error?.(d.message);
      }
    }
  } catch (e) {
    if ((e as Error).name !== 'AbortError') h.error?.('The connection dropped mid-design. Try again.');
  }
}
