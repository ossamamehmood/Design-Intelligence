/**
 * Image to design in the browser: sends the picture to /api/from-image, then cuts each photo the rebuild marked
 * (data-di-crop, in percent of the original) out of the original picture, so the design keeps the real photos.
 */
import { readCrop } from '../fromImage';

const load = (url: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => no(new Error('could not read the picture'));
    i.src = url;
  });

/** Replaces every data-di-crop image's source with that box cut from the original picture. */
export async function cropPhotos(html: string, original: string): Promise<{ html: string; cut: number }> {
  if (!/data-di-crop=/.test(html)) return { html, cut: 0 };
  const img = await load(original);
  const W = img.naturalWidth, H = img.naturalHeight;
  let cut = 0;
  const out = html.replace(/<img\b[^>]*\bdata-di-crop="([^"]*)"[^>]*>/gi, (tag, v: string) => {
    const box = readCrop(v);
    if (!box) return tag;
    const c = document.createElement('canvas');
    const sw = Math.round((box.w / 100) * W), sh = Math.round((box.h / 100) * H);
    c.width = sw;
    c.height = sh;
    c.getContext('2d')!.drawImage(img, Math.round((box.x / 100) * W), Math.round((box.y / 100) * H), sw, sh, 0, 0, sw, sh);
    cut++;
    const url = c.toDataURL('image/jpeg', 0.9);
    // The real photo replaces any generated one: drop data-di-photo and any src the model wrote.
    return tag.replace(/\s(src|data-di-photo|data-di-src)="[^"]*"/gi, '').replace(/^<img\b/i, `<img src="${url}"`);
  });
  return { html: out, cut };
}

export interface Rebuilt {
  html: string;
  kind: string;
  model: string;
  photos: number;
  seconds: number;
}

export async function rebuildFromImage(image: string, signal?: AbortSignal): Promise<Rebuilt> {
  const i = await load(image);
  const r = await fetch('/api/from-image', { method: 'POST', headers: { 'content-type': 'application/json' }, signal, body: JSON.stringify({ image, width: i.naturalWidth, height: i.naturalHeight }) });
  const d = (await r.json().catch(() => ({}))) as Partial<Rebuilt> & { error?: string };
  if (!r.ok || !d.html) throw new Error(d.error ?? `the rebuild failed (${r.status})`);
  const { html, cut } = await cropPhotos(d.html, image);
  return { html, kind: d.kind ?? 'social', model: d.model ?? '', photos: cut, seconds: d.seconds ?? 0 };
}
