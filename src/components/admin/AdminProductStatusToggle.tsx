'use client';

import { useActionState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  toggleProductStatusAction,
  type CatalogActionState,
} from '@/lib/catalog/actions';
import type { ProductStatus } from '@/types/domain';

const INITIAL_STATE: CatalogActionState = { status: 'idle' };

export function AdminProductStatusToggle({
  productId,
  currentStatus,
}: {
  productId: string;
  currentStatus: ProductStatus;
}) {
  const [state, formAction, pending] = useActionState(
    toggleProductStatusAction,
    INITIAL_STATE
  );
  const nextStatus: ProductStatus = currentStatus === 'published' ? 'archived' : 'published';
  const label = currentStatus === 'published' ? 'Deactivate' : 'Activate';

  return (
    <form action={formAction} className="inline-flex flex-col items-end">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="status" value={nextStatus} />
      <button
        type="submit"
        disabled={pending}
        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors disabled:opacity-50 ${
          currentStatus === 'published'
            ? 'border-[#E8E3DC] bg-white text-[#77736F] hover:border-[#A83D42] hover:text-[#A83D42]'
            : 'border-[#849B83]/45 bg-[#849B83]/15 text-[#2F4430] hover:bg-[#849B83]/25'
        }`}
      >
        {pending && <Loader2 className="h-3 w-3 animate-spin" />}
        <span>{label}</span>
      </button>
      {state.status === 'error' && state.message && (
        <span className="mt-1 max-w-[160px] text-[10px] text-[#A83D42]">{state.message}</span>
      )}
    </form>
  );
}
