'use client';

import { useActionState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  ImagePlus,
  Loader2,
  RefreshCw,
  Star,
  Trash2,
} from 'lucide-react';
import {
  addProductCompatibilityAction,
  deleteProductImageAction,
  removeProductCompatibilityAction,
  setPrimaryProductImageAction,
  uploadProductImageAction,
  type CatalogActionState,
} from '@/lib/catalog/actions';
import type {
  AdminProductCompatibility,
  AdminProductImage,
} from '@/lib/catalog/queries';

const INITIAL_STATE: CatalogActionState = { status: 'idle' };

function StatusBanner({ state }: { state: CatalogActionState }) {
  if (state.status === 'idle' || !state.message) return null;
  const ok = state.status === 'success';
  return (
    <div
      className={`flex items-center gap-2 rounded-lg border p-2.5 text-xs ${
        ok
          ? 'border-[#849B83]/45 bg-[#849B83]/15 text-[#2F4430]'
          : 'border-[#A83D42]/35 bg-[#A83D42]/[0.06] text-[#8E2F34]'
      }`}
    >
      {ok ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <AlertCircle className="h-3.5 w-3.5 shrink-0" />}
      <span>{state.message}</span>
    </div>
  );
}

export function AdminProductImagesPanel({
  productId,
  productName,
  images,
}: {
  productId: string;
  productName: string;
  images: AdminProductImage[];
}) {
  const [uploadState, uploadAction, uploading] = useActionState(
    uploadProductImageAction,
    INITIAL_STATE
  );
  const [primaryState, primaryAction, settingPrimary] = useActionState(
    setPrimaryProductImageAction,
    INITIAL_STATE
  );
  const [delState, delAction, deleting] = useActionState(
    deleteProductImageAction,
    INITIAL_STATE
  );

  return (
    <div className="space-y-4 rounded-xl border border-[#E8E3DC] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
            <ImagePlus className="h-4 w-4 text-[#A83D42]" />
            <span>Product Images (Supabase Storage: product-images)</span>
          </h2>
          <p className="mt-0.5 text-[11px] text-[#77736F]">
            JPEG, PNG, or WebP up to 5 MB. Staff-only upload/delete enforced by storage RLS.
          </p>
        </div>
        <span className="font-mono text-[10.5px] text-[#77736F]">{images.length} image(s)</span>
      </div>

      <StatusBanner state={uploadState} />
      <StatusBanner state={primaryState} />
      <StatusBanner state={delState} />

      <form
        action={uploadAction}
        className="grid grid-cols-1 gap-3 rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/60 p-4 sm:grid-cols-12 sm:items-end"
      >
        <input type="hidden" name="productId" value={productId} />
        <div className="sm:col-span-5">
          <label htmlFor="img-file" className="block text-[11px] font-medium text-[#242323]">
            Select Image File *
          </label>
          <input
            id="img-file"
            name="image"
            type="file"
            required
            accept="image/jpeg,image/png,image/webp"
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-2.5 py-1.5 text-xs text-[#171717]"
          />
        </div>
        <div className="sm:col-span-4">
          <label htmlFor="img-alt" className="block text-[11px] font-medium text-[#242323]">
            Alt Text
          </label>
          <input
            id="img-alt"
            name="altText"
            defaultValue={productName}
            placeholder="Describe part angle / label..."
            className="mt-1 w-full rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
          />
        </div>
        <div className="flex flex-col gap-2 sm:col-span-3">
          <label className="inline-flex items-center gap-1.5 text-[11px] text-[#242323]">
            <input
              type="checkbox"
              name="makePrimary"
              defaultChecked={images.length === 0}
              className="h-3.5 w-3.5 accent-[#A83D42]"
            />
            <span>Set as primary</span>
          </label>
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#171717] px-3 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50"
          >
            {uploading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Upload Image</span>
          </button>
        </div>
      </form>

      {images.length === 0 ? (
        <p className="py-4 text-center text-xs text-[#77736F]">
          No images uploaded yet. Product cards currently show a clean placeholder glyph.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((img) => (
            <div
              key={img.id}
              className={`overflow-hidden rounded-xl border bg-white ${
                img.isPrimary ? 'border-[#849B83] ring-1 ring-[#849B83]/40' : 'border-[#E8E3DC]'
              }`}
            >
              <div className="relative aspect-[4/3] bg-[#F8F6F2]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.url}
                  alt={img.altText || productName}
                  className="h-full w-full object-cover"
                />
                {img.isPrimary && (
                  <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-[#2F4430] px-2 py-0.5 font-mono text-[9.5px] uppercase text-white">
                    <Star className="h-2.5 w-2.5 fill-current" /> Primary
                  </span>
                )}
              </div>

              <div className="space-y-2 p-3 text-xs">
                <p className="truncate text-[11px] text-[#77736F]" title={img.altText}>
                  {img.altText || 'No alt text'}
                </p>

                <div className="flex flex-wrap items-center gap-1.5">
                  {!img.isPrimary && (
                    <form action={primaryAction}>
                      <input type="hidden" name="productId" value={productId} />
                      <input type="hidden" name="imageId" value={img.id} />
                      <button
                        type="submit"
                        disabled={settingPrimary}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E8E3DC] px-2 py-1 text-[10.5px] font-medium text-[#171717] hover:border-[#849B83]"
                      >
                        <Star className="h-3 w-3" />
                        <span>Make Primary</span>
                      </button>
                    </form>
                  )}

                  <form action={delAction}>
                    <input type="hidden" name="productId" value={productId} />
                    <input type="hidden" name="imageId" value={img.id} />
                    <button
                      type="submit"
                      disabled={deleting}
                      className="inline-flex items-center gap-1 rounded-md border border-[#A83D42]/30 px-2 py-1 text-[10.5px] font-medium text-[#8E2F34] hover:bg-[#A83D42]/10"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Delete</span>
                    </button>
                  </form>
                </div>

                {/* Replace existing image */}
                <form
                  action={uploadAction}
                  className="flex items-center gap-1.5 border-t border-[#E8E3DC] pt-2"
                >
                  <input type="hidden" name="productId" value={productId} />
                  <input type="hidden" name="replaceImageId" value={img.id} />
                  <input type="hidden" name="altText" value={img.altText || productName} />
                  <input
                    name="image"
                    type="file"
                    required
                    accept="image/jpeg,image/png,image/webp"
                    className="min-w-0 flex-1 text-[10px] text-[#77736F]"
                  />
                  <button
                    type="submit"
                    disabled={uploading}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E8E3DC] bg-[#F8F6F2] px-2 py-1 text-[10.5px] font-medium text-[#171717] hover:border-[#171717]"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Replace</span>
                  </button>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminProductCompatibilityPanel({
  productId,
  items,
}: {
  productId: string;
  items: AdminProductCompatibility[];
}) {
  const [addState, addAction, adding] = useActionState(
    addProductCompatibilityAction,
    INITIAL_STATE
  );
  const [remState, remAction, removing] = useActionState(
    removeProductCompatibilityAction,
    INITIAL_STATE
  );

  return (
    <div className="space-y-4 rounded-xl border border-[#E8E3DC] bg-white p-5">
      <div>
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
          <Cpu className="h-4 w-4 text-[#849B83]" />
          <span>Compatible Device Models</span>
        </h2>
        <p className="mt-0.5 text-[11px] text-[#77736F]">
          Listed on the customer product detail page so buyers can confirm model/revision fit.
        </p>
      </div>

      <StatusBanner state={addState} />
      <StatusBanner state={remState} />

      <form
        action={addAction}
        className="grid grid-cols-1 gap-2.5 rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]/60 p-3.5 sm:grid-cols-12"
      >
        <input type="hidden" name="productId" value={productId} />
        <input
          name="brandName"
          required
          placeholder="Brand (e.g., Dell)"
          className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs sm:col-span-3"
        />
        <input
          name="modelName"
          required
          placeholder="Model (e.g., Latitude 5420)"
          className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs sm:col-span-4"
        />
        <input
          name="notes"
          placeholder="Revision / connector note (optional)"
          className="rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs sm:col-span-3"
        />
        <button
          type="submit"
          disabled={adding}
          className="rounded-lg bg-[#171717] px-3 py-2 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-50 sm:col-span-2"
        >
          Add Model
        </button>
      </form>

      {items.length === 0 ? (
        <p className="text-xs text-[#77736F]">No compatible models linked yet.</p>
      ) : (
        <div className="divide-y divide-[#E8E3DC] rounded-lg border border-[#E8E3DC]">
          {items.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
              <div>
                <span className="font-medium text-[#171717]">
                  {c.brandName} · {c.modelName}
                </span>
                {c.notes && <span className="ml-2 text-[#77736F]">({c.notes})</span>}
              </div>
              <form action={remAction}>
                <input type="hidden" name="productId" value={productId} />
                <input type="hidden" name="compatId" value={c.id} />
                <button
                  type="submit"
                  disabled={removing}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-[10.5px] font-medium text-[#8E2F34] hover:bg-[#A83D42]/10"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Remove</span>
                </button>
              </form>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
