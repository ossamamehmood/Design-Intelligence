/**
 * DI for other apps: the same design pipeline as the Studio, called from the remote MCP endpoint (/api/mcp) and the
 * plain REST endpoint (/api/v1/design). Any LLM product that speaks MCP (Claude, ChatGPT, Cursor, VS Code, Gemini CLI,
 * Windsurf, Codex...) or can make an HTTP request can design with DI, on the same free models and the same daily
 * allowance as a Studio visitor.
 */
import brain from './brain.json';
import { KINDS, KIND_PACKS, TRUTH, kindById } from './prompt';
import { POST as generate } from '@/app/api/generate/route';

export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://di-studio.vercel.app').replace(/\/$/, '');

export interface DesignArgs {
  brief: string;
  format?: string;
  brand_color?: string;
  theme?: 'light' | 'dark' | 'auto';
  reference?: string;
  style?: string; // a style id from DI's hierarchy (list_styles)
  language?: string; // a language code from lib/lang (en, ar, ja...)
  html?: string; // refine: the design to change
  instruction?: string; // refine: what to change
}

export interface DesignResult {
  html: string;
  format: string;
  width: number;
  height: number | null;
  model: string;
  quality: number | null;
  seconds: number;
  direction?: string;
  studioUrl: string;
}

export const FORMATS = KINDS.map((k) => ({ id: k.id, label: k.label, width: k.width, height: k.height ?? null, responsive: k.responsive, what: k.contract }));

export function studioLink(format: string, brief: string): string {
  return `${SITE}/studio?kind=${encodeURIComponent(format)}&brief=${encodeURIComponent(brief.slice(0, 1500))}`;
}

/** Runs one design through /api/generate in-process and waits for the finished page. */
export async function runDesign(req: Request, a: DesignArgs, onProgress?: (msg: string) => void): Promise<DesignResult> {
  const brief = String(a.brief ?? '').trim();
  if (!brief) throw new Error('A brief is required: describe what to design.');
  if (brief.length > 8000) throw new Error('The brief is too long (8000 characters at most).');
  const kind = kindById(a.format ?? 'landing');
  if (a.format && kind.id !== a.format) throw new Error(`Unknown format "${a.format}". Use one of: ${KINDS.map((k) => k.id).join(', ')}.`);
  const refine = !!(a.html && a.instruction);
  if (a.html && a.html.length > 400_000) throw new Error('That design is too large to change.');
  const color = typeof a.brand_color === 'string' && /^#[0-9a-f]{6}$/i.test(a.brand_color) ? a.brand_color : undefined;
  let reference: { kind: 'url'; value: string } | undefined;
  if (a.reference) {
    if (!/^https:\/\//i.test(a.reference)) throw new Error('A reference must be an https:// link to a public page.');
    reference = { kind: 'url', value: a.reference.slice(0, 2000) };
  }
  const body = {
    mode: refine ? 'refine' : 'generate',
    brief,
    kind: kind.id,
    brandColor: color,
    theme: a.theme === 'light' || a.theme === 'dark' ? a.theme : 'auto',
    ...(a.style ? { look: a.style } : {}),
    ...(a.language ? { lang: a.language } : {}),
    keys: [],
    useFree: true,
    best: true,
    runnerUp: false,
    ...(refine ? { html: a.html, instruction: String(a.instruction).slice(0, 2000), content: { agent: true } } : {}),
    ...(reference ? { reference } : {}),
  };
  // The caller's own address and agent travel with the request, so the free daily allowance is theirs, not DI's.
  const headers = new Headers({ 'content-type': 'application/json' });
  for (const h of ['x-forwarded-for', 'user-agent', 'x-real-ip']) {
    const v = req.headers.get(h);
    if (v) headers.set(h, v);
  }
  const res = await generate(new Request(`${SITE}/api/generate`, { method: 'POST', headers, body: JSON.stringify(body), signal: req.signal }));
  if (!res.ok || !res.body) {
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(j.error || `DI could not start the design (${res.status}).`);
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let chars = 0;
  let nextNote = 4000;
  let direction: string | undefined;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const block = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const ev = /^event: (\w+)/m.exec(block)?.[1];
      const raw = /^data: (.*)$/m.exec(block)?.[1];
      if (!ev || !raw) continue;
      let d: Record<string, unknown>;
      try {
        d = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        continue;
      }
      if (ev === 'plan') {
        const c = d.concept as { title?: string; fonts?: { display?: string; body?: string } } | undefined;
        direction = c?.title;
        onProgress?.(`Direction: ${direction ?? 'chosen'}${c?.fonts ? ` (${c.fonts.display} + ${c.fonts.body})` : ''}`);
      } else if (ev === 'model') onProgress?.(`Designing with ${String(d.providerName ?? d.provider)} · ${String(d.model)}`);
      else if (ev === 'delta') {
        chars += String(d.t ?? '').length;
        if (chars >= nextNote) {
          onProgress?.(`Written ${Math.round(chars / 1000)}k characters of the design`);
          nextNote += 6000;
        }
      } else if (ev === 'error') throw new Error(String(d.message ?? 'Every free model is busy. Try again in a minute.'));
      else if (ev === 'done') {
        reader.cancel().catch(() => {});
        return {
          html: String(d.html ?? ''),
          format: kind.id,
          width: kind.width,
          height: kind.height ?? null,
          model: `${String(d.provider ?? 'DI')} · ${String(d.model ?? '')}`,
          quality: typeof d.quality === 'number' ? d.quality : null,
          seconds: Number(d.seconds ?? 0),
          direction,
          studioUrl: studioLink(kind.id, brief),
        };
      }
    }
  }
  throw new Error('The design stopped before it finished. Try again in a minute.');
}

/** DI's own rules for a format: what any model (or person) should follow to design it well. */
export function designRules(format?: string): string {
  const kind = kindById(format ?? 'landing');
  const packs = brain.packs as Record<string, string[]>;
  const names = ['design-intelligence', 'di-creative-director', 'di-anti-slop-design', kind.responsive ? 'di-layout-responsive' : 'di-graphic-design', ...(KIND_PACKS[kind.id] ?? [])];
  const topic = (brain.topics as Record<string, { skills?: Array<{ name: string; rules?: string[] }> } | undefined>)[kind.brainTopic];
  const craft = (topic?.skills ?? []).flatMap((s) => s.rules ?? []).slice(0, 14);
  const lines = [`# DI rules for: ${kind.label} (${kind.width}${kind.height ? `x${kind.height}` : ' wide, responsive'})`, '', `What it must be: ${kind.contract}`, '', TRUTH, ''];
  for (const n of [...new Set(names)]) {
    const rules = packs[n];
    if (!rules?.length) continue;
    lines.push(`## ${n}`, ...rules.map((r) => `- ${r}`), '');
  }
  if (craft.length) lines.push(`## ${kind.label} craft`, ...craft.map((r) => `- ${r}`), '');
  return lines.join('\n');
}
