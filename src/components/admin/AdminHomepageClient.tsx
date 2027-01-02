'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { Sparkles, Star } from 'lucide-react';
import { toggleProductHomepagePlacementAction } from '@/lib/catalog/category-actions';
import { formatBdt } from '@/lib/domain/pricing';

export interface HomepagePlacementRow {
  id: string;
  sku: string;
  name: string;
  categoryName: string;
  priceBdt: number;
  status: string;
  isFeatured: boolean;
  isRecentDrop: boolean;
}

export function AdminHomepageClient({
  items: initialItems,
  recentDropColumnReady,
}: {
  items: HomepagePlacementRow[];
  recentDropColumnReady: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const toggle = (id: string, field: 'is_featured' | 'is_recent_drop', nextVal: boolean) => {
    setFeedback(null);
    startTransition(async () => {
      const res = await toggleProductHomepagePlacementAction({
        productId: id,
        field,
        value: nextVal,
      });
      if (res.status === 'success') {
        setItems((prev) =>
          prev.map((row) =>
            row.id === id
              ? {
                  ...row,
                  ...(field === 'is_featured'
                    ? { isFeatured: nextVal }
                    : { isRecentDrop: nextVal }),
                }
              : row
          )
        );
        setFeedback({ tone: 'ok', text: res.message });
      } else {
        setFeedback({ tone: 'err', text: res.message });
      }
    });
  };

  return (
    <div className="space-y-4">
      {!recentDropColumnReady && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900">
          <strong>Migration 0016 pending:</strong> Independent <em>Recent Drops</em> toggles activate
          once <code>0016_audit_upgrade.sql</code> is applied. Until then, Recent Drops displays the
          newest published products automatically, while <strong>Featured</strong> works live today.
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-2.5 text-xs ${
            feedback.tone === 'ok'
              ? 'border-[#849B83]/45 bg-[#849B83]/15 text-[#2F4430]'
              : 'border-[#A83D42]/35 bg-[#A83D42]/[0.06] text-[#8E2F34]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[#E8E3DC] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="border-b border-[#E8E3DC] bg-[#F8F6F2] font-mono text-[10px] uppercase text-[#77736F]">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Price</th>
                <th className="px-4 py-3 text-center">Featured Spare Parts</th>
                <th className="px-4 py-3 text-center">What&apos;s New &amp; Recent Drops</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3DC]">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/products/${item.id}`}
                      className="font-medium text-[#171717] hover:text-[#A83D42] hover:underline"
                    >
                      {item.name}
                    </Link>
                    <span className="block font-mono text-[10px] text-[#77736F]">{item.sku}</span>
                  </td>
                  <td className="px-4 py-3 text-[#77736F]">{item.categoryName}</td>
                  <td className="px-4 py-3 text-right font-mono">{formatBdt(item.priceBdt)}</td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => toggle(item.id, 'is_featured', !item.isFeatured)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
                        item.isFeatured
                          ? 'border-[#171717] bg-[#171717] text-[#F8F6F2]'
                          : 'border-[#E8E3DC] bg-white text-[#77736F] hover:border-[#171717]'
                      }`}
                    >
                      <Star className={`h-3 w-3 ${item.isFeatured ? 'fill-current' : ''}`} />
                      <span>{item.isFeatured ? 'Featured' : 'Off'}</span>
                    </button>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      disabled={isPending || !recentDropColumnReady}
                      onClick={() => toggle(item.id, 'is_recent_drop', !item.isRecentDrop)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors disabled:opacity-45 ${
                        item.isRecentDrop
                          ? 'border-[#A83D42] bg-[#A83D42] text-white'
                          : 'border-[#E8E3DC] bg-white text-[#77736F] hover:border-[#A83D42]'
                      }`}
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>{item.isRecentDrop ? 'Pinned Drop' : 'Auto / Off'}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
