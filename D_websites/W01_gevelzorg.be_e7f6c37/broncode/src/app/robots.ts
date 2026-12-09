import type { MetadataRoute } from 'next';
import { site } from '@/lib/config';
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      ...(site.indexing ? { allow: '/', disallow: ['/api/', '/keystatic/'] } : { disallow: '/' }),
    },
    ...(site.indexing ? { sitemap: `${site.url}/sitemap.xml` } : {}),
  };
}
