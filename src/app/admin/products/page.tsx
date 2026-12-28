import type { Metadata } from 'next';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  Edit3,
  Plus,
  Search,
} from 'lucide-react';
import { AdminEmptyRow } from '@/components/admin/AdminEmptyRow';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { requireStaffUser } from '@/lib/auth/session';
import { getAdminProducts, getCatalogOptions } from '@/lib/catalog/queries';
import { PRODUCT_STATUS_LABELS } from '@/lib/catalog/validation';
import { AdminProductStatusToggle } from '@/components/admin/AdminProductStatusToggle';
import { formatBdt } from '@/lib/domain/pricing';
import { TEST_STATUS_LABELS } from '@/lib/domain/grades';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Products | Admin',
};

interface Props {
  searchParams: Promise<{
    q?: string;
    category?: string;
    brand?: string;
    status?: string;
    stock?: string;
    sort?: string;
  }>;
}

export default async function AdminProductsPage({ searchParams }: Props) {
  await requireStaffUser('/admin/products');
  const params = await searchParams;

  const [products, options] = await Promise.all([
    getAdminProducts({
      q: params.q,
      categoryId: params.category,
      brandId: params.brand,
      status: params.status,
      stock: params.stock,
      sort: params.sort,
    }),
    getCatalogOptions(),
  ]);

  const lowCount = products.filter((p) => p.isLowStock).length;
  const outCount = products.filter((p) => p.stockQty === 0).length;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Catalog Management"
        title="Products"
        subtitle="Create, edit, publish, and monitor graded spare-part inventory."
        count={products.length}
        countLabel="SKU"
        actions={
          <>
            <Link
              href="/admin/inventory"
              className="rounded-lg border border-[#E8E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#171717] hover:border-[#171717]"
            >
              Inventory Ledger
            </Link>
            <Link
              href="/admin/products/new"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#A83D42] px-4 py-2 text-xs font-medium text-white hover:bg-[#8E2F34]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Product</span>
            </Link>
          </>
        }
      />

      {(lowCount > 0 || outCount > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C65B60]/35 bg-[#A83D42]/[0.05] px-4 py-3 text-xs text-[#8E2F34]">
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>{lowCount}</strong> low-stock SKU(s) and <strong>{outCount}</strong> out-of-stock SKU(s) in the current view.
            </span>
          </span>
          <Link href="/admin/inventory" className="font-medium underline underline-offset-4">
            Adjust stock →
          </Link>
        </div>
      )}

      {/* Search, Filter & Sort */}
      <form
        method="GET"
        action="/admin/products"
        className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#E8E3DC] bg-white p-3.5 sm:grid-cols-2 lg:grid-cols-12"
      >
        <div className="relative lg:col-span-3">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#77736F]" />
          <input
            type="search"
            name="q"
            defaultValue={params.q ?? ''}
            placeholder="Search name, SKU, or slug..."
            aria-label="Search products"
            className="w-full rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/40 py-2 pr-3 pl-9 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          name="category"
          defaultValue={params.category ?? ''}
          aria-label="Filter products by category"
          className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-2 text-xs text-[#171717] lg:col-span-2"
        >
          <option value="">All Categories</option>
          {options.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          name="brand"
          defaultValue={params.brand ?? ''}
          aria-label="Filter products by brand"
          className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-2 text-xs text-[#171717] lg:col-span-2"
        >
          <option value="">All Brands</option>
          {options.brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <select
          name="status"
          defaultValue={params.status ?? ''}
          aria-label="Filter products by status"
          className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-2 text-xs text-[#171717]"
        >
          <option value="">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
        <select
          name="stock"
          defaultValue={params.stock ?? ''}
          aria-label="Filter products by stock level"
          className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-2 text-xs text-[#171717]"
        >
          <option value="">All Stock</option>
          <option value="in">In Stock</option>
          <option value="low">Low Stock</option>
          <option value="out">Out of Stock</option>
        </select>
        <select
          name="sort"
          defaultValue={params.sort ?? 'newest'}
          aria-label="Sort products"
          className="rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-2 text-xs text-[#171717]"
        >
          <option value="newest">Newest</option>
          <option value="name">Name A–Z</option>
          <option value="price_asc">Price Low</option>
          <option value="price_desc">Price High</option>
          <option value="stock_asc">Stock Low</option>
        </select>
        <div className="flex gap-1.5 lg:col-span-2">
          <button
            type="submit"
            className="flex-1 rounded-lg bg-[#171717] px-3 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
          >
            Apply
          </button>
          <Link
            href="/admin/products"
            className="rounded-lg border border-[#E8E3DC] px-3 py-2 text-xs text-[#77736F] hover:text-[#171717]"
          >
            Reset
          </Link>
        </div>
      </form>

      <div className="overflow-x-auto rounded-xl border border-[#E8E3DC] bg-white">
        {products.length === 0 ? (
          <AdminEmptyRow
            title="No products match your filters"
            description="Adjust your search or filter selections, or add a new spare-part SKU."
            resetHref="/admin/products"
            actionHref="/admin/products/new"
            actionLabel="Add Product"
          />
        ) : (
          <table className="w-full min-w-[880px] text-left text-xs">
            <thead className="border-b border-[#E8E3DC] bg-[#F8F6F2] font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
              <tr>
                <th className="px-4 py-3">Product / SKU</th>
                <th className="px-4 py-3">Category / Brand</th>
                <th className="px-4 py-3">Grade / Test</th>
                <th className="px-4 py-3 text-right">Price</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3DC]">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-[#F8F6F2]/50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]">
                        {p.primaryImageUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={p.primaryImageUrl}
                            alt={p.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center font-mono text-[8px] text-[#77736F]">
                            NO IMG
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={`/admin/products/${p.id}`}
                          className="block truncate font-medium text-[#171717] hover:text-[#A83D42]"
                        >
                          {p.name}
                        </Link>
                        <span className="font-mono text-[10px] text-[#77736F]">{p.sku}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#77736F]">
                    <p className="text-[#171717]">{p.categoryName}</p>
                    <p className="text-[11px]">{p.brandName ?? 'Unbranded'}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-mono font-semibold text-[#171717]">
                      Grade {p.conditionGrade}
                    </span>
                    <p className="text-[10.5px] text-[#77736F]">
                      {TEST_STATUS_LABELS[p.testStatus].label}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-[#171717]">
                    {formatBdt(p.priceBdt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10.5px] font-medium ${
                        p.stockQty === 0
                          ? 'border-[#A83D42]/35 bg-[#A83D42]/12 text-[#8E2F34]'
                          : p.isLowStock
                            ? 'border-[#C65B60]/40 bg-[#C65B60]/12 text-[#8E2F34]'
                            : 'border-[#849B83]/45 bg-[#849B83]/15 text-[#2F4430]'
                      }`}
                    >
                      {p.stockQty === 0
                        ? 'Out (0)'
                        : p.isLowStock
                          ? `Low (${p.stockQty})`
                          : p.stockQty}
                    </span>
                    <p className="mt-0.5 font-mono text-[9.5px] text-[#77736F]">
                      min {p.minStockThreshold}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${
                        p.status === 'published'
                          ? 'border-[#849B83]/45 bg-[#849B83]/18 text-[#2F4430]'
                          : p.status === 'archived'
                            ? 'border-[#E8E3DC] bg-[#F8F6F2] text-[#77736F]'
                            : 'border-[#C65B60]/35 bg-[#C65B60]/10 text-[#8E2F34]'
                      }`}
                    >
                      {PRODUCT_STATUS_LABELS[p.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <AdminProductStatusToggle
                        productId={p.id}
                        currentStatus={p.status}
                      />
                      <Link
                        href={`/admin/products/${p.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#171717] hover:border-[#171717]"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>Edit</span>
                      </Link>
                      {p.status === 'published' && (
                        <Link
                          href={`/parts/${p.slug}`}
                          target="_blank"
                          aria-label={`View ${p.name} on storefront`}
                          className="rounded-lg border border-[#E8E3DC] p-1 text-[#77736F] hover:text-[#171717]"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
