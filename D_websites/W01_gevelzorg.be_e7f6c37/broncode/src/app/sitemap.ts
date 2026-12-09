import type { MetadataRoute } from 'next';
import { site } from '@/lib/config';
import { designRoutes } from '@/design/pages';

export default function sitemap(): MetadataRoute.Sitemap {
  if (!site.indexing) return [];
  return designRoutes().map((path) => ({ url: `${site.url}${path === '/' ? '' : path}` }));
}
