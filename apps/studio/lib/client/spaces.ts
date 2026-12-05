'use client';
/**
 * Photos painted by free Hugging Face Spaces straight from the visitor's browser, on the visitor's own free GPU
 * allowance. Nothing passes through DI's server and no key is used, so this capacity grows with every visitor.
 */
import { paint, SPACES, SpaceBusy } from '../images/gradio';
import { parsePhotoUrl } from '../images/parse';

let restUntil = 0;

export async function fromBrowserSpaces(url: string): Promise<Blob | null> {
  if (Date.now() < restUntil) return null;
  const ask = parsePhotoUrl(url);
  if (!ask) return null;
  let failed = 0;
  let spent = false;
  for (const space of SPACES) {
    try {
      const res = await paint(space, ask, { signal: AbortSignal.timeout(90_000) });
      if (res) return await res.blob();
      failed++;
    } catch (e) {
      if (e instanceof SpaceBusy && e.quota) {
        spent = true;
        break;
      }
      failed++;
    }
  }
  // This visitor's free allowance looks spent (or Hugging Face is down): stop asking for a while.
  if (spent || failed >= SPACES.length) restUntil = Date.now() + 20 * 60_000;
  return null;
}
