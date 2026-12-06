/**
 * GET /api/card: a link preview, thumbnail, ad size or cover as a PNG, drawn from the query string in well under a
 * second (see lib/card). Deterministic, so it is cached hard; a website can use it as its og:image.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { cardElement, readCard } from '@/lib/card';

export const runtime = 'nodejs';

// Host Grotesk (SIL OFL), DI's own type: regular for the lines, semibold for the title.
let fonts: Promise<Array<{ name: string; data: Buffer; weight: 400 | 600; style: 'normal' }>> | null = null;
const loadFonts = () =>
  (fonts ??= Promise.all(
    ([400, 600] as const).map(async (weight) => ({ name: 'Host Grotesk', data: await readFile(path.join(process.cwd(), 'lib', 'fonts', `HostGrotesk-${weight}.ttf`)), weight, style: 'normal' as const }))
  ).catch((e) => {
    fonts = null; // try again next time; this card falls back to the default font
    throw e;
  }));

export async function GET(req: Request) {
  const spec = readCard(new URL(req.url).searchParams);
  const { el, width, height } = cardElement(spec);
  const loaded = await loadFonts().catch(() => undefined);
  return new ImageResponse(el, {
    width,
    height,
    fonts: loaded,
    headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, stale-while-revalidate=86400' },
  });
}
