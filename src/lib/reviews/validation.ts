import { z } from 'zod';

export const REVIEW_STATUS_VALUES = ['pending', 'approved', 'rejected'] as const;
export type ReviewStatus = (typeof REVIEW_STATUS_VALUES)[number];

export const submitReviewSchema = z.object({
  orderId: z.string().uuid('Select a valid delivered order.'),
  productId: z.string().uuid('Select a valid product.'),
  rating: z.number().int().min(1, 'Rating must be 1–5 stars.').max(5, 'Rating must be 1–5 stars.'),
  title: z.string().trim().max(120, 'Title must be 120 characters or fewer.').default(''),
  body: z
    .string()
    .trim()
    .min(10, 'Please share at least 10 characters about the part.')
    .max(1500, 'Review must be 1,500 characters or fewer.'),
});

export const adminModerateReviewSchema = z.object({
  reviewId: z.string().uuid(),
  status: z.enum(['approved', 'rejected']),
  adminNotes: z.string().trim().max(500).optional().or(z.literal('')),
});

export function computeAverageRating(ratings: readonly number[]): {
  average: number | null;
  count: number;
} {
  const valid = ratings.filter((r) => Number.isFinite(r) && r >= 1 && r <= 5);
  if (valid.length === 0) return { average: null, count: 0 };
  const sum = valid.reduce((acc, r) => acc + r, 0);
  return {
    average: Math.round((sum / valid.length) * 10) / 10,
    count: valid.length,
  };
}
