'use client';

import { useActionState } from 'react';
import { Check, Star, X } from 'lucide-react';
import { adminModerateReviewAction, type ReviewActionState } from '@/lib/reviews/actions';
import type { AdminReviewRow } from '@/lib/reviews/queries';

const INITIAL: ReviewActionState = { status: 'idle' };

function ReviewModerationCard({ review }: { review: AdminReviewRow }) {
  const [state, formAction, pending] = useActionState(adminModerateReviewAction, INITIAL);

  return (
    <div className="rounded-2xl border border-[#E8E3DC] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#171717]">
            {review.productName}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium ${
              review.status === 'approved'
                ? 'bg-[#849B83]/20 text-[#2F4430]'
                : review.status === 'rejected'
                  ? 'bg-[#A83D42]/15 text-[#8E2F34]'
                  : 'bg-amber-100 text-amber-900'
            }`}
          >
            {review.status}
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-xs text-[#A83D42]">
            <Star className="h-3.5 w-3.5 fill-[#A83D42]" aria-hidden="true" />
            <span>{review.rating}/5</span>
          </span>
        </div>
        <span className="font-mono text-[10.5px] text-[#77736F]">
          {new Date(review.createdAt).toLocaleString('en-BD', { dateStyle: 'medium', timeStyle: 'short' })}
        </span>
      </div>

      {review.title && <h3 className="mt-2.5 text-sm font-semibold text-[#171717]">{review.title}</h3>}
      <p className="mt-1 text-xs leading-relaxed text-[#242323]">{review.body}</p>

      <form action={formAction} className="mt-4 flex flex-col gap-3 border-t border-[#E8E3DC] pt-3 sm:flex-row sm:items-end">
        <input type="hidden" name="reviewId" value={review.id} />
        <div className="min-w-0 flex-1">
          <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[#77736F]">
            Private Internal Note (never shown to customers)
          </label>
          <input
            name="adminNotes"
            defaultValue={review.adminNotes}
            maxLength={500}
            placeholder="Moderation note..."
            className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-2 text-xs text-[#171717]"
          />
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="submit"
            name="status"
            value="approved"
            disabled={pending}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#2F4430] px-4 py-2 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Approve</span>
          </button>
          <button
            type="submit"
            name="status"
            value="rejected"
            disabled={pending}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#A83D42]/40 bg-white px-4 py-2 text-xs font-medium text-[#A83D42] hover:bg-[#A83D42] hover:text-white disabled:opacity-50"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reject</span>
          </button>
        </div>
      </form>
      {state.status !== 'idle' && state.message && (
        <p className={`mt-2 text-[11px] ${state.status === 'success' ? 'text-[#2F4430]' : 'text-[#A83D42]'}`}>
          {state.message}
        </p>
      )}
    </div>
  );
}

export function AdminReviewsClient({ rows }: { rows: AdminReviewRow[] }) {
  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#E8E3DC] bg-white p-10 text-center text-xs text-[#77736F]">
        No verified product reviews in this queue yet.
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {rows.map((review) => (
        <ReviewModerationCard key={review.id} review={review} />
      ))}
    </div>
  );
}
