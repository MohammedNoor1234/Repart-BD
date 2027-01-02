'use client';

import { createBrowserClient } from '@supabase/ssr';
import { AUTH_COOKIE_MAX_AGE_SECONDS, getAdminCookieOptions } from './config';

function isBrowserHttps(): boolean {
  if (typeof window === 'undefined') {
    return process.env.NODE_ENV === 'production';
  }
  return window.location.protocol === 'https:';
}

export function createBrowserSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error('Supabase browser environment variables are not configured.');
  }

  return createBrowserClient(url, key, {
    cookieOptions: {
      path: '/',
      sameSite: 'lax',
      httpOnly: false,
      maxAge: AUTH_COOKIE_MAX_AGE_SECONDS,
      secure: isBrowserHttps(),
    },
  });
}

/**
 * Isolated browser client for `/admin/*` using the `sb-repart-admin-auth` cookie namespace.
 */
export function createAdminBrowserSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error('Supabase browser environment variables are not configured.');
  }

  return createBrowserClient(url, key, {
    cookieOptions: getAdminCookieOptions(isBrowserHttps()),
  });
}
