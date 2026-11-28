/**
 * Frame-perfect MP4 export without ffmpeg.
 *
 * 1. Capture: open the motion piece, pause every Web Animation (and call window.__diRenderAt(t) for
 *    WebGL/3D runtimes) and screenshot each frame at an exact time — deterministic, never drops frames.
 * 2. Encode: WebCodecs VideoEncoder (H.264, AVCC) inside the browser, exact µs timestamps.
 * 3. Mux: a standard, non-fragmented MP4 written here ("faststart": moov before mdat).
 * 4. Verify: load the file in a <video> element and read duration and dimensions back.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { withBrowser, type BrowserPage } from './browser.js';

const u8 = (n: number) => Buffer.from([n & 255]);
const u16 = (n: number) => {
  const b = Buffer.alloc(2);
  b.writeUInt16BE(n & 0xffff, 0);
  return b;
};
const u32 = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0, 0);
  return b;
};
const zeros = (n: number) => Buffer.alloc(n);
const str = (s: string) => Buffer.from(s, 'ascii');

function box(type: string, ...payload: Buffer[]): Buffer {
  const body = Buffer.concat(payload);
  return Buffer.concat([u32(8 + body.length), str(type), body]);
}

function fullBox(type: string, version: number, flags: number, ...payload: Buffer[]): Buffer {
  return box(type, u8(version), Buffer.from([(flags >> 16) & 255, (flags >> 8) & 255, flags & 255]), ...payload);
}

const MATRIX = Buffer.concat([u32(0x00010000), u32(0), u32(0), u32(0), u32(0x00010000), u32(0), u32(0), u32(0), u32(0x40000000)]);

export interface EncodedSample {
  key: boolean;
  data: Buffer;
}

/** Writes a single-track H.264 MP4 (ISO BMFF). Samples must be AVCC (length-prefixed) with uniform duration. */
export function muxMp4(opts: { width: number; height: number; fps: number; avcC: Buffer; samples: EncodedSample[] }): Buffer {
  const { width, height, fps, avcC, samples } = opts;
  const timescale = 90000;
  const delta = Math.round(timescale / fps);
  const n = samples.length;
  const mediaDuration = n * delta;
  const movieDuration = Math.round((n * 1000) / fps);

  const ftyp = box('ftyp', str('isom'), u32(512), str('isom'), str('iso2'), str('avc1'), str('mp41'));
  const mvhd = fullBox('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(movieDuration), u32(0x00010000), u16(0x0100), zeros(10), MATRIX, zeros(24), u32(2));
  const tkhd = fullBox('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(movieDuration), zeros(8), u16(0), u16(0), u16(0), u16(0), MATRIX, u32(width << 16), u32(height << 16));
  const mdhd = fullBox('mdhd', 0, 0, u32(0), u32(0), u32(timescale), u32(mediaDuration), u16(0x55c4), u16(0));
  const hdlr = fullBox('hdlr', 0, 0, u32(0), str('vide'), zeros(12), Buffer.from('DI VideoHandler\0', 'ascii'));
  const vmhd = fullBox('vmhd', 0, 1, u16(0), zeros(6));
  const dinf = box('dinf', fullBox('dref', 0, 0, u32(1), fullBox('url ', 0, 1)));
  const compressor = Buffer.alloc(32);
  const label = 'DESIGN INTELLIGENCE';
  compressor.writeUInt8(label.length, 0);
  compressor.write(label, 1, 'ascii');
  const avc1 = box('avc1', zeros(6), u16(1), u16(0), u16(0), zeros(12), u16(width), u16(height), u32(0x00480000), u32(0x00480000), u32(0), u16(1), compressor, u16(0x0018), u16(0xffff), box('avcC', avcC), box('pasp', u32(1), u32(1)));
  const stsd = fullBox('stsd', 0, 0, u32(1), avc1);
  const stts = fullBox('stts', 0, 0, u32(1), u32(n), u32(delta));
  const keys = samples.map((s, i) => (s.key ? i + 1 : 0)).filter(Boolean);
  const stss = fullBox('stss', 0, 0, u32(keys.length), ...keys.map(u32));
  const stsc = fullBox('stsc', 0, 0, u32(1), u32(1), u32(n), u32(1));
  const stsz = fullBox('stsz', 0, 0, u32(0), u32(n), ...samples.map((s) => u32(s.data.length)));
  const build = (offset: number) => {
    const stco = fullBox('stco', 0, 0, u32(1), u32(offset));
    const stbl = box('stbl', stsd, stts, stss, stsc, stsz, stco);
    const minf = box('minf', vmhd, dinf, stbl);
    const mdia = box('mdia', mdhd, hdlr, minf);
    const trak = box('trak', tkhd, mdia);
    return box('moov', mvhd, trak);
  };
  const moovProbe = build(0);
  const offset = ftyp.length + moovProbe.length + 8;
  const moov = build(offset);
  const payload = Buffer.concat(samples.map((s) => s.data));
  const mdatHeader = Buffer.concat([u32(8 + payload.length), str('mdat')]);
  return Buffer.concat([ftyp, moov, mdatHeader, payload]);
}

function pickCodecs(width: number, height: number, fps: number): string[] {
  const mbs = Math.ceil(width / 16) * Math.ceil(height / 16);
  const rate = mbs * fps;
  const level = mbs <= 3600 && rate <= 108000 ? '1f' : mbs <= 8192 && rate <= 245760 ? '28' : mbs <= 8704 && rate <= 522240 ? '2a' : '33';
  return [`avc1.6400${level}`, `avc1.4d00${level}`, `avc1.4200${level}`, 'avc1.640033', 'avc1.42002a'];
}

export interface VideoExportResult {
  path: string;
  bytes: number;
  frames: number;
  codec: string;
  width: number;
  height: number;
  fps: number;
  verified: { duration: number; width: number; height: number; playable: boolean };
}

export async function exportMp4(
  htmlPath: string,
  out: string,
  opts: { width: number; height: number; durationMs: number; fps?: number; bitrate?: number; onProgress?: (done: number, total: number) => void; posterPath?: string; posterAtMs?: number }
): Promise<VideoExportResult & { poster?: string }> {
  const fps = opts.fps ?? 30;
  const width = opts.width - (opts.width % 2);
  const height = opts.height - (opts.height % 2);
  const total = Math.max(2, Math.round((opts.durationMs / 1000) * fps));
  const bitrate = opts.bitrate ?? Math.round(Math.min(14e6, Math.max(3e6, width * height * fps * 0.12)));
  const helperDir = fs.mkdtempSync(path.join(os.tmpdir(), 'di-encoder-'));
  const helperPage = path.join(helperDir, 'encoder.html');
  fs.writeFileSync(helperPage, '<!DOCTYPE html><html><head><meta charset="utf-8"><title>DI encoder</title></head><body></body></html>');

  try {
    return await withBrowser(async (browser) => {
      const page = await browser.newPage({ width, height, deviceScaleFactor: 1, mobile: false });
      const extra: BrowserPage[] = [];
      try {
        await page.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => undefined);
        await page.goto(htmlPath, 300);
        // Encode inside the capture page whenever it is a secure context (file:// and https:// are): a single tab is
        // never background-throttled. Only for insecure origins fall back to a file:// helper tab, then bring the
        // capture page back to the front so its frames keep rendering.
        let enc: BrowserPage = page;
        if (!(await page.evaluate<boolean>("typeof VideoEncoder === 'function' && window.isSecureContext === true"))) {
          enc = await browser.newPage({ width: 320, height: 240 });
          extra.push(enc);
          await enc.goto(helperPage, 50);
          await page.send('Page.bringToFront').catch(() => undefined);
        }
        const codecs = pickCodecs(width, height, fps);
        const codec = await enc.evaluate<string | null>(
          `(async () => { for (const c of ${JSON.stringify(codecs)}) { try { const s = await VideoEncoder.isConfigSupported({ codec: c, width: ${width}, height: ${height}, bitrate: ${bitrate}, framerate: ${fps}, avc: { format: 'avc' } }); if (s.supported) return c; } catch (e) {} } return null; })()`,
          true
        );
        if (!codec) throw new Error('This browser cannot encode H.264 with WebCodecs.');
        // Namespaced so the motion piece's own globals are never touched. Back-pressure waits on 'dequeue' events
        // (not timers), so encoding speed does not depend on timer throttling.
        await enc.evaluate(
          `(() => { const E = window.__diEnc = { chunks: [], desc: null, err: null };
            E.v = new VideoEncoder({ output: (c, meta) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); E.chunks.push({ key: c.type === 'key', data: b }); if (meta && meta.decoderConfig && meta.decoderConfig.description && !E.desc) { const d = meta.decoderConfig.description; E.desc = new Uint8Array(d.buffer ? d.buffer.slice(d.byteOffset || 0, (d.byteOffset || 0) + d.byteLength) : d); } }, error: (e) => { E.err = String(e); } });
            E.v.configure({ codec: ${JSON.stringify(codec)}, width: ${width}, height: ${height}, bitrate: ${bitrate}, framerate: ${fps}, latencyMode: 'quality', avc: { format: 'avc' } });
            E.add = async (b64, i) => { const blob = await (await fetch('data:image/jpeg;base64,' + b64)).blob(); const bmp = await createImageBitmap(blob); const f = new VideoFrame(bmp, { timestamp: Math.round(i * 1e6 / ${fps}), duration: Math.round(1e6 / ${fps}) }); E.v.encode(f, { keyFrame: i % ${fps * 2} === 0 }); f.close(); bmp.close(); while (E.v.encodeQueueSize > 3 && !E.err) await new Promise((r) => E.v.addEventListener('dequeue', r, { once: true })); if (E.err) throw new Error(E.err); return true; };
            E.b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
            return true; })()`
        );
        // Default poster = the settled final frame (every DI template ends on its resolved brand state).
        const posterFrame = opts.posterPath ? Math.min(total - 1, Math.max(0, opts.posterAtMs === undefined ? total - 1 : Math.round((opts.posterAtMs / 1000) * fps))) : -1;
        for (let i = 0; i < total; i++) {
          const t = (i / fps) * 1000;
          await page.evaluate(`(function(){document.getAnimations().forEach(function(a){a.pause();a.currentTime=${t.toFixed(2)}});if(typeof window.__diRenderAt==='function')window.__diRenderAt(${(t / 1000).toFixed(4)});return true})()`);
          const shot = await page.screenshot({ format: 'jpeg', quality: 92 });
          if (i === posterFrame && opts.posterPath) {
            fs.mkdirSync(path.dirname(opts.posterPath), { recursive: true });
            fs.writeFileSync(opts.posterPath, shot);
          }
          await enc.evaluate(`__diEnc.add(${JSON.stringify(shot.toString('base64'))}, ${i})`, true, 60000);
          opts.onProgress?.(i + 1, total);
        }
        await enc.evaluate('__diEnc.v.flush().then(() => true)', true, 120000);
        const err = await enc.evaluate<string | null>('__diEnc.err');
        if (err) throw new Error(`Encoder error: ${err}`);
        const desc = await enc.evaluate<string>('__diEnc.b64(__diEnc.desc || new Uint8Array())');
        const count = await enc.evaluate<number>('__diEnc.chunks.length');
        const samples: EncodedSample[] = [];
        for (let i = 0; i < count; i += 40) {
          const batch = await enc.evaluate<Array<{ key: boolean; b64: string }>>(`__diEnc.chunks.slice(${i}, ${i + 40}).map(c => ({ key: c.key, b64: __diEnc.b64(c.data) }))`, false, 60000);
          for (const c of batch) samples.push({ key: c.key, data: Buffer.from(c.b64, 'base64') });
        }
        await enc.evaluate('(() => { try { __diEnc.v.close(); } catch (e) {} __diEnc.chunks = []; return true; })()').catch(() => undefined);
        if (!desc) throw new Error('Encoder produced no AVC decoder configuration.');
        const mp4 = muxMp4({ width, height, fps, avcC: Buffer.from(desc, 'base64'), samples });
        fs.mkdirSync(path.dirname(out), { recursive: true });
        fs.writeFileSync(out, mp4);

        // Verify by decoding the file in a <video> element of a file:// helper page (capture is finished, so tab
        // order no longer matters): duration, dimensions and a successful seek.
        const verifier = await browser.newPage({ width: 320, height: 240 });
        extra.push(verifier);
        await verifier.goto(helperPage, 50);
        const verified = await verifier.evaluate<{ duration: number; width: number; height: number; playable: boolean }>(
          `new Promise((resolve) => { const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; let done = false;
            const finish = (ok) => { if (done) return; done = true; resolve({ duration: Number.isFinite(v.duration) ? Math.round(v.duration * 1000) / 1000 : -1, width: v.videoWidth, height: v.videoHeight, playable: ok }); };
            v.onloadeddata = () => { v.currentTime = Math.min(v.duration / 2, 1); }; v.onseeked = () => finish(true); v.onerror = () => finish(false); setTimeout(() => finish(false), 15000);
            v.src = ${JSON.stringify(pathToFileURL(out).href)}; document.body.appendChild(v); })`,
          true,
          20000
        );
        return { path: out, bytes: mp4.length, frames: samples.length, codec, width, height, fps, verified, ...(opts.posterPath && posterFrame >= 0 ? { poster: opts.posterPath } : {}) };
      } finally {
        for (const p of extra) await p.close().catch(() => undefined);
        await page.close();
      }
    });
  } finally {
    fs.rmSync(helperDir, { recursive: true, force: true });
  }
}
