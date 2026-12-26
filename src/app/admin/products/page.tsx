import { requireStaffUser } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { ComingNextPanel } from '@/components/admin/ComingNextPanel';

export const dynamic = 'force-dynamic';

export default async function AdminProductsPage() {
  await requireStaffUser('/admin/products');
  const supabase = await createServerSupabaseClient();
  const [products, cats, brands] = await Promise.all([
    supabase.from('products').select('id', { count: 'exact', head: true }),
    supabase.from('product_categories').select('id', { count: 'exact', head: true }),
    supabase.from('brands').select('id', { count: 'exact', head: true }),
  ]);

  return (
    <ComingNextPanel
      section="Catalog"
      title="Product Management"
      description="Live database counts are shown above. Full CRUD management for spare parts and product images is queued for the next milestone."
      metrics={[
        { label: 'Products', value: products.count ?? 0 },
        { label: 'Categories', value: cats.count ?? 0 },
        { label: 'Brands', value: brands.count ?? 0 },
      ]}
      plannedFeatures={[
        'Create, edit, publish, and archive spare-part listings',
        'Upload primary & gallery images to public product-images storage',
        'Manage compatible models, grading, test status, and pricing',
      ]}
    />
  );
}
