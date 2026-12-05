'use client';
/**
 * Background removal for a photo in a design: DI's server first (the site's free Hugging Face allowance), then the
 * free BiRefNet Spaces straight from the visitor's browser (their own allowance). The result is a transparent WebP
 * data URL, small enough to live inside the design and travel with every export.
 */
import { CUTOUT_SPACES, cutout, SpaceBusy } from '../images/gradio';

let browserRestUntil = 0;

const toDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(b); });

async function decode(src: Blob): Promise<ImageBitmap> {
  return createImageBitmap(src);
}

/** A picture scaled to at most `max` px on its long side, as PNG/WebP data. */
async function scaled(blob: Blob, max: number, type: 'image/png' | 'image/webp' | 'image/jpeg', quality = 0.9): Promise<string> {
  const bmp = await decode(blob);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const out = c.toDataURL(type, quality);
  // Old Safari can't write WebP and quietly returns PNG: fine, still transparent.
  return out;
}

async function fromServer(image: string, signal: AbortSignal): Promise<Blob | null | 'off'> {
  try {
    const r = await fetch('/api/cutout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ image }), signal });
    if (r.ok && (r.headers.get('content-type') ?? '').startsWith('image/')) return await r.blob();
    if (r.status === 429) return null;
    return 'off';
  } catch {
    return 'off';
  }
}

async function fromBrowser(image: string, signal: AbortSignal): Promise<Blob | null> {
  if (Date.now() < browserRestUntil) return null;
  for (const space of CUTOUT_SPACES) {
    try {
      const res = await cutout(space, image, { signal });
      if (res) return await res.blob();
    } catch (e) {
      if (e instanceof SpaceBusy && e.quota) {
        browserRestUntil = Date.now() + 20 * 60_000;
        return null;
      }
    }
  }
  return null;
}

/**
 * Cuts out the subject of the picture at `src` (a URL the Studio can fetch, a blob: or a data: URL).
 * Returns a transparent WebP data URL, or an error message.
 */
export async function removeBackground(src: Blob | string, signal: AbortSignal = AbortSignal.timeout(120_000)): Promise<{ url: string } | { error: string }> {
  let blob: Blob;
  try {
    blob = typeof src === 'string' ? await (await fetch(src, { signal })).blob() : src;
  } catch {
    return { error: 'Could not read that photo. Wait until it has loaded, then try again.' };
  }
  if (!blob.type.startsWith('image/')) return { error: 'That is not a photo DI can cut out.' };
  // Sent as JPEG at a sensible size: quick to upload, plenty for a background mask.
  const image = await scaled(blob, 1280, 'image/jpeg', 0.92);
  const server = await fromServer(image, signal);
  const out = server instanceof Blob ? server : await fromBrowser(image, signal);
  if (!out) return { error: 'The free background removers are busy or out of GPU time. Try again in a few minutes.' };
  try {
    return { url: await scaled(out, 1600, 'image/webp', 0.9) };
  } catch {
    return { url: await toDataUrl(out) };
  }
}
