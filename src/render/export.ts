/**
 * Asset export: HTML/SVG -> PNG (any size/scale, transparent), HTML -> PDF (CSS page size),
 * and complete favicon/app-icon sets including a multi-size .ico (PNG-in-ICO container).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { withBrowser } from './browser.js';

export interface PngJob {
  source: string; // .html or .svg path
  out: string;
  width: number;
  height: number;
  scale?: number;
  transparent?: boolean;
  fullPage?: boolean;
  /** 'print' renders print documents (PDF sources) without their on-screen presentation margins. */
  media?: 'print' | 'screen';
  format?: 'png' | 'jpeg';
}

export async function exportPngs(jobs: PngJob[]): Promise<string[]> {
  if (jobs.length === 0) return [];
  return withBrowser(async (browser) => {
    const page = await browser.newPage();
    const written: string[] = [];
    try {
      for (const job of jobs) {
        await page.setViewport({ width: job.width, height: job.height, deviceScaleFactor: job.scale ?? 1, mobile: false });
        await page.emulateMedia([], job.media === 'print' ? 'print' : '');
        await page.goto(job.source, 200);
        const buf = await page.screenshot({ fullPage: job.fullPage, transparent: job.transparent, format: job.format ?? 'png', quality: job.format === 'jpeg' ? 84 : undefined });
        fs.mkdirSync(path.dirname(job.out), { recursive: true });
        fs.writeFileSync(job.out, buf);
        written.push(job.out);
      }
    } finally {
      await page.close();
    }
    return written;
  });
}

export async function exportPdf(htmlPath: string, out: string, opts: { widthIn?: number; heightIn?: number; landscape?: boolean } = {}): Promise<string> {
  return withBrowser(async (browser) => {
    const page = await browser.newPage();
    try {
      await page.goto(htmlPath, 400);
      await page.emulateMedia([], 'print');
      const buf = await page.pdf({ paperWidthIn: opts.widthIn, paperHeightIn: opts.heightIn, landscape: opts.landscape, preferCSSPageSize: true });
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, buf);
      return out;
    } finally {
      await page.close();
    }
  });
}

function pngChunks(buf: Buffer): Array<{ type: string; data: Buffer }> {
  const chunks: Array<{ type: string; data: Buffer }> = [];
  let off = 8;
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    chunks.push({ type, data: buf.subarray(off + 8, off + 8 + len) });
    off += 12 + len;
  }
  return chunks;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(td) >>> 0, 0);
  return Buffer.concat([len, td, crc]);
}

/**
 * Captures a CSS/Web-Animations piece frame-by-frame (deterministic seeking, not wall-clock)
 * and assembles an animated PNG — no ffmpeg needed; APNG plays in every modern browser.
 */
export async function exportApng(htmlPath: string, out: string, opts: { width: number; height: number; durationMs: number; fps?: number; scale?: number; holdLastMs?: number }): Promise<{ path: string; frames: number; bytes: number }> {
  const fps = opts.fps ?? 12;
  const frameCount = Math.max(2, Math.ceil((opts.durationMs / 1000) * fps));
  const frames = await withBrowser(async (browser) => {
    const page = await browser.newPage({ width: opts.width, height: opts.height, deviceScaleFactor: opts.scale ?? 0.75, mobile: false });
    try {
      await page.goto(htmlPath, 150);
      const shots: Buffer[] = [];
      for (let i = 0; i < frameCount; i++) {
        const t = Math.min(opts.durationMs, (i / (frameCount - 1)) * opts.durationMs);
        await page.evaluate(`document.getAnimations().forEach(function(a){a.pause();a.currentTime=${t.toFixed(1)};}); true`);
        shots.push(await page.screenshot());
      }
      return shots;
    } finally {
      await page.close();
    }
  });
  const first = pngChunks(frames[0]);
  const ihdr = first.find((c) => c.type === 'IHDR')!;
  const width = ihdr.data.readUInt32BE(0);
  const height = ihdr.data.readUInt32BE(4);
  const parts: Buffer[] = [Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr.data)];
  const actl = Buffer.alloc(8);
  actl.writeUInt32BE(frames.length, 0);
  actl.writeUInt32BE(0, 4);
  parts.push(chunk('acTL', actl));
  let seq = 0;
  frames.forEach((png, idx) => {
    const fctl = Buffer.alloc(26);
    fctl.writeUInt32BE(seq++, 0);
    fctl.writeUInt32BE(width, 4);
    fctl.writeUInt32BE(height, 8);
    fctl.writeUInt32BE(0, 12);
    fctl.writeUInt32BE(0, 16);
    const last = idx === frames.length - 1;
    fctl.writeUInt16BE(last ? Math.round(opts.holdLastMs ?? 1800) : 1, 20);
    fctl.writeUInt16BE(last ? 1000 : fps, 22);
    fctl.writeUInt8(0, 24);
    fctl.writeUInt8(0, 25);
    parts.push(chunk('fcTL', fctl));
    for (const c of pngChunks(png).filter((x) => x.type === 'IDAT')) {
      if (idx === 0) parts.push(chunk('IDAT', c.data));
      else {
        const s = Buffer.alloc(4);
        s.writeUInt32BE(seq++, 0);
        parts.push(chunk('fdAT', Buffer.concat([s, c.data])));
      }
    }
  });
  parts.push(chunk('IEND', Buffer.alloc(0)));
  const data = Buffer.concat(parts);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, data);
  return { path: out, frames: frames.length, bytes: data.length };
}

/**
 * Viewport-sized captures for AI vision review (above the fold, mid-page, mobile) plus the
 * page's class names so suggested CSS patches can be validated against real selectors.
 */
export async function captureForReview(htmlPath: string, outDir: string, prefix: string): Promise<{ shots: Array<{ label: string; path: string }>; classNames: string[] }> {
  fs.mkdirSync(outDir, { recursive: true });
  return withBrowser(async (browser) => {
    const page = await browser.newPage({ width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    const shots: Array<{ label: string; path: string }> = [];
    try {
      await page.goto(htmlPath, 700);
      const top = path.join(outDir, `${prefix}review-desktop-top.jpg`);
      fs.writeFileSync(top, await page.screenshot({ format: 'jpeg', quality: 82 }));
      shots.push({ label: 'Desktop 1440px, above the fold', path: top });
      await page.evaluate('window.scrollTo(0, Math.round(document.documentElement.scrollHeight * 0.42)); true');
      await new Promise((r) => setTimeout(r, 700));
      const mid = path.join(outDir, `${prefix}review-desktop-mid.jpg`);
      fs.writeFileSync(mid, await page.screenshot({ format: 'jpeg', quality: 82 }));
      shots.push({ label: 'Desktop 1440px, middle of page', path: mid });
      await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await page.goto(htmlPath, 700);
      const mob = path.join(outDir, `${prefix}review-mobile-top.jpg`);
      fs.writeFileSync(mob, await page.screenshot({ format: 'jpeg', quality: 80 }));
      shots.push({ label: 'Mobile 390px, above the fold', path: mob });
      const classNames = await page.evaluate<string[]>(`Array.from(new Set(Array.from(document.querySelectorAll('[class]')).flatMap(function(e){return typeof e.className === 'string' ? e.className.split(/\\s+/) : []}).filter(Boolean)))`);
      return { shots, classNames };
    } finally {
      await page.close();
    }
  });
}

/** Writes an .ico whose entries are PNG payloads (supported by all modern browsers and Windows Vista+). */
export function writeIco(pngs: Array<{ size: number; data: Buffer }>, out: string): string {
  const count = pngs.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);
  const dir = Buffer.alloc(16 * count);
  let offset = 6 + 16 * count;
  pngs.forEach((p, i) => {
    const o = i * 16;
    dir.writeUInt8(p.size >= 256 ? 0 : p.size, o);
    dir.writeUInt8(p.size >= 256 ? 0 : p.size, o + 1);
    dir.writeUInt8(0, o + 2);
    dir.writeUInt8(0, o + 3);
    dir.writeUInt16LE(1, o + 4);
    dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(p.data.length, o + 8);
    dir.writeUInt32LE(offset, o + 12);
    offset += p.data.length;
  });
  fs.writeFileSync(out, Buffer.concat([header, dir, ...pngs.map((p) => p.data)]));
  return out;
}

export async function exportFaviconSet(markSvgPath: string, outDir: string, opts: { name: string; themeColor: string; background: string }): Promise<string[]> {
  fs.mkdirSync(outDir, { recursive: true });
  const svgOut = path.join(outDir, 'favicon.svg');
  fs.copyFileSync(markSvgPath, svgOut);
  // Wrap the mark in an HTML page so it scales to every icon size crisply.
  const wrapper = path.join(outDir, '_icon-render.html');
  const svg = fs.readFileSync(markSvgPath, 'utf8');
  const render = (bg: string, pad: number) =>
    `<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:${bg}}body{display:grid;place-items:center}svg{width:${100 - pad * 2}%;height:${100 - pad * 2}%}</style></head><body>${svg}</body></html>`;
  const files: string[] = [svgOut];

  fs.writeFileSync(wrapper, render('transparent', 0));
  const transparentSizes = [16, 32, 48, 192, 512];
  const tJobs = transparentSizes.map((s) => ({ source: wrapper, out: path.join(outDir, `icon-${s}.png`), width: s, height: s, transparent: true }));
  files.push(...(await exportPngs(tJobs)));

  fs.writeFileSync(wrapper, render(opts.background, 12));
  files.push(...(await exportPngs([{ source: wrapper, out: path.join(outDir, 'apple-touch-icon.png'), width: 180, height: 180 }])));
  files.push(...(await exportPngs([{ source: wrapper, out: path.join(outDir, 'icon-maskable-512.png'), width: 512, height: 512 }])));
  fs.rmSync(wrapper, { force: true });

  const ico = writeIco(
    [16, 32, 48].map((s) => ({ size: s, data: fs.readFileSync(path.join(outDir, `icon-${s}.png`)) })),
    path.join(outDir, 'favicon.ico')
  );
  files.push(ico);

  const manifest = {
    name: opts.name,
    short_name: opts.name.slice(0, 12),
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    theme_color: opts.themeColor,
    background_color: opts.background,
    display: 'standalone',
  };
  const manifestPath = path.join(outDir, 'site.webmanifest');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  files.push(manifestPath);
  const snippet = path.join(outDir, 'head-snippet.html');
  fs.writeFileSync(
    snippet,
    `<link rel="icon" href="/favicon.ico" sizes="32x32">\n<link rel="icon" href="/favicon.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">\n<meta name="theme-color" content="${opts.themeColor}">\n`
  );
  files.push(snippet);
  return files;
}
