import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const routes = [
    '',
    '/parts',
    '/categories',
    '/repairs',
    '/sell-electronics',
    '/track-request',
    '/partners',
    '/contact',
    '/request-part',
    '/about',
    '/how-it-works',
    '/faq',
    '/privacy-policy',
    '/terms',
    '/shipping-policy',
    '/return-refund-policy',
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === '' || route === '/parts' ? 'daily' : 'monthly',
    priority: route === '' ? 1 : 0.7,
  }));
}
