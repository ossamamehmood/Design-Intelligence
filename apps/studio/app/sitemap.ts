import type { MetadataRoute } from 'next';

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://di-studio.vercel.app';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const page = (path: string, priority: number, changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency']) => ({ url: `${SITE}${path}`, lastModified: now, changeFrequency, priority });
  return [
    page('/', 1, 'weekly'),
    page('/studio', 0.9, 'weekly'),
    page('/canvas', 0.8, 'weekly'),
    page('/connect', 0.8, 'monthly'),
    page('/skills', 0.7, 'monthly'),
    page('/work', 0.7, 'weekly'),
    page('/brand', 0.5, 'monthly'),
    page('/status', 0.4, 'daily'),
    page('/terms', 0.3, 'yearly'),
    page('/privacy', 0.3, 'yearly'),
  ];
}
