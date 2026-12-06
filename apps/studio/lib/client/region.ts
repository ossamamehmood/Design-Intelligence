/**
 * Select and regenerate, in the browser: finds the element the user picked inside the saved design, asks
 * /api/region for its replacement and splices it back, so every other byte of the page stays as it was.
 */
import type { Picked } from '@/components/studio/Preview';
import { restoreAssets, stashAssets } from '@/lib/assets';

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
const serialize = (doc: Document) => `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;

function walk(doc: Document, path: number[] | null): Element | null {
  if (!path) return null;
  let el: Element | null = doc.body;
  for (const i of path) {
    el = el?.children[i] ?? null;
    if (!el) return null;
  }
  return el;
}

/**
 * The picked element inside the saved design. The path from the preview is checked against the element's tag and
 * text (a page script can add elements at run time and shift positions); if it doesn't match, the live page the
 * preview sent, with the element marked, is used instead.
 */
export function locate(html: string, p: Pick<Picked, 'path' | 'tag' | 'text' | 'doc'>, path = p.path): { doc: Document; el: Element } | null {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const el = walk(doc, path);
  const text = (n: Element) => norm((n as HTMLElement).innerText ?? n.textContent ?? '').slice(0, 60);
  if (el && el.tagName.toLowerCase() === p.tag && (!p.text || norm(el.textContent ?? '').includes(norm(p.text).slice(0, 40)) || text(el) === norm(p.text).slice(0, 60))) return { doc, el };
  if (!p.doc) return null;
  const live = parser.parseFromString(p.doc, 'text/html');
  const marked = live.querySelector('[data-di-target]');
  if (!marked) return null;
  marked.removeAttribute('data-di-target');
  return { doc: live, el: marked };
}

/** Replaces the element with the new markup and returns the whole updated document. */
export function splice(html: string, p: Picked, fragment: string, extra: { head?: string; tail?: string } = {}, path = p.path): string | null {
  const at = locate(html, p, path);
  if (!at) return null;
  const { doc, el } = at;
  const tpl = doc.createElement('template');
  tpl.innerHTML = fragment;
  const nodes = [...tpl.content.childNodes];
  if (!nodes.some((n) => n.nodeType === 1)) return null;
  el.replaceWith(...nodes);
  if (extra.head && !doc.getElementById('di-photo')) doc.head.insertAdjacentHTML('beforeend', extra.head);
  if (extra.tail && !/data-di-src/.test(html)) {
    // DOMParser keeps <script> inert: added as markup, it runs when the preview loads the new version.
    const holder = doc.createElement('template');
    holder.innerHTML = extra.tail;
    doc.body.append(...holder.content.childNodes);
  }
  return serialize(doc);
}

/** The page's own CSS (every style block but DI's tokens) for the model's context. */
export function pageCssOf(html: string): string {
  const out: string[] = [];
  for (const m of html.matchAll(/<style(?![^>]*\bid="di-(?:tokens|photo)")[^>]*>([\s\S]*?)<\/style>/gi)) out.push(m[1]);
  return out.join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').slice(0, 16_000);
}

export interface RegionRequest {
  brief: string;
  kind: string;
  concept: number;
  brandColor?: string;
  theme?: 'light' | 'dark' | 'auto';
  keys: unknown[];
  cooldown?: Record<string, number>;
  useFree?: boolean;
  instruction: string;
}

export async function regenerate(html: string, p: Picked, req: RegionRequest, signal?: AbortSignal): Promise<{ html: string; model: string } | { error: string }> {
  const at = locate(html, p);
  if (!at) return { error: 'That part of the design changed. Select it again.' };
  const lean = stashAssets(at.el.outerHTML);
  const element = lean.html;
  if (element.length > 80_000) return { error: 'That part is too large to redesign on its own. Select something smaller, or use the refine box.' };
  const body = JSON.stringify({ ...req, element, css: pageCssOf(stashAssets(html).html), outline: p.outline, photosReady: /id="di-photo"/.test(html) });
  type Reply = { html?: string; head?: string; tail?: string; error?: string; provider?: string; model?: string };
  let d: Reply = {};
  // Busy models or a dropped connection get one more try on their own before the user sees an error.
  for (let n = 1; n <= 2; n++) {
    let res: Response;
    try {
      res = await fetch('/api/region', { method: 'POST', headers: { 'content-type': 'application/json' }, body, signal });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return { error: 'Stopped.' };
      if (n === 2) return { error: 'Network error. Check your connection.' };
      await new Promise((r) => setTimeout(r, 2500));
      continue;
    }
    d = (await res.json().catch(() => ({}))) as Reply;
    if (res.ok && d.html) break;
    if (res.status < 500 || n === 2 || signal?.aborted) return { error: d.error ?? 'The models are busy. Try again in a minute.' };
    await new Promise((r) => setTimeout(r, 2500));
  }
  if (!d.html) return { error: d.error ?? 'The models are busy. Try again in a minute.' };
  const out = splice(html, p, restoreAssets(d.html, lean.assets), { head: d.head, tail: d.tail });
  if (!out) return { error: 'The answer could not be placed. Try again.' };
  return { html: out, model: `${d.provider} · ${d.model}` };
}

/**
 * Puts a new picture (a cut-out) in place of the photo the user picked. The generated-photo request is set aside
 * (data-di-photo becomes data-di-photo-cut) so no later step paints over it.
 */
export function replaceImage(html: string, p: Picked, url: string): string | null {
  if (!p.img) return null;
  let at = locate(html, { path: p.img.path, tag: 'img', text: '', doc: '' });
  if (!at) {
    const outer = locate(html, p);
    const img = outer?.el.tagName === 'IMG' ? outer.el : outer?.el.querySelector('img');
    at = outer && img ? { doc: outer.doc, el: img } : null;
  }
  if (!at) return null;
  const { doc, el } = at;
  const desc = el.getAttribute('data-di-photo');
  el.removeAttribute('data-di-src');
  el.removeAttribute('data-di-photo');
  if (desc) el.setAttribute('data-di-photo-cut', desc);
  el.setAttribute('data-di-cutout', '');
  el.setAttribute('src', url);
  el.classList.add('in');
  return serialize(doc);
}
