import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, CheckCircle2, History } from 'lucide-react';
import { requireStaffUser } from '@/lib/auth/session';
import { getAdminProductById, getCatalogOptions } from '@/lib/catalog/queries';
import { MOVEMENT_TYPE_LABELS } from '@/lib/catalog/validation';
import { AdminMoveToTrashButton } from '@/components/admin/AdminMoveToTrashButton';
import { AdminProductFormClient } from '@/components/admin/AdminProductFormClient';
import {
  AdminProductCompatibilityPanel,
  AdminProductImagesPanel,
} from '@/components/admin/AdminProductDetailExtras';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Edit Product | Admin',
};

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}

export default async function AdminEditProductPage({ params, searchParams }: Props) {
  await requireStaffUser('/admin/products');
  const { id } = await params;
  const qs = await searchParams;

  const [product, options] = await Promise.all([
    getAdminProductById(id),
    getCatalogOptions(),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/products"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77736F] hover:text-[#171717]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Products</span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href={`/admin/inventory?product=${product.id}`}
            className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] hover:border-[#171717]"
          >
            Adjust Stock ({product.stockQty})
          </Link>
          {product.status === 'published' && (
            <Link
              href={`/parts/${product.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1 rounded-lg border border-[#E8E3DC] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
            >
              <span>View Live</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>

      {qs.created === '1' && (
        <div className="flex items-center gap-2 rounded-xl border border-[#849B83]/45 bg-[#849B83]/15 p-3 text-xs text-[#2F4430]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>Product created! You can now upload images and link compatible device models below.</span>
        </div>
      )}

      <div className="border-b border-[#E8E3DC] pb-4">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#A83D42]">
          <span>{product.sku}</span>
          {product.sourceBuybackId && (
            <Link
              href={`/admin/buybacks/${product.sourceBuybackId}`}
              className="rounded-full border border-[#849B83]/45 bg-[#849B83]/15 px-2 py-0.5 text-[#2F4430] hover:underline"
            >
              Recovered from {product.sourceBuybackRef ?? 'Buyback'}
            </Link>
          )}
        </div>
        <h1 className="mt-1 font-serif text-3xl text-[#171717]">{product.name}</h1>
      </div>

      <AdminProductImagesPanel
        productId={product.id}
        productName={product.name}
        images={product.images}
      />

      <AdminProductFormClient mode="edit" options={options} product={product} />

      <AdminProductCompatibilityPanel
        productId={product.id}
        items={product.compatibility}
      />

      <AdminMoveToTrashButton
        entityType="product"
        entityId={product.id}
        label={product.name}
      />

      {/* Product-Scoped Inventory Movement History */}
      <div className="rounded-xl border border-[#E8E3DC] bg-white p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
          <History className="h-4 w-4 text-[#A83D42]" />
          <span>Stock Movement History ({product.sku})</span>
        </h2>
        {product.recentMovements.length === 0 ? (
          <p className="mt-2 text-xs text-[#77736F]">No stock movements recorded yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-[#E8E3DC] font-mono text-[10px] uppercase text-[#77736F]">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3 text-right">Prev</th>
                  <th className="py-2 pr-3 text-right">Change</th>
                  <th className="py-2 pr-3 text-right">New</th>
                  <th className="py-2 pr-3">Reason</th>
                  <th className="py-2">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E3DC]">
                {product.recentMovements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 pr-3 font-mono text-[10.5px] text-[#77736F]">
                      {new Date(m.createdAt).toLocaleString('en-BD')}
                    </td>
                    <td className="py-2 pr-3 text-[#171717]">
                      {MOVEMENT_TYPE_LABELS[m.movementType] ?? m.movementType}
                    </td>
                    <td className="py-2 pr-3 text-right font-mono text-[#77736F]">{m.previousQty}</td>
                    <td
                      className={`py-2 pr-3 text-right font-mono font-semibold ${
                        m.quantityDelta > 0 ? 'text-[#2F4430]' : 'text-[#A83D42]'
                      }`}
                    >
                      {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </td>
                    <td className="py-2 pr-3 text-right font-mono font-semibold text-[#171717]">
                      {m.balanceAfter}
                    </td>
                    <td className="py-2 pr-3 text-[#242323]">{m.reason}</td>
                    <td className="py-2 text-[#77736F]">{m.performedByName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
