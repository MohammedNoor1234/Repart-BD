import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import {
  ADMIN_AUTH_COOKIE_NAME,
  AUTH_COOKIE_MAX_AGE_SECONDS,
  AUTH_REALM_HEADER,
  getAdminCookieOptions,
  isAdminRealmPath,
  isSupabaseConfigured,
} from '@/lib/supabase/config';
import { isProtectedRoutePath } from '@/lib/auth/redirects';

/**
 * Refreshes realm-isolated Supabase Auth session cookies on incoming requests and gates
 * private routes.
 *
 * Security & dual-session guarantees:
 * - Unconditionally overwrites `x-repart-auth-realm` from pathname (clients cannot spoof it).
 * - `/admin*` and `/api/admin*` use strictly `sb-repart-admin-auth`.
 * - Storefront & customer routes use strictly the default `sb-<ref>-auth-token` cookie.
 * - Both sessions can stay independently logged in inside the same browser.
 * - Synchronizes the refreshed `cookie` header onto forwarded `requestHeaders` so Server
 *   Components never receive a stale pre-rotation refresh token on page reload.
 */
export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isAdminPath = isAdminRealmPath(pathname);
  const realm = isAdminPath ? 'admin' : 'customer';
  const loginPathname = isAdminPath ? '/admin/login' : '/auth/login';
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  const isHttps = forwardedProto ? forwardedProto === 'https' : request.nextUrl.protocol === 'https:';

  // Always overwrite any client-provided header with the server-determined realm.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(AUTH_REALM_HEADER, realm);

  let response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  if (!isSupabaseConfigured()) {
    if (isProtectedRoutePath(pathname)) {
      const loginUrl = new URL(loginPathname, request.url);
      loginUrl.searchParams.set('next', `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  const allCookies = request.cookies.getAll();
  const hasRealmCookie = isAdminPath
    ? allCookies.some(
        (c) =>
          c.name === ADMIN_AUTH_COOKIE_NAME || c.name.startsWith(`${ADMIN_AUTH_COOKIE_NAME}.`)
      )
    : allCookies.some(
        (c) =>
          c.name.startsWith('sb-') &&
          c.name !== ADMIN_AUTH_COOKIE_NAME &&
          !c.name.startsWith(`${ADMIN_AUTH_COOKIE_NAME}.`)
      );

  const isProtected = isProtectedRoutePath(pathname);
  if (!hasRealmCookie && !isProtected) {
    return response;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  const supabase = createServerClient(url, key, {
    cookieOptions: isAdminPath
      ? getAdminCookieOptions(isHttps)
      : {
          path: '/',
          sameSite: 'lax' as const,
          httpOnly: false,
          maxAge: AUTH_COOKIE_MAX_AGE_SECONDS,
          secure: isHttps,
        },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        // Rebuild forwarded Cookie header so Server Components receive the rotated token,
        // never the pre-rotation refresh token copied at the top of middleware.
        requestHeaders.set(
          'cookie',
          request.cookies
            .getAll()
            .filter((c) => c.value !== '')
            .map((c) => `${c.name}=${c.value}`)
            .join('; ')
        );
        response = NextResponse.next({
          request: {
            headers: requestHeaders,
          },
        });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, {
            ...options,
            path: options.path ?? '/',
            sameSite: options.sameSite ?? 'lax',
            secure: isHttps,
          });
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && isProtected) {
    const loginUrl = new URL(loginPathname, request.url);
    loginUrl.searchParams.set('next', `${pathname}${search}`);
    const redirectRes = NextResponse.redirect(loginUrl);
    // Preserve any cookie deletions Supabase emitted while clearing an invalid session
    for (const c of response.cookies.getAll()) {
      redirectRes.cookies.set(c);
    }
    return redirectRes;
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
