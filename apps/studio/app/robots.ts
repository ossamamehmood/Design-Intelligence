import type { MetadataRoute } from 'next';

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://di-studio.vercel.app';

export default function robots(): MetadataRoute.Robots {
  return {
    // Pages are open to every crawler; the API is for apps, not search results.
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/'] }],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
