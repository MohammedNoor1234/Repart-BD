'use server';

import { revalidatePath } from 'next/cache';
import { getServerAuthContext } from '@/lib/auth/session';
import {
  enforceRateLimit,
  formatRateLimitError,
  RATE_LIMIT_RULES,
} from '@/lib/server/rate-limit';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { MAX_WISHLIST_ITEMS, sanitizeWishlistSlugs } from './storage';

export interface WishlistSyncResult {
  synced: boolean;
  migrationPending: boolean;
  slugs: string[];
  error?: string;
}

function isMissingWishlistTable(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    /wishlist_items.*does not exist|could not find.*wishlist_items/i.test(err.message ?? '')
  );
}

/**
 * Loads the authenticated user's persisted wishlist slugs and optionally merges
 * browser-local slugs into `public.wishlist_items` (migration 0014).
 * Falls back cleanly to browser-local storage when unauthenticated or migration pending.
 */
export async function syncAccountWishlistAction(
  localSlugs: string[]
): Promise<WishlistSyncResult> {
  const safeLocal = sanitizeWishlistSlugs(localSlugs);
  if (!isSupabaseConfigured()) {
    return { synced: false, migrationPending: false, slugs: safeLocal };
  }

  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { synced: false, migrationPending: false, slugs: safeLocal };
  }

  const rl = await enforceRateLimit(RATE_LIMIT_RULES.wishlistSync, auth.userId);
  if (!rl.allowed) {
    return {
      synced: false,
      migrationPending: false,
      slugs: safeLocal,
      error: formatRateLimitError(rl.retryAfterSeconds),
    };
  }

  const supabase = await createServerSupabaseClient();

  if (safeLocal.length > 0) {
    const { data: matchedProducts, error: lookupErr } = await supabase
      .from('products')
      .select('id, slug')
      .eq('status', 'published')
      .in('slug', safeLocal)
      .limit(MAX_WISHLIST_ITEMS);

    if (!lookupErr && Array.isArray(matchedProducts) && matchedProducts.length > 0) {
      const { error: upsertErr } = await supabase.from('wishlist_items').upsert(
        matchedProducts.map((p) => ({
          user_id: auth.userId!,
          product_id: p.id,
        })),
        { onConflict: 'user_id,product_id', ignoreDuplicates: true }
      );
      if (upsertErr) {
        if (isMissingWishlistTable(upsertErr)) {
          return { synced: false, migrationPending: true, slugs: safeLocal };
        }
        console.error('Wishlist merge upsert failed:', upsertErr.message);
        return {
          synced: false,
          migrationPending: false,
          slugs: safeLocal,
          error: 'Could not sync saved items to your account right now.',
        };
      }
    }
  }

  const { data: rows, error: readErr } = await supabase
    .from('wishlist_items')
    .select('created_at, products!inner(slug, status)')
    .eq('user_id', auth.userId)
    .order('created_at', { ascending: false })
    .limit(MAX_WISHLIST_ITEMS);

  if (readErr) {
    if (isMissingWishlistTable(readErr)) {
      return { synced: false, migrationPending: true, slugs: safeLocal };
    }
    return { synced: false, migrationPending: false, slugs: safeLocal, error: readErr.message };
  }

  const mergedSlugs = sanitizeWishlistSlugs(
    (rows ?? [])
      .map((row) => {
        const prod = Array.isArray(row.products) ? row.products[0] : row.products;
        if (!prod || prod.status !== 'published') return '';
        return String(prod.slug ?? '');
      })
      .filter(Boolean)
  );

  return { synced: true, migrationPending: false, slugs: mergedSlugs };
}

export async function setAccountWishlistItemAction(
  slug: string,
  saved: boolean
): Promise<{ synced: boolean; migrationPending: boolean; error?: string }> {
  const clean = sanitizeWishlistSlugs([slug])[0];
  if (!clean || !isSupabaseConfigured()) {
    return { synced: false, migrationPending: false };
  }
  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { synced: false, migrationPending: false };
  }

  const supabase = await createServerSupabaseClient();
  const { data: prod } = await supabase
    .from('products')
    .select('id')
    .eq('slug', clean)
    .eq('status', 'published')
    .maybeSingle();

  if (!prod) {
    return { synced: false, migrationPending: false };
  }

  const res = saved
    ? await supabase
        .from('wishlist_items')
        .upsert(
          { user_id: auth.userId, product_id: prod.id },
          { onConflict: 'user_id,product_id', ignoreDuplicates: true }
        )
    : await supabase
        .from('wishlist_items')
        .delete()
        .eq('user_id', auth.userId)
        .eq('product_id', prod.id);

  if (res.error) {
    if (isMissingWishlistTable(res.error)) {
      return { synced: false, migrationPending: true };
    }
    return { synced: false, migrationPending: false, error: res.error.message };
  }

  revalidatePath('/dashboard');
  return { synced: true, migrationPending: false };
}

export async function clearAccountWishlistAction(): Promise<{
  synced: boolean;
  migrationPending: boolean;
}> {
  if (!isSupabaseConfigured()) {
    return { synced: false, migrationPending: false };
  }
  const auth = await getServerAuthContext();
  if (!auth.userId) {
    return { synced: false, migrationPending: false };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from('wishlist_items').delete().eq('user_id', auth.userId);
  if (error) {
    return { synced: false, migrationPending: isMissingWishlistTable(error) };
  }
  revalidatePath('/dashboard');
  return { synced: true, migrationPending: false };
}
