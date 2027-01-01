import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { isProtectedRoutePath } from '@/lib/auth/redirects';

/**
 * Refreshes Supabase Auth session cookies on incoming requests and gates private routes.
 * Note: Role checks for /admin are additionally enforced on the server via user_roles + RLS.
 */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const { pathname, search } = request.nextUrl;

  const isAdminPath = pathname === '/admin' || pathname.startsWith('/admin/');
  const loginPathname = isAdminPath ? '/admin/login' : '/auth/login';

  if (!isSupabaseConfigured()) {
    if (isProtectedRoutePath(pathname)) {
      const loginUrl = new URL(loginPathname, request.url);
      loginUrl.searchParams.set('next', `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  // Skip the remote auth round-trip for anonymous visitors on public routes.
  const hasAuthCookie = request.cookies.getAll().some((c) => c.name.startsWith('sb-'));
  const isProtected = isProtectedRoutePath(pathname);
  if (!hasAuthCookie && !isProtected) {
    return response;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({
          request: {
            headers: request.headers,
          },
        });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && isProtectedRoutePath(pathname)) {
    const loginUrl = new URL(loginPathname, request.url);
    loginUrl.searchParams.set('next', `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
