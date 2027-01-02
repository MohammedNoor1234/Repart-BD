import type { Metadata } from 'next';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import {
  AdminCategoriesClient,
  type AdminCategoryRow,
} from '@/components/admin/AdminCategoriesClient';
import { requireAdminUser } from '@/lib/auth/session';
import { createAdminRealmSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Categories Management',
  robots: { index: false, follow: false },
};

export default async function AdminCategoriesPage() {
  await requireAdminUser('/admin/categories');
  const supabase = await createAdminRealmSupabaseClient();

  const [catsRes, productsRes] = await Promise.all([
    supabase
      .from('product_categories')
      .select('id, name, slug, description, sort_order, is_featured, is_active')
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true }),
    supabase.from('products').select('category_id'),
  ]);

  const counts = new Map<string, number>();
  for (const row of productsRes.data ?? []) {
    const cid = String(row.category_id);
    counts.set(cid, (counts.get(cid) ?? 0) + 1);
  }

  const categories: AdminCategoryRow[] = (catsRes.data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description ?? '',
    sortOrder: Number(c.sort_order ?? 0),
    isFeatured: Boolean(c.is_featured),
    isActive: Boolean(c.is_active),
    productCount: counts.get(c.id) ?? 0,
  }));

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Marketplace Taxonomy"
        title="Product Categories"
        subtitle="Create custom categories, manage sorting and storefront visibility, and safely protect categories containing active products."
      />
      <AdminCategoriesClient categories={categories} />
    </div>
  );
}
