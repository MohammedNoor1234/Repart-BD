'use client';

import { useActionState, useState, useTransition } from 'react';
import { FolderPlus, Loader2, Pencil, Trash2, X } from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import {
  createCategoryAction,
  deleteCategoryAction,
  updateCategoryAction,
  type CategoryActionState,
} from '@/lib/catalog/category-actions';
import { slugifyProductName } from '@/lib/catalog/validation';

export interface AdminCategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  isFeatured: boolean;
  isActive: boolean;
  productCount: number;
}

const INIT: CategoryActionState = { status: 'idle' };

export function AdminCategoriesClient({ categories }: { categories: AdminCategoryRow[] }) {
  const [createState, createAction, creating] = useActionState(createCategoryAction, INIT);
  const [updateState, updateAction, updating] = useActionState(updateCategoryAction, INIT);
  const [editing, setEditing] = useState<AdminCategoryRow | null>(null);
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [deleteFeedback, setDeleteFeedback] = useState<{ status: 'success' | 'error'; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="space-y-6">
      {/* Create Custom Category */}
      <form
        action={createAction}
        className="space-y-4 rounded-2xl border border-[#E8E3DC] bg-white p-5 sm:p-6"
      >
        <div className="flex items-center gap-2">
          <FolderPlus className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[#171717]">Add Custom Category</h2>
        </div>
        <StatusBanner state={createState} radius="lg" />

        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-4">
          <input
            name="name"
            required
            value={newName}
            onChange={(e) => {
              const v = e.target.value;
              setNewName(v);
              setNewSlug(slugifyProductName(v));
            }}
            placeholder="Category name (e.g., Graphics Cards)"
            className="rounded-lg border border-[#E8E3DC] px-3 py-2 sm:col-span-2"
          />
          <input
            name="slug"
            required
            value={newSlug}
            onChange={(e) => setNewSlug(e.target.value)}
            placeholder="graphics-cards"
            className="rounded-lg border border-[#E8E3DC] px-3 py-2 font-mono"
          />
          <input
            name="sortOrder"
            type="number"
            min={0}
            defaultValue={10}
            placeholder="Sort order"
            className="rounded-lg border border-[#E8E3DC] px-3 py-2 font-mono"
          />
          <input
            name="description"
            placeholder="Short description (optional)"
            className="rounded-lg border border-[#E8E3DC] px-3 py-2 sm:col-span-3"
          />
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#171717] px-4 py-2 font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
          >
            {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Create Category</span>
          </button>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[#242323]">
          <input type="checkbox" name="isFeatured" className="h-4 w-4 accent-[#A83D42]" />
          <span>Mark as featured category</span>
        </label>
      </form>

      {deleteFeedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-xs ${
            deleteFeedback.status === 'success'
              ? 'border-[#849B83]/45 bg-[#849B83]/15 text-[#2F4430]'
              : 'border-[#A83D42]/35 bg-[#A83D42]/[0.06] text-[#8E2F34]'
          }`}
        >
          {deleteFeedback.message}
        </div>
      )}

      {/* Edit Modal / Inline Card */}
      {editing && (
        <form
          action={updateAction}
          className="space-y-3 rounded-2xl border border-[#A83D42]/35 bg-[#FAF8F5] p-5 text-xs"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-[#171717]">Edit Category: {editing.name}</h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              aria-label="Close editor"
              className="rounded-full p-1 text-[#77736F] hover:bg-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <StatusBanner state={updateState} radius="lg" />
          <input type="hidden" name="categoryId" value={editing.id} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <input
              name="name"
              required
              defaultValue={editing.name}
              className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 sm:col-span-2"
            />
            <input
              name="slug"
              required
              defaultValue={editing.slug}
              className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 font-mono"
            />
            <input
              name="sortOrder"
              type="number"
              min={0}
              defaultValue={editing.sortOrder}
              className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 font-mono"
            />
            <input
              name="description"
              defaultValue={editing.description}
              className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 sm:col-span-4"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-5">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  name="isFeatured"
                  defaultChecked={editing.isFeatured}
                  className="h-4 w-4 accent-[#A83D42]"
                />
                <span>Featured</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  name="isActive"
                  defaultChecked={editing.isActive}
                  className="h-4 w-4 accent-[#A83D42]"
                />
                <span>Active on storefront</span>
              </label>
            </div>
            <button
              type="submit"
              disabled={updating}
              className="rounded-lg bg-[#A83D42] px-4 py-2 font-medium text-white hover:bg-[#8E2F34] disabled:opacity-50"
            >
              {updating ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E8E3DC] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-[#E8E3DC] bg-[#F8F6F2] font-mono text-[10px] uppercase text-[#77736F]">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Slug</th>
                <th className="px-4 py-3 text-right">Order</th>
                <th className="px-4 py-3 text-right">Products</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3DC]">
              {categories.map((cat) => (
                <tr key={cat.id}>
                  <td className="px-4 py-3 font-medium text-[#171717]">
                    {cat.name}
                    {cat.isFeatured && (
                      <span className="ml-2 rounded-full bg-[#849B83]/18 px-2 py-0.5 font-mono text-[9.5px] text-[#2F4430]">
                        Featured
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-[#77736F]">{cat.slug}</td>
                  <td className="px-4 py-3 text-right font-mono">{cat.sortOrder}</td>
                  <td className="px-4 py-3 text-right font-mono font-semibold">{cat.productCount}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] ${
                        cat.isActive
                          ? 'bg-[#849B83]/18 text-[#2F4430]'
                          : 'bg-[#F8F6F2] text-[#77736F]'
                      }`}
                    >
                      {cat.isActive ? 'Active' : 'Hidden'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditing(cat)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E8E3DC] px-2.5 py-1 text-[11px] font-medium hover:border-[#A83D42]"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={isPending || cat.productCount > 0}
                        title={
                          cat.productCount > 0
                            ? 'Cannot delete while products use this category'
                            : 'Delete unused category'
                        }
                        onClick={() => {
                          startTransition(async () => {
                            const res = await deleteCategoryAction(cat.id);
                            setDeleteFeedback(res);
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E8E3DC] px-2.5 py-1 text-[11px] text-[#77736F] hover:border-[#A83D42] hover:text-[#A83D42] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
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
