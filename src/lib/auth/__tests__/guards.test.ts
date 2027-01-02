// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  configured: false,
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  getUser: vi.fn(),
}));

vi.mock('@/lib/supabase/config', () => ({
  ADMIN_AUTH_COOKIE_NAME: 'sb-repart-admin-auth',
  AUTH_REALM_HEADER: 'x-repart-auth-realm',
  AUTH_COOKIE_MAX_AGE_SECONDS: 400 * 24 * 60 * 60,
  getAdminCookieOptions: (secure: boolean) => ({
    name: 'sb-repart-admin-auth',
    path: '/',
    sameSite: 'lax',
    httpOnly: false,
    maxAge: 400 * 24 * 60 * 60,
    secure,
  }),
  isAdminRealmPath: (pathname: string) =>
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/api/admin' ||
    pathname.startsWith('/api/admin/'),
  isSupabaseConfigured: () => mocks.configured,
}));

vi.mock('next/headers', () => ({
  headers: async () => new Headers(),
}));

vi.mock('next/navigation', () => ({
  redirect: mocks.redirect,
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => ({
    auth: { getUser: mocks.getUser },
  }),
}));

import { middleware } from '@/middleware';
import {
  requireAdminUser,
  requireAuthenticatedUser,
  requireStaffUser,
} from '../session';

describe('Fail-closed auth guards when Supabase is unconfigured (CI parity)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.configured = false;
  });

  it('redirects protected customer routes to /auth/login and admin routes to /admin/login when Supabase env is missing', async () => {
    const dashReq = new NextRequest('http://127.0.0.1:3000/dashboard');
    const dashRes = await middleware(dashReq);
    expect(dashRes.status).toBe(307);
    const dashTarget = new URL(dashRes.headers.get('location')!);
    expect(dashTarget.pathname).toBe('/auth/login');
    expect(dashTarget.searchParams.get('next')).toBe('/dashboard');

    const checkoutReq = new NextRequest('http://127.0.0.1:3000/checkout');
    const checkoutRes = await middleware(checkoutReq);
    expect(checkoutRes.status).toBe(307);
    expect(new URL(checkoutRes.headers.get('location')!).pathname).toBe('/auth/login');

    for (const path of ['/admin', '/admin/dashboard', '/admin/cms', '/admin/inspections']) {
      const req = new NextRequest(`http://127.0.0.1:3000${path}`);
      const res = await middleware(req);
      expect(res.status).toBe(307);
      const location = res.headers.get('location');
      expect(location).not.toBeNull();
      const target = new URL(location!);
      expect(target.pathname).toBe('/admin/login');
      expect(target.searchParams.get('next')).toBe(path);
    }
  });

  it('allows public routes and /admin/login through middleware when Supabase env is missing', async () => {
    for (const path of ['/', '/parts', '/contact', '/support', '/auth/login', '/admin/login', '/api/health']) {
      const req = new NextRequest(`http://127.0.0.1:3000${path}`);
      const res = await middleware(req);
      expect(res.status).toBe(200);
      expect(res.headers.get('location')).toBeNull();
    }
  });

  it('fails closed in requireAuthenticatedUser, requireStaffUser, and requireAdminUser when unconfigured', async () => {
    await expect(requireAuthenticatedUser('/dashboard')).rejects.toThrow(
      'NEXT_REDIRECT:/auth/login?next=%2Fdashboard'
    );
    await expect(requireStaffUser('/admin/dashboard')).rejects.toThrow(
      'NEXT_REDIRECT:/admin/login?next=%2Fadmin%2Fdashboard'
    );
    await expect(requireAdminUser('/admin/cms')).rejects.toThrow(
      'NEXT_REDIRECT:/admin/login?next=%2Fadmin%2Fcms'
    );
  });

  it('stamps authoritative auth realm header and overwrites client-spoofed realm headers', async () => {
    const spoofedCustomerReq = new NextRequest('http://127.0.0.1:3000/parts', {
      headers: { 'x-repart-auth-realm': 'admin' },
    });
    const customerRes = await middleware(spoofedCustomerReq);
    expect(customerRes.headers.get('x-middleware-request-x-repart-auth-realm')).toBe('customer');

    const adminLoginReq = new NextRequest('http://127.0.0.1:3000/admin/login', {
      headers: { 'x-repart-auth-realm': 'customer' },
    });
    const adminRes = await middleware(adminLoginReq);
    expect(adminRes.headers.get('x-middleware-request-x-repart-auth-realm')).toBe('admin');
  });
});
