import { readImage, orientation, usable, type ImageSource } from '../types';

/** Real stock photos, searched by subject. The best of the first results is picked by the design's seed, so a
 *  design keeps its photo when it is opened again. */
export const pexels: ImageSource = {
  id: 'pexels',
  name: 'Pexels',
  kind: 'stock',
  env: ['PEXELS_API_KEY'],
  free: 'Free key: real photos, 200 requests an hour (Pexels asks apps that use its API to link back to Pexels)',
  keyUrl: 'https://www.pexels.com/api/new/',
  async run(ask, [key], signal) {
    if (!ask.subject) return null;
    const q = new URL('https://api.pexels.com/v1/search');
    q.searchParams.set('query', ask.subject);
    q.searchParams.set('orientation', orientation(ask.width, ask.height));
    q.searchParams.set('per_page', '8');
    const r = await fetch(q, { headers: { authorization: key }, signal });
    if (!usable(r, 'pexels')) return null;
    const data = (await r.json()) as { photos?: Array<{ src?: Record<string, string> }> };
    const photos = (data.photos ?? []).filter((p) => p.src?.original);
    if (!photos.length) return null;
    const src = new URL(photos[ask.seed % Math.min(photos.length, 4)].src!.original);
    if (src.hostname !== 'images.pexels.com') return null;
    src.search = '';
    src.searchParams.set('auto', 'compress');
    src.searchParams.set('cs', 'tinysrgb');
    src.searchParams.set('fit', 'crop');
    src.searchParams.set('w', String(Math.min(ask.width, 1600)));
    src.searchParams.set('h', String(Math.min(ask.height, 1600)));
    return readImage(await fetch(src, { signal }), 'pexels');
  },
};
