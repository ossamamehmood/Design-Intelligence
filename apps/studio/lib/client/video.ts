/**
 * Video export: the design's own motion, frame by frame, as an MP4 (H.264) made in the browser with WebCodecs.
 * Every frame is the design held still at an exact moment, so the video matches the design and never drops frames,
 * however slow the capture is.
 *
 * A second, small copy (480 px, 12 fps) is made from the same frames for the video check, so a free model can watch
 * it without uploading the full file.
 */
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';

export interface VideoPlan {
  width: number;
  height: number;
  fps: number;
  seconds: number;
}

/** Even sizes (H.264 needs them), at most 1920 on the long side; length is the motion plus a held last frame. */
export function planVideo(frame: { w: number; h: number }, span: number, fps = 30): VideoPlan {
  const scale = Math.min(1, 1920 / Math.max(frame.w, frame.h));
  const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
  const seconds = Math.min(12, Math.max(3, Math.ceil((span + 2.5) * 2) / 2));
  return { width: even(frame.w), height: even(frame.h), fps, seconds };
}

/** An H.264 profile and level that fits the size: Baseline up to 720p, High above it. */
export function codecFor(width: number, height: number): string {
  const mbs = Math.ceil(width / 16) * Math.ceil(height / 16);
  if (mbs <= 3600) return 'avc1.42001f'; // Baseline 3.1, 1280x720
  if (mbs <= 8192) return 'avc1.640028'; // High 4.0, 1920x1080 / 1080x1920
  return 'avc1.640033'; // High 5.1
}

export const canEncode = () => typeof window !== 'undefined' && 'VideoEncoder' in window && 'VideoFrame' in window;

function encoder(width: number, height: number, fps: number, bitrate: number) {
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({ target, video: { codec: 'avc', width, height, frameRate: fps }, fastStart: 'in-memory' });
  let failed: Error | null = null;
  const enc = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => {
      failed = e as Error;
    },
  });
  enc.configure({ codec: codecFor(width, height), width, height, bitrate, framerate: fps, avc: { format: 'avc' } });
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  return {
    async add(src: ImageBitmap, i: number, keyEvery: number) {
      if (failed) throw failed;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(src, 0, 0, width, height);
      const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
      enc.encode(frame, { keyFrame: i % keyEvery === 0 });
      frame.close();
      if (enc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 10));
    },
    async done(): Promise<Blob> {
      await enc.flush();
      if (failed) throw failed;
      enc.close();
      muxer.finalize();
      return new Blob([target.buffer], { type: 'video/mp4' });
    },
  };
}

/**
 * Encodes `plan.seconds` of video. `frameAt(t)` returns the design at t seconds; frames that would repeat the
 * held last frame are reused instead of captured again.
 */
export async function encodeVideo(plan: VideoPlan, span: number, frameAt: (t: number) => Promise<ImageBitmap>, onProgress?: (done: number) => void): Promise<{ video: Blob; check: Blob }> {
  const total = Math.round(plan.seconds * plan.fps);
  const full = encoder(plan.width, plan.height, plan.fps, Math.min(12e6, plan.width * plan.height * plan.fps * 0.12));
  const cs = Math.min(1, 480 / Math.max(plan.width, plan.height));
  const cw = Math.max(2, Math.round((plan.width * cs) / 2) * 2);
  const ch = Math.max(2, Math.round((plan.height * cs) / 2) * 2);
  const checkFps = 12;
  const small = encoder(cw, ch, checkFps, 600_000);
  let last: ImageBitmap | null = null;
  let smallI = 0;
  for (let i = 0; i < total; i++) {
    const t = i / plan.fps;
    const held: boolean = !!last && t > span + 1 / plan.fps;
    const bmp: ImageBitmap = held && last ? last : await frameAt(t);
    if (bmp !== last) last?.close();
    last = bmp;
    await full.add(bmp, i, plan.fps * 2);
    if (t * checkFps >= smallI) {
      await small.add(bmp, smallI, checkFps * 2);
      smallI++;
    }
    onProgress?.((i + 1) / total);
  }
  last?.close();
  return { video: await full.done(), check: await small.done() };
}
