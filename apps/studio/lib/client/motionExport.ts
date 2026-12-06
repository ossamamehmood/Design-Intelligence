/**
 * The Studio's motion exports, run in the browser: video (MP4), a HyperFrames project, Lottie and dotLottie, and
 * the logo and icon kit. Every file is made on the visitor's machine; only the video check sends a small copy of
 * the video to a free model.
 */
import { strToU8, zipSync } from 'fflate';
import type { MotionFrame, PreviewHandle } from '@/components/studio/Preview';
import { flatten, layersToSvg, type LayerDoc, type Op } from './layers';
import { dotLottieFiles, pageToLottie, svgVectors, textBox, type Lottie, type Raster } from './lottie';
import { hyperframesProject } from './hyperframes';
import { canEncode, encodeVideo, planVideo, type VideoPlan } from './video';
import { selfHostFonts } from './selfHost';

/** The frame a video shows: a fixed canvas is its own frame; a scrolling page shows its first screen at 16:10. */
export function frameFor(width: number, height: number | null): MotionFrame {
  return { w: width, h: height ?? Math.round(width * 0.625) };
}

export interface VideoVerdict {
  ok: boolean;
  issues: Array<{ at?: string; problem: string }>;
  model?: string;
}

const toDataUrl = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result));
    fr.onerror = () => rej(fr.error);
    fr.readAsDataURL(b);
  });

/** Asks the free video model to watch the small copy. Null when it could not. */
export async function checkVideo(check: Blob, kind: string, seconds: number): Promise<VideoVerdict | null> {
  if (check.size > 2_900_000) return null;
  try {
    const r = await fetch('/api/motion-check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ video: (await toDataUrl(check)).replace(/^data:[^;]+;/, 'data:video/mp4;'), kind, seconds }) });
    return r.ok ? ((await r.json()) as VideoVerdict) : null;
  } catch {
    return null;
  }
}

/** The design's motion as an MP4, plus the small copy for the check. */
export async function videoExport(pv: PreviewHandle, frame: MotionFrame, onProgress: (p: number) => void): Promise<{ video: Blob; check: Blob; plan: VideoPlan; span: number }> {
  if (!canEncode()) throw new Error("this browser can't make video files. Try Chrome, Edge or Safari 17+");
  const info = await pv.motionInfo(frame);
  if (!info.count) throw new Error('this design has no animation yet. Use "Animate this" first');
  const plan = planVideo(info.frame, info.span);
  try {
    const out = await encodeVideo(plan, info.span, (t) => pv.motionFrame(t, plan.width, plan.height, frame), onProgress);
    return { ...out, plan, span: info.span };
  } finally {
    await pv.motionEnd().catch(() => undefined);
  }
}

/** Photos the design loads at runtime, fetched now and swapped for placeholders the project export can rename. */
export async function packPhotos(html: string): Promise<{ html: string; images: Map<string, { bytes: Uint8Array; type: string }> }> {
  const images = new Map<string, { bytes: Uint8Array; type: string }>();
  let n = 0;
  const found: Array<{ tag: string; src: string; key: string }> = [];
  for (const m of html.matchAll(/<img\b[^>]*\sdata-di-src="([^"]+)"[^>]*>/gi)) found.push({ tag: m[0], src: m[1].replace(/&amp;/g, '&'), key: `__DI_PHOTO_${++n}__` });
  await Promise.all(
    found.map(async (f) => {
      try {
        const viaDi = /^https:\/\/image\.pollinations\.ai\//.test(f.src);
        const r = await fetch(viaDi ? `/api/photo?u=${encodeURIComponent(f.src)}` : f.src);
        const type = r.headers.get('content-type') ?? '';
        if (!r.ok || !type.startsWith('image/')) return;
        images.set(f.key, { bytes: new Uint8Array(await r.arrayBuffer()), type });
      } catch {
        /* the photo stays a placeholder */
      }
    })
  );
  let out = html;
  for (const f of found) {
    if (!images.has(f.key)) continue;
    const tag = f.tag.replace(/\sdata-di-src="[^"]*"/i, '').replace(/\ssrc="[^"]*"/i, '').replace(/^<img/i, `<img src="${f.key}"`);
    out = out.replace(f.tag, tag);
  }
  return { html: out, images };
}

const zip = (files: Record<string, string | Uint8Array>) => new Blob([zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, typeof v === 'string' ? strToU8(v) : v])), { level: 6 }) as Uint8Array<ArrayBuffer>], { type: 'application/zip' });

/** The HyperFrames project, zipped: fonts and photos inside, so it renders with no network. */
export async function hyperframesZip(html: string, frame: MotionFrame, seconds: number, title: string): Promise<Blob> {
  const fonts = await selfHostFonts(html);
  const photos = await packPhotos(fonts.html);
  return zip(hyperframesProject({ html: photos.html, title, width: frame.w, height: frame.h, seconds, images: photos.images }));
}

// ---------- Lottie ----------

/** Loads the Google fonts a design uses into this page, so text can be drawn on a canvas in the right face. */
async function loadDesignFonts(html: string): Promise<void> {
  const hrefs = [...html.matchAll(/https:\/\/fonts\.googleapis\.com\/css2\?[^"')\s>]+/g)].map((m) => m[0].replace(/&amp;/g, '&'));
  for (const href of hrefs.slice(0, 4)) {
    try {
      const css = await (await fetch(href)).text();
      for (const block of css.split(/(?=\/\* [\w-]+ \*\/)/)) {
        if (!/^\/\* latin \*\//.test(block)) continue;
        const fam = block.match(/font-family:\s*'([^']+)'/)?.[1];
        const url = block.match(/url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/)?.[1];
        if (!fam || !url) continue;
        const face = new FontFace(fam, `url(${url})`, { weight: block.match(/font-weight:\s*([\d ]+);/)?.[1] ?? '400', style: block.match(/font-style:\s*(\w+)/)?.[1] ?? 'normal' });
        document.fonts.add(await face.load());
      }
    } catch {
      /* the text falls back to a system face */
    }
  }
}

const rgba = (c: [number, number, number, number]) => `rgba(${c[0]},${c[1]},${c[2]},${c[3]})`;

/** Text rows and complex vectors drawn as 2x PNGs, keyed by op index. */
async function rasterize(ops: Op[]): Promise<Map<number, Raster>> {
  const out = new Map<number, Raster>();
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    if (op.k === 't') {
      const box = textBox(op);
      const c = document.createElement('canvas');
      c.width = Math.ceil(box.w * 2);
      c.height = Math.ceil(box.h * 2);
      const ctx = c.getContext('2d')!;
      ctx.scale(2, 2);
      ctx.font = `${op.it ? 'italic ' : ''}${op.wt} ${op.sz}px "${op.f}", system-ui, sans-serif`;
      (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${op.ls}px`;
      ctx.fillStyle = rgba(op.c);
      ctx.textAlign = op.al;
      const ax = op.al === 'center' ? box.w / 2 : op.al === 'right' ? box.w - (box.w - op.w) / 2 : (box.w - op.w) / 2;
      op.rows.forEach((row, n) => ctx.fillText(row, ax, op.b - box.y + n * op.lh));
      out.set(i, { png: c.toDataURL('image/png').split(',')[1] });
    } else if (op.k === 'v' && !svgVectors(op.d)) {
      try {
        const img = new Image();
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(op.d.includes('xmlns=') ? op.d : op.d.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'))}`;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = Math.ceil(op.w * 2);
        c.height = Math.ceil(op.h * 2);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        out.set(i, { png: c.toDataURL('image/png').split(',')[1] });
      } catch {
        /* skipped */
      }
    }
  }
  return out;
}

/** The design as a Lottie (JSON) and a dotLottie (zip). */
export async function lottieExport(doc: LayerDoc, html: string, name: string): Promise<{ json: string; lottie: Blob; anim: Lottie }> {
  const page = doc.pages[0];
  const flat = flatten(page);
  await loadDesignFonts(html);
  const anim = pageToLottie(flat, await rasterize(flat.ops), { name, seconds: 3 });
  const files = dotLottieFiles(anim, name);
  return { json: JSON.stringify(anim), lottie: new Blob([zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)]))) as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), anim };
}

// ---------- Logo and icon kit ----------

const ICON_SIZES = [16, 32, 48, 64, 128, 180, 192, 256, 512, 1024];

/** The square to cut icons from: the largest vector mark when there is one, else the middle of the design. */
export function iconSquare(ops: Op[], w: number, h: number): { x: number; y: number; s: number } {
  const marks = ops.filter((o): o is Extract<Op, { k: 'v' }> => o.k === 'v' && o.w > 12 && o.h > 12 && o.w * o.h < w * h * 0.8).sort((a, b) => b.w * b.h - a.w * a.h);
  if (marks.length) {
    const m = marks[0];
    const s = Math.max(m.w, m.h) * 1.25;
    return { x: m.x + m.w / 2 - s / 2, y: m.y + m.h / 2 - s / 2, s };
  }
  const s = Math.min(w, h);
  return { x: (w - s) / 2, y: (h - s) / 2, s };
}

/** An .ico holding PNGs (every current browser and Windows reads PNG entries). */
export function icoFrom(pngs: Array<{ size: number; bytes: Uint8Array }>): Uint8Array {
  const head = 6 + 16 * pngs.length;
  const total = head + pngs.reduce((s, p) => s + p.bytes.length, 0);
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint16(2, 1, true);
  dv.setUint16(4, pngs.length, true);
  let off = head;
  pngs.forEach((p, i) => {
    const e = 6 + i * 16;
    out[e] = p.size >= 256 ? 0 : p.size;
    out[e + 1] = p.size >= 256 ? 0 : p.size;
    dv.setUint16(e + 4, 1, true);
    dv.setUint16(e + 6, 32, true);
    dv.setUint32(e + 8, p.bytes.length, true);
    dv.setUint32(e + 12, off, true);
    out.set(p.bytes, off);
    off += p.bytes.length;
  });
  return out;
}

const pngBytes = (c: HTMLCanvasElement) => new Promise<Uint8Array>((res) => c.toBlob(async (b) => res(new Uint8Array(await b!.arrayBuffer())), 'image/png'));

/** Everything a brand needs from its logo: icons in every size, a favicon, the SVG, and the logo animated. */
export async function logoKit(pv: PreviewHandle, doc: LayerDoc, html: string, name: string, bg: string): Promise<Blob> {
  const page = doc.pages[0];
  const flat = flatten(page);
  const shot = await pv.capture({ format: 'png', scale: 2 });
  const img = new Image();
  img.src = shot.url;
  await img.decode();
  const k = img.naturalWidth / page.width;
  const sq = iconSquare(flat.ops, page.width, page.height);
  const files: Record<string, string | Uint8Array> = {};
  const pngs: Array<{ size: number; bytes: Uint8Array }> = [];
  for (const size of ICON_SIZES) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sq.x * k, sq.y * k, sq.s * k, sq.s * k, 0, 0, size, size);
    const bytes = await pngBytes(c);
    pngs.push({ size, bytes });
    files[size === 180 ? 'apple-touch-icon.png' : `icons/icon-${size}.png`] = bytes;
  }
  files['favicon.ico'] = icoFrom(pngs.filter((p) => [16, 32, 48].includes(p.size)));
  files['logo.svg'] = layersToSvg(doc);
  files['logo@2x.png'] = new Uint8Array(await (await fetch(shot.url)).arrayBuffer());
  const anim = await lottieExport(doc, html, name);
  files['logo-animated.json'] = anim.json;
  files['logo-animated.lottie'] = new Uint8Array(await anim.lottie.arrayBuffer());
  files['site.webmanifest'] = JSON.stringify({ name, short_name: name.slice(0, 12), icons: [192, 512].map((s) => ({ src: `icons/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })), theme_color: bg, background_color: bg, display: 'standalone' }, null, 2);
  files['README.md'] = `# ${name} logo kit

Made with DI Studio.

- logo.svg: the full logo as vectors (text stays editable).
- logo@2x.png: the full logo as a picture.
- icons/: the mark as square icons from 16 to 1024 px; apple-touch-icon.png is 180 px.
- favicon.ico: 16, 32 and 48 px in one file.
- logo-animated.json (Lottie) and logo-animated.lottie (dotLottie): the logo arriving in about 2 seconds.

In your site's <head>:

    <link rel="icon" href="/favicon.ico" sizes="any">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png">
    <link rel="manifest" href="/site.webmanifest">
`;
  return zip(files);
}

// ---------- Reel ----------

export interface ReelReport {
  video: Blob;
  soundtrack: Blob | null;
  seconds: number;
  /** The reel critic on the model's storyboard, then on the finished reel (with its measured loudness). */
  before: number;
  after: number;
  issues: string[];
  lufs: number | null;
  music: string;
  voices: number;
  audio: string;
  model: string;
}

/**
 * A 15 to 30 second reel or promo cut from the design: storyboard (free model, fixed by DI's critic), voice and
 * music (free Spaces, else DI's own score), mixed to -14 LUFS and encoded with the picture in this browser.
 */
export async function reelExport(pv: PreviewHandle, html: string, opts: { aspect: import('../reel').ReelAspect; brief: string; brand?: string; voice?: boolean }, step: (msg: string) => void): Promise<ReelReport> {
  if (!canEncode()) throw new Error("this browser can't make video files. Try Chrome, Edge or Safari 17+");
  const { checkReel, fixReel, totalOf } = await import('../reel');
  const R = await import('./reel');
  step('writing the storyboard');
  const res = await fetch('/api/reel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ html, brief: opts.brief, aspect: opts.aspect, brand: opts.brand, voice: opts.voice !== false }) });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `the storyboard failed (${res.status})`);
  const sb = (await res.json()) as { plan: import('../reel').ReelPlan; before: { score: number }; facts: import('../reel').DesignFacts; model: string };
  let plan = sb.plan;

  step('capturing the design');
  const shot = await pv.capture({ format: 'jpeg', scale: 1, maxHeight: 9000, quality: 0.9, waitImages: 8000 });
  const page = await createImageBitmap(await (await fetch(shot.url)).blob());
  await loadDesignFonts(html);

  step('recording the voice and music');
  const ask = (kind: 'voice' | 'music', text: string, seconds: number) =>
    fetch('/api/reel/audio', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind, text, seconds }), signal: AbortSignal.timeout(115_000) })
      .then(async (r) => (r.ok ? R.decodeAudio(await r.arrayBuffer()) : null))
      .catch(() => null);
  const [music, ...voices] = await Promise.all([ask('music', `${plan.music}, instrumental, ${plan.bpm} bpm, no vocals`, Math.ceil(totalOf(plan)) + 2), ...plan.scenes.map((s) => (s.voice ? ask('voice', s.voice, 10) : Promise.resolve(null)))]);
  // Real voice lengths now known: give every scene the time its voice needs.
  plan = fixReel(plan, voices.map((v) => v?.duration));
  const sound = await R.mixReel(plan, music, voices);
  const assets = { page, facts: sb.facts };
  step('drawing the reel');
  const out = await R.encodeReel(plan, (ctx, t) => R.drawReel(ctx, plan, assets, t), sound, (p) => step(`drawing the reel ${Math.round(p * 100)}%`));
  page.close();
  const final = checkReel(plan, { loudness: sound.loudness, voiceSecs: voices.map((v) => v?.duration) });
  return {
    video: out.video,
    soundtrack: R.wavFrom(sound),
    seconds: totalOf(plan),
    before: sb.before.score,
    after: final.score,
    issues: final.issues.map((i) => i.msg),
    lufs: Number.isFinite(sound.loudness.lufs) ? Math.round(sound.loudness.lufs * 10) / 10 : null,
    music: sound.music,
    voices: sound.voices,
    audio: out.audio,
    model: sb.model,
  };
}
