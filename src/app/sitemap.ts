import type { MetadataRoute } from 'next';
import { resolvePublicSiteUrl } from '@/lib/seo/site-url';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = resolvePublicSiteUrl();
  const staticRoutes = [
    '',
    '/parts',
    '/categories',
    '/repairs',
    '/sell-electronics',
    '/seller/apply',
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

  const entries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === '' || route === '/parts' || route === '/categories' ? 'daily' : 'monthly',
    priority: route === '' ? 1 : route === '/parts' || route === '/categories' ? 0.9 : 0.7,
  }));

  if (!isSupabaseConfigured()) {
    return entries;
  }

  try {
    const supabase = await createServerSupabaseClient();
    const [prodRes, catRes] = await Promise.all([
      supabase
        .from('products')
        .select('slug, updated_at')
        .eq('status', 'published')
        .order('updated_at', { ascending: false })
        .limit(500),
      supabase.from('product_categories').select('slug').eq('is_active', true).limit(100),
    ]);

    for (const c of catRes.data ?? []) {
      if (!c.slug) continue;
      entries.push({
        url: `${baseUrl}/categories/${encodeURIComponent(String(c.slug))}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }

    for (const p of prodRes.data ?? []) {
      if (!p.slug) continue;
      entries.push({
        url: `${baseUrl}/parts/${encodeURIComponent(String(p.slug))}`,
        lastModified: p.updated_at ? new Date(String(p.updated_at)) : new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  } catch {
    // Gracefully fall back to static entries if catalog lookup fails during build/runtime.
  }

  return entries;
}
