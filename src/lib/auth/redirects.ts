import type { AppRole } from '@/types/domain';

/**
 * Prevents open-redirect vulnerabilities by accepting only single-slash relative app paths.
 */
export function sanitizeNextPath(raw: string | null | undefined, fallback = '/dashboard'): string {
  if (!raw || typeof raw !== 'string') {
    return fallback;
  }
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return fallback;
  if (/[\r\n\t]/.test(trimmed)) return fallback;
  if (trimmed.includes('://')) return fallback;
  return trimmed;
}

export function hasAnyRole(userRoles: readonly AppRole[], allowed: readonly AppRole[]): boolean {
  return userRoles.some((r) => allowed.includes(r));
}

export function isStaffRole(userRoles: readonly AppRole[]): boolean {
  return hasAnyRole(userRoles, ['admin', 'technician']);
}

export function isAdminRole(userRoles: readonly AppRole[]): boolean {
  return hasAnyRole(userRoles, ['admin']);
}

/**
 * Determines whether a pathname requires an authenticated session in middleware.
 */
export function isProtectedRoutePath(pathname: string): boolean {
  if (pathname === '/admin/login') {
    return false;
  }
  return (
    pathname === '/dashboard' ||
    pathname.startsWith('/dashboard/') ||
    pathname === '/profile' ||
    pathname.startsWith('/profile/') ||
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/checkout' ||
    pathname.startsWith('/checkout/') ||
    pathname === '/orders' ||
    pathname.startsWith('/orders/') ||
    pathname.startsWith('/repairs/') ||
    pathname === '/seller'
  );
}
