import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { requireStaffUser } from '@/lib/auth/session';
import { getCatalogOptions } from '@/lib/catalog/queries';
import { AdminProductFormClient } from '@/components/admin/AdminProductFormClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'New Product | Admin',
};

export default async function AdminNewProductPage() {
  await requireStaffUser('/admin/products/new');
  const options = await getCatalogOptions();

  return (
    <div className="space-y-5">
      <Link
        href="/admin/products"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Back to Products</span>
      </Link>

      <div className="border-b border-[#E8E3DC] pb-4">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#A83D42]">
          Catalog Management
        </span>
        <h1 className="mt-1 font-serif text-3xl text-[#171717]">Add New Product</h1>
        <p className="mt-1 text-xs text-[#77736F]">
          Opening stock is recorded automatically in <code className="font-mono">inventory_movements</code> via <code className="font-mono">adjust_inventory_atomic()</code>. After creating the product, upload photos and compatible models on its edit page.
        </p>
      </div>

      <AdminProductFormClient mode="create" options={options} />
    </div>
  );
}
