// Browser-safe: the client imports this, so it must not pull in server modules.
export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Reads a data-di-crop value ("x,y,w,h" in percent) into a box clamped to the image. Null when unusable. */
export function readCrop(v: string | null | undefined): Crop | null {
  const n = (v ?? '').split(/[\s,]+/).map(Number);
  if (n.length !== 4 || n.some((x) => !Number.isFinite(x))) return null;
  let [x, y, w, h] = n;
  // Some models answer in 0-1 fractions instead of percent.
  if (Math.max(x, y, w, h) <= 1) [x, y, w, h] = [x * 100, y * 100, w * 100, h * 100];
  x = Math.max(0, Math.min(100, x));
  y = Math.max(0, Math.min(100, y));
  w = Math.min(100 - x, w);
  h = Math.min(100 - y, h);
  return w >= 2 && h >= 2 ? { x, y, w, h } : null;
}
