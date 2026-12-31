'use client';

import { useActionState } from 'react';
import { Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import {
  emptyTrashBinAction,
  permanentDeleteFromTrashAction,
  restoreFromTrashAction,
  type TrashActionState,
} from '@/lib/trash/actions';
import type { TrashBinRow } from '@/lib/trash/queries';

const INITIAL_STATE: TrashActionState = { status: 'idle' };

const TYPE_LABELS: Record<TrashBinRow['entityType'], string> = {
  product: 'Product',
  buyback_request: 'Buyback Request',
  part_request: 'Part Request',
};

function TrashRowActions({ row }: { row: TrashBinRow }) {
  const [restoreState, restoreAction, restoring] = useActionState(
    restoreFromTrashAction,
    INITIAL_STATE
  );
  const [deleteState, deleteAction, deleting] = useActionState(
    permanentDeleteFromTrashAction,
    INITIAL_STATE
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <form action={restoreAction}>
          <input type="hidden" name="entityType" value={row.entityType} />
          <input type="hidden" name="entityId" value={row.entityId} />
          <button
            type="submit"
            disabled={restoring || deleting}
            className="inline-flex items-center gap-1 rounded-full border border-[#849B83]/50 bg-[#849B83]/12 px-3 py-1 text-[11px] font-medium text-[#2F4430] hover:bg-[#849B83]/22 disabled:opacity-50"
          >
            {restoring ? (
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
            ) : (
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
            )}
            <span>Restore</span>
          </button>
        </form>

        <form action={deleteAction}>
          <input type="hidden" name="entityType" value={row.entityType} />
          <input type="hidden" name="entityId" value={row.entityId} />
          <button
            type="submit"
            disabled={restoring || deleting}
            className="inline-flex items-center gap-1 rounded-full border border-[#A83D42]/35 bg-white px-3 py-1 text-[11px] font-medium text-[#8E2F34] hover:bg-[#A83D42] hover:text-white disabled:opacity-50"
          >
            {deleting ? (
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="h-3 w-3" aria-hidden="true" />
            )}
            <span>Delete Forever</span>
          </button>
        </form>
      </div>
      <StatusBanner state={restoreState} size="compact" radius="lg" />
      <StatusBanner state={deleteState} size="compact" radius="lg" />
    </div>
  );
}

export function AdminTrashClient({ rows }: { rows: TrashBinRow[] }) {
  const [emptyState, emptyAction, emptying] = useActionState(emptyTrashBinAction, INITIAL_STATE);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8E3DC] bg-white p-4">
        <p className="text-xs text-[#77736F]">
          Soft-deleted items remain restorable for <strong>5 days</strong> before the daily server
          cron permanently purges eligible records. Financial &amp; audit records are excluded.
        </p>
        {rows.length > 0 && (
          <form action={emptyAction}>
            <button
              type="submit"
              disabled={emptying}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#A83D42] px-4 py-2 text-xs font-medium text-white hover:bg-[#8E2F34] disabled:opacity-50"
            >
              {emptying ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Empty Trash Now</span>
            </button>
          </form>
        )}
      </div>

      <StatusBanner state={emptyState} size="compact" radius="xl" />

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-[#E8E3DC] bg-white p-10 text-center text-xs text-[#77736F]">
          Trash Bin is empty.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E8E3DC] bg-white">
          <div className="divide-y divide-[#E8E3DC]">
            {rows.map((row) => (
              <div
                key={`${row.entityType}-${row.entityId}`}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#E8E3DC] px-2 py-0.5 font-mono text-[10px] uppercase text-[#242323]">
                      {TYPE_LABELS[row.entityType]}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                        row.expired
                          ? 'bg-[#A83D42]/12 text-[#8E2F34]'
                          : 'bg-[#F8F6F2] text-[#77736F]'
                      }`}
                    >
                      {row.remainingLabel}
                    </span>
                  </div>
                  <p className="truncate text-sm font-semibold text-[#171717]">{row.label}</p>
                  <p className="text-[11px] text-[#77736F]">
                    {row.meta} · Deleted {new Date(row.deletedAt).toLocaleString('en-BD')}
                    {row.deleteReason ? ` · Reason: ${row.deleteReason}` : ''}
                  </p>
                </div>
                <TrashRowActions row={row} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
