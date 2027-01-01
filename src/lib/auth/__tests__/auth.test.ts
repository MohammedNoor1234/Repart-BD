import { describe, expect, it } from 'vitest';
import {
  hasAnyRole,
  isAdminRole,
  isProtectedRoutePath,
  isStaffRole,
  sanitizeNextPath,
} from '../redirects';
import {
  addressSchema,
  profileUpdateSchema,
  signInSchema,
  signUpSchema,
} from '@/lib/domain/auth-validation';

describe('Safe Redirect Sanitization (Open-Redirect Defense)', () => {
  it('allows valid internal relative paths', () => {
    expect(sanitizeNextPath('/dashboard')).toBe('/dashboard');
    expect(sanitizeNextPath('/parts/samsung-8gb?ref=1')).toBe('/parts/samsung-8gb?ref=1');
    expect(sanitizeNextPath('/admin')).toBe('/admin');
  });

  it('blocks external URLs, protocol-relative URLs, backslashes, and CRLF', () => {
    expect(sanitizeNextPath('https://evil.com')).toBe('/dashboard');
    expect(sanitizeNextPath('//evil.com')).toBe('/dashboard');
    expect(sanitizeNextPath('/\\evil.com')).toBe('/dashboard');
    expect(sanitizeNextPath('/ok\r\nSet-Cookie: bad')).toBe('/dashboard');
    expect(sanitizeNextPath('javascript:alert(1)')).toBe('/dashboard');
    expect(sanitizeNextPath('')).toBe('/dashboard');
    expect(sanitizeNextPath(null)).toBe('/dashboard');
  });
});

describe('Role-Based Access Control Helpers', () => {
  it('grants staff access only to technician and admin roles', () => {
    expect(isStaffRole(['customer'])).toBe(false);
    expect(isStaffRole([])).toBe(false);
    expect(isStaffRole(['technician'])).toBe(true);
    expect(isStaffRole(['customer', 'admin'])).toBe(true);
  });

  it('grants admin access strictly to admin role', () => {
    expect(isAdminRole(['customer'])).toBe(false);
    expect(isAdminRole(['technician'])).toBe(false);
    expect(isAdminRole(['admin'])).toBe(true);
    expect(hasAnyRole(['technician'], ['admin'])).toBe(false);
  });
});

describe('Protected Route Matcher', () => {
  it('protects dashboard, admin, checkout, and orders while keeping public browsing open', () => {
    expect(isProtectedRoutePath('/dashboard')).toBe(true);
    expect(isProtectedRoutePath('/dashboard/orders')).toBe(true);
    expect(isProtectedRoutePath('/profile')).toBe(true);
    expect(isProtectedRoutePath('/profile/security')).toBe(true);
    expect(isProtectedRoutePath('/admin')).toBe(true);
    expect(isProtectedRoutePath('/admin/products')).toBe(true);
    expect(isProtectedRoutePath('/checkout')).toBe(true);
    expect(isProtectedRoutePath('/orders')).toBe(true);
    expect(isProtectedRoutePath('/orders/11111111-1111-4111-8111-111111111111')).toBe(true);

    expect(isProtectedRoutePath('/')).toBe(false);
    expect(isProtectedRoutePath('/parts')).toBe(false);
    expect(isProtectedRoutePath('/parts/samsung-8gb-ddr4')).toBe(false);
    expect(isProtectedRoutePath('/cart')).toBe(false);
    expect(isProtectedRoutePath('/faq')).toBe(false);
    expect(isProtectedRoutePath('/auth/login')).toBe(false);
  });
});

describe('Auth, Profile & Address Validation Schemas', () => {
  it('validates sign-in and rejects empty password', () => {
    expect(signInSchema.safeParse({ email: 'user@example.com', password: 'secret' }).success).toBe(
      true
    );
    expect(signInSchema.safeParse({ email: 'not-an-email', password: '' }).success).toBe(false);
  });

  it('validates sign-up password length, match, and optional BD mobile format', () => {
    expect(
      signUpSchema.safeParse({
        fullName: 'Tariq Hasan',
        email: 'tariq@example.com',
        phone: '01712345678',
        password: 'strongpassword',
        confirmPassword: 'strongpassword',
      }).success
    ).toBe(true);

    expect(
      signUpSchema.safeParse({
        fullName: 'Tariq Hasan',
        email: 'tariq@example.com',
        phone: '01712345678',
        password: 'short',
        confirmPassword: 'short',
      }).success
    ).toBe(false);

    expect(
      signUpSchema.safeParse({
        fullName: 'Tariq Hasan',
        email: 'tariq@example.com',
        phone: '12345',
        password: 'strongpassword',
        confirmPassword: 'mismatchpassword',
      }).success
    ).toBe(false);
  });

  it('validates profile updates and Bangladeshi addresses', () => {
    expect(
      profileUpdateSchema.safeParse({
        fullName: 'Amina Rahman',
        phone: '01812345678',
        preferredLocale: 'en',
      }).success
    ).toBe(true);

    expect(
      addressSchema.safeParse({
        label: 'Home',
        recipientName: 'Amina Rahman',
        phone: '01812345678',
        division: 'Dhaka',
        district: 'Dhaka',
        area: 'Mirpur-10',
        streetAddress: 'House 14, Road 6, Block A',
        postalCode: '1216',
        isDefault: true,
      }).success
    ).toBe(true);

    expect(
      addressSchema.safeParse({
        label: 'H',
        recipientName: 'A',
        phone: '999',
        division: 'Invalid',
        district: 'D',
        area: 'A',
        streetAddress: '123',
      }).success
    ).toBe(false);
  });
});
