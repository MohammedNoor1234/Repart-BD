'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, MessageSquare, ShieldCheck, Star } from 'lucide-react';
import { FilterSelect } from '@/components/marketplace/FilterSelect';
import { submitProductReviewAction, type ReviewActionState } from '@/lib/reviews/actions';
import type { EligibleReviewOrderItem, ProductReviewsSummary } from '@/lib/reviews/queries';

const INITIAL_STATE: ReviewActionState = { status: 'idle' };

function StarRow({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`h-3.5 w-3.5 ${
            n <= Math.round(rating) ? 'fill-[#A83D42] text-[#A83D42]' : 'text-[#D6D0C7]'
          }`}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

export function ProductReviewsSection({
  productId,
  summary,
  eligibleOrders,
  isAuthenticated,
}: {
  productId: string;
  summary: ProductReviewsSummary;
  eligibleOrders: EligibleReviewOrderItem[];
  isAuthenticated: boolean;
}) {
  const [state, formAction, pending] = useActionState(submitProductReviewAction, INITIAL_STATE);
  const [rating, setRating] = useState(5);
  const unreviewed = eligibleOrders.filter((o) => !o.alreadySubmitted);

  return (
    <section
      id="reviews"
      aria-labelledby="product-reviews-heading"
      className="mt-12 border-t border-[#E8E3DC] pt-10"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#77736F]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#849B83]" aria-hidden="true" />
            <span>Verified Delivered Purchases Only</span>
          </span>
          <h2 id="product-reviews-heading" className="mt-1 font-serif text-3xl text-[#171717]">
            Customer <span className="italic">Reviews</span>
          </h2>
        </div>

        {summary.averageRating !== null && (
          <div className="flex items-center gap-2.5 rounded-full border border-[#E8E3DC] bg-white px-4 py-2 text-xs">
            <StarRow rating={summary.averageRating} />
            <span className="font-mono font-semibold text-[#171717]">
              {summary.averageRating.toFixed(1)}
            </span>
            <span className="text-[#77736F]">
              ({summary.reviewCount} verified {summary.reviewCount === 1 ? 'review' : 'reviews'})
            </span>
          </div>
        )}
      </div>

      {summary.migrationPending ? (
        <div className="mt-6 rounded-2xl border border-[#E8E3DC] bg-white p-6 text-xs text-[#77736F]">
          Verified product reviews are temporarily unavailable right now. No unverified or
          placeholder ratings are shown.
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Existing approved reviews */}
          <div className="space-y-3 lg:col-span-7">
            {summary.reviews.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#E8E3DC] bg-white/70 p-6 text-center">
                <MessageSquare className="mx-auto h-5 w-5 text-[#77736F]" aria-hidden="true" />
                <p className="mt-2 font-serif text-lg text-[#171717]">No verified reviews yet</p>
                <p className="mt-1 text-xs text-[#77736F]">
                  Only customers who received this exact part in a delivered order can submit a
                  moderated review.
                </p>
              </div>
            ) : (
              summary.reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-2xl border border-[#E8E3DC] bg-white p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StarRow rating={rev.rating} />
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#849B83]/15 px-2 py-0.5 font-mono text-[9.5px] font-medium text-[#2F4430]">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        <span>Verified Buyer</span>
                      </span>
                    </div>
                    <span className="font-mono text-[10.5px] text-[#77736F]">
                      {new Date(rev.createdAt).toLocaleDateString('en-BD', { dateStyle: 'medium' })}
                    </span>
                  </div>
                  {rev.title && (
                    <h3 className="mt-2.5 text-sm font-semibold text-[#171717]">{rev.title}</h3>
                  )}
                  <p className="mt-1.5 text-xs leading-relaxed text-[#242323]">{rev.body}</p>
                </article>
              ))
            )}
          </div>

          {/* Verified review form */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[#E8E3DC] bg-white p-5">
              <h3 className="font-serif text-xl text-[#171717]">Share Your Experience</h3>
              {!isAuthenticated ? (
                <p className="mt-2 text-xs leading-relaxed text-[#77736F]">
                  <Link href="/auth/login" className="font-medium text-[#A83D42] underline">
                    Sign in
                  </Link>{' '}
                  after receiving this part in a delivered order to post a verified review.
                </p>
              ) : unreviewed.length === 0 ? (
                <p className="mt-2 text-xs leading-relaxed text-[#77736F]">
                  {eligibleOrders.length > 0
                    ? 'You have already submitted a review for each delivered order containing this part.'
                    : 'Reviews are restricted to accounts with a delivered order containing this part.'}
                </p>
              ) : (
                <form action={formAction} className="mt-3 space-y-3" noValidate>
                  <input type="hidden" name="productId" value={productId} />
                  <div>
                    <label htmlFor="rev-order" className="block text-xs font-medium text-[#242323]">
                      Delivered Order
                    </label>
                    <div className="mt-1">
                      <FilterSelect
                        id="rev-order"
                        name="orderId"
                        ariaLabel="Select delivered order"
                        variant="field"
                        defaultValue={unreviewed[0]?.orderId ?? ''}
                        options={unreviewed.map((o) => ({
                          value: o.orderId,
                          label: o.orderNumber,
                        }))}
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-[#242323]">Rating</span>
                    <input type="hidden" name="rating" value={String(rating)} />
                    <div className="mt-1.5 flex gap-1.5" role="radiogroup" aria-label="Star rating">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRating(n)}
                          aria-label={`${n} star${n === 1 ? '' : 's'}`}
                          aria-pressed={rating === n}
                          className={`rounded-lg border p-1.5 transition-colors ${
                            n <= rating
                              ? 'border-[#A83D42] bg-[#A83D42]/10 text-[#A83D42]'
                              : 'border-[#E8E3DC] bg-white text-[#77736F]'
                          }`}
                        >
                          <Star
                            className={`h-4 w-4 ${n <= rating ? 'fill-[#A83D42]' : ''}`}
                            aria-hidden="true"
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="rev-title" className="block text-xs font-medium text-[#242323]">
                      Headline (Optional)
                    </label>
                    <input
                      id="rev-title"
                      name="title"
                      maxLength={120}
                      placeholder="Short summary..."
                      className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-2 text-xs text-[#171717]"
                    />
                  </div>

                  <div>
                    <label htmlFor="rev-body" className="block text-xs font-medium text-[#242323]">
                      Review (10–1,500 chars)
                    </label>
                    <textarea
                      id="rev-body"
                      name="body"
                      rows={3}
                      maxLength={1500}
                      placeholder="How did compatibility, packaging, and testing condition match expectations?"
                      className="mt-1 w-full rounded-xl border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3 py-2 text-xs text-[#171717]"
                    />
                  </div>

                  {state.status !== 'idle' && state.message && (
                    <p
                      role="status"
                      className={`rounded-xl p-2.5 text-[11px] ${
                        state.status === 'success'
                          ? 'bg-[#849B83]/15 text-[#2F4430]'
                          : 'bg-[#A83D42]/10 text-[#8E2F34]'
                      }`}
                    >
                      {state.message}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={pending}
                    className="w-full rounded-full bg-[#171717] py-2.5 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42] disabled:opacity-50"
                  >
                    {pending ? 'Submitting...' : 'Submit for Moderation'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
