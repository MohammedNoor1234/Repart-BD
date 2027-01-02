import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import {
  AdminHomepageClient,
  type HomepagePlacementRow,
} from '@/components/admin/AdminHomepageClient';
import { requireStaffUser } from '@/lib/auth/session';
import { createAdminRealmSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Homepage Products Manager',
  robots: { index: false, follow: false },
};

export default async function AdminHomepagePage() {
  await requireStaffUser('/admin/homepage');
  const supabase = await createAdminRealmSupabaseClient();

  let recentDropColumnReady = true;
  let { data, error } = await supabase
    .from('products')
    .select(
      'id, sku, name, price_bdt, status, is_featured, is_recent_drop, product_categories(name)'
    )
    .eq('status', 'published')
    .order('created_at', { ascending: false })
    .limit(120);

  if (error) {
    recentDropColumnReady = false;
    const fallback = await supabase
      .from('products')
      .select('id, sku, name, price_bdt, status, is_featured, product_categories(name)')
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(120);
    data = (fallback.data ?? []).map((row) => ({ ...row, is_recent_drop: false }));
    error = fallback.error;
  }

  const items: HomepagePlacementRow[] = (data ?? []).map((r) => {
    const cat = Array.isArray(r.product_categories)
      ? r.product_categories[0]
      : r.product_categories;
    return {
      id: r.id,
      sku: r.sku,
      name: r.name,
      categoryName: (cat as { name?: string } | null)?.name ?? 'Spare Parts',
      priceBdt: Number(r.price_bdt),
      status: r.status,
      isFeatured: Boolean(r.is_featured),
      isRecentDrop: Boolean((r as { is_recent_drop?: boolean }).is_recent_drop),
    };
  });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Website Management"
        title="Homepage Sections"
        subtitle="Independently promote published products into Featured Spare Parts and What's New & Recent Drops."
        actions={
          <Link
            href="/admin/cms"
            className="rounded-full border border-[#E8E3DC] bg-white px-4 py-2 text-xs font-medium text-[#171717] hover:border-[#A83D42]"
          >
            Banners &amp; CMS →
          </Link>
        }
      />
      <AdminHomepageClient items={items} recentDropColumnReady={recentDropColumnReady} />
    </div>
  );
}
