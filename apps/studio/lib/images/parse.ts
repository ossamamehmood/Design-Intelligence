import type { PhotoAsk } from './types';

/** Reads a Pollinations photo URL that DI built (lib/compose/kit.ts photoUrl) back into a request, or null. */
export function parsePhotoUrl(raw: string): PhotoAsk | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' || u.hostname !== 'image.pollinations.ai' || !u.pathname.startsWith('/prompt/')) return null;
  const prompt = decodeURIComponent(u.pathname.slice('/prompt/'.length)).replace(/\s+/g, ' ').trim().slice(0, 500);
  if (prompt.length < 3) return null;
  const num = (k: string, d: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number(u.searchParams.get(k)) || d)));
  // The part before DI's style suffix ("... Soft natural light, editorial photography, ...") and before the first
  // comma is the subject: "handmade stoneware mug, oak table, ..." searches as "handmade stoneware mug".
  const subject = prompt.split('. ')[0].split(',')[0].replace(/[^\p{L}\p{N}\s'-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return { prompt, subject, width: num('width', 1200, 256, 2048), height: num('height', 800, 256, 2048), seed: num('seed', 1, 0, 2_147_483_647) };
}
