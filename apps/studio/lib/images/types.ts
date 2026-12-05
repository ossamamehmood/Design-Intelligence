/**
 * The shared shape of every image source DI can use. A source is one file in ./sources that exports an
 * ImageSource; ./index.ts lists them in order. Adding a new free image model is: write the file, add one line.
 */
export type PhotoAsk = { prompt: string; subject: string; width: number; height: number; seed: number };
export type Photo = { bytes: ArrayBuffer; type: string; source: string };

export interface ImageSource {
  /** Stable id, shown in the `x-di-photo-source` header and in /api/free?roles=1. */
  id: string;
  name: string;
  /** 'stock' finds a real photo by subject; 'generate' paints the full prompt. */
  kind: 'stock' | 'generate';
  /**
   * Environment variables this source needs, all of them. `A|B` means either name works. Each may hold several
   * comma-separated values (more keys, more free quota): DI uses them in turn.
   */
  env: string[];
  /** What the free tier gives, in plain words, and where the owner gets a key. */
  free: string;
  keyUrl: string;
  /** Fetches one picture with these credentials (one value per `env` entry), or null on a miss. Throws Busy when
   *  the source is out of quota for now, so DI skips it for a while instead of asking again for every photo. */
  run(ask: PhotoAsk, creds: string[], signal?: AbortSignal): Promise<Photo | null>;
}

/** A source answered "not now" (rate limit, quota, no free GPU): skip it for `ms`. */
export class Busy extends Error {
  constructor(
    message: string,
    public ms = 10 * 60_000
  ) {
    super(message);
    this.name = 'Busy';
  }
}

export const MAX_BYTES = 8 * 1024 * 1024;

/** Throws Busy for the replies that mean "out of quota", returns false for any other failure. */
export function usable(res: Response, source: string): boolean {
  if (res.ok) return true;
  if (res.status === 429 || res.status === 402) {
    const after = Number(res.headers.get('retry-after')) * 1000;
    throw new Busy(`${source} ${res.status}`, after > 0 ? Math.min(after, 3_600_000) : undefined);
  }
  return false;
}

/** Image bytes from a response, if it really is a reasonably sized image. */
export async function readImage(res: Response, source: string): Promise<Photo | null> {
  if (!usable(res, source)) return null;
  const type = res.headers.get('content-type') ?? '';
  if (!type.startsWith('image/')) return null;
  if (Number(res.headers.get('content-length') ?? 0) > MAX_BYTES) return null;
  const bytes = await res.arrayBuffer();
  return bytes.byteLength > 1000 && bytes.byteLength <= MAX_BYTES ? { bytes, type, source } : null;
}

/** A base64 image (as JSON APIs return it) as a Photo. */
export function fromBase64(b64: string | undefined, source: string, type = 'image/jpeg'): Photo | null {
  if (!b64 || typeof b64 !== 'string') return null;
  const buf = Buffer.from(b64.replace(/^data:image\/\w+;base64,/, ''), 'base64');
  if (buf.byteLength < 1000 || buf.byteLength > MAX_BYTES) return null;
  const sniff = buf[0] === 0x89 ? 'image/png' : buf[0] === 0xff ? 'image/jpeg' : buf.subarray(8, 12).toString() === 'WEBP' ? 'image/webp' : type;
  return { bytes: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, type: sniff, source };
}

/** FLUX-family sizes: multiples of 32, long side at most `max`, short side at least 256. */
export function fluxSize(w: number, h: number, max = 1024): { width: number; height: number } {
  const k = Math.min(1, max / Math.max(w, h));
  const r32 = (x: number) => Math.max(256, Math.round((x * k) / 32) * 32);
  return { width: r32(w), height: r32(h) };
}

export const orientation = (w: number, h: number) => (w > h * 1.15 ? 'landscape' : h > w * 1.15 ? 'portrait' : 'square');
