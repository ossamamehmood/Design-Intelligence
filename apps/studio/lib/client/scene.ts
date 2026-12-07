'use client';
/**
 * "Place in a scene": the product photo relit into a new setting by the free IC-Light Space (through DI's server),
 * and when that is busy, a composite made here: the product cut out, a generated backdrop behind it, and a soft
 * contact shadow under it. The result is a JPEG data URL that lives inside the design.
 */
import { removeBackground } from './cutout';
import { scenePrompt } from '../images/scene';

const toDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(b); });

async function jpeg(blob: Blob, max: number): Promise<string> {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL('image/jpeg', 0.9);
}

/** The backdrop, from DI's free photo route. */
async function backdrop(prompt: string, w: number, h: number, seed: number, signal: AbortSignal): Promise<Blob | null> {
  const k = Math.min(1, 1280 / Math.max(w, h));
  const text = `Empty ${prompt}, product photography backdrop, nothing in the centre, soft light, no text, no watermark`;
  const u = `https://image.pollinations.ai/prompt/${encodeURIComponent(text.slice(0, 400))}?width=${Math.round(w * k)}&height=${Math.round(h * k)}&nologo=true&seed=${seed}`;
  try {
    const r = await fetch(`/api/photo?u=${encodeURIComponent(u)}`, { signal });
    return r.ok && (r.headers.get('content-type') ?? '').startsWith('image/') ? await r.blob() : null;
  } catch {
    return null;
  }
}

/** Draws the cut-out product on the backdrop: centred low, about 62% of the height, with a contact shadow. */
export async function composite(cutout: Blob, bg: Blob, w: number, h: number): Promise<string> {
  const [fg, back] = await Promise.all([createImageBitmap(cutout), createImageBitmap(bg)]);
  const c = document.createElement('canvas');
  const k = Math.min(1, 1600 / Math.max(w, h));
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const g = c.getContext('2d')!;
  const cover = Math.max(c.width / back.width, c.height / back.height);
  g.drawImage(back, (c.width - back.width * cover) / 2, (c.height - back.height * cover) / 2, back.width * cover, back.height * cover);
  const s = Math.min((c.height * 0.62) / fg.height, (c.width * 0.7) / fg.width);
  const fw = fg.width * s;
  const fh = fg.height * s;
  const x = (c.width - fw) / 2;
  const y = c.height * 0.86 - fh;
  // Contact shadow: a flattened soft ellipse at the base.
  g.save();
  g.filter = `blur(${Math.round(fw * 0.04)}px)`;
  g.fillStyle = 'rgba(0,0,0,0.38)';
  g.beginPath();
  g.ellipse(c.width / 2, y + fh - fh * 0.01, fw * 0.42, Math.max(4, fh * 0.035), 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
  g.drawImage(fg, x, y, fw, fh);
  fg.close();
  back.close();
  return c.toDataURL('image/jpeg', 0.9);
}

export type SceneResult = { url: string; model: string } | { error: string };

export async function placeInScene(photo: Blob, prompt: string, w: number, h: number, signal: AbortSignal = AbortSignal.timeout(150_000)): Promise<SceneResult> {
  if (!photo.type.startsWith('image/')) return { error: 'That is not a photo DI can place in a scene.' };
  const scene = scenePrompt(prompt);
  const seed = Math.floor(Math.random() * 1e6);
  const image = await jpeg(photo, 1024);
  try {
    const r = await fetch('/api/scene', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ image, prompt: scene, width: w, height: h, seed }), signal });
    if (r.ok && (r.headers.get('content-type') ?? '').startsWith('image/')) return { url: await jpeg(await r.blob(), 1600), model: 'DI free · IC-Light' };
  } catch {
    /* fall through to the composite */
  }
  if (signal.aborted) return { error: 'That took too long. Try again.' };
  const [cut, bg] = await Promise.all([removeBackground(photo, signal), backdrop(scene, w, h, seed, signal)]);
  if ('error' in cut) return cut;
  if (!bg) return { error: 'The free scene models are busy. Try again in a few minutes.' };
  try {
    const fg = await (await fetch(cut.url)).blob();
    return { url: await composite(fg, bg, w, h), model: 'DI free · composite' };
  } catch {
    return { url: await toDataUrl(bg), model: 'DI free · composite' };
  }
}
