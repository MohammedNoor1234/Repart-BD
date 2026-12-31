'use client';

import { useActionState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { moveRecordToTrashAction, type TrashActionState } from '@/lib/trash/actions';
import type { TrashEntityType } from '@/lib/trash/validation';

const INITIAL_STATE: TrashActionState = { status: 'idle' };

export function AdminMoveToTrashButton({
  entityType,
  entityId,
  label,
}: {
  entityType: TrashEntityType;
  entityId: string;
  label: string;
}) {
  const [state, formAction, pending] = useActionState(moveRecordToTrashAction, INITIAL_STATE);

  return (
    <form
      action={formAction}
      className="space-y-3 rounded-xl border border-[#A83D42]/25 bg-[#A83D42]/[0.04] p-4"
    >
      <div>
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#8E2F34]">
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>Move to Trash Bin</span>
        </h2>
        <p className="mt-0.5 text-[11px] text-[#77736F]">
          Unpublishes <strong>{label}</strong> and holds it in Trash for 5 days before automatic
          permanent deletion (records linked to orders remain archived).
        </p>
      </div>

      <StatusBanner state={state} size="compact" radius="lg" />

      <input type="hidden" name="entityType" value={entityType} />
      <input type="hidden" name="entityId" value={entityId} />

      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          name="reason"
          maxLength={300}
          placeholder="Optional deletion reason..."
          className="min-w-0 flex-1 rounded-lg border border-[#E8E3DC] bg-white px-3 py-2 text-xs text-[#171717]"
        />
        <button
          type="submit"
          disabled={pending}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#A83D42]/40 bg-white px-4 py-2 text-xs font-medium text-[#8E2F34] hover:bg-[#A83D42] hover:text-white disabled:opacity-50"
        >
          {pending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>Move to Trash</span>
        </button>
      </div>
    </form>
  );
}
