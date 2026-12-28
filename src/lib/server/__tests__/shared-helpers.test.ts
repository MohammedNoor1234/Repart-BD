import { describe, expect, it } from 'vitest';
import { sanitizePostgrestSearch } from '@/lib/supabase/search';
import { buildPublicStorageUrl } from '@/lib/supabase/storage';
import { fieldErrorsFromZod } from '@/lib/server/validation';

describe('sanitizePostgrestSearch', () => {
  it('replaces PostgREST filter syntax characters and collapses whitespace', () => {
    expect(sanitizePostgrestSearch('  iPhone,13(Pro)%*\\screen  ')).toBe('iPhone 13 Pro screen');
  });

  it('defaults max length to 60 characters', () => {
    const input = 'a'.repeat(90);
    expect(sanitizePostgrestSearch(input)).toHaveLength(60);
  });

  it('respects custom max length (e.g., 80 for public marketplace search)', () => {
    const input = 'b'.repeat(100);
    expect(sanitizePostgrestSearch(input, 80)).toHaveLength(80);
  });

  it('returns empty string for whitespace-only, delimiter-only, or non-positive limits', () => {
    expect(sanitizePostgrestSearch('   ')).toBe('');
    expect(sanitizePostgrestSearch(',()%*\\')).toBe('');
    expect(sanitizePostgrestSearch('lcd', 0)).toBe('');
    expect(sanitizePostgrestSearch('lcd', -5)).toBe('');
    expect(sanitizePostgrestSearch('lcd', Number.NaN)).toBe('');
  });

  it('floors fractional max lengths and trims leading/trailing spaces after replacement', () => {
    expect(sanitizePostgrestSearch('(hello world)', 5.9)).toBe('hello');
  });
});

describe('buildPublicStorageUrl', () => {
  it('constructs the public Supabase Storage URL and strips a trailing slash on baseUrl', () => {
    expect(
      buildPublicStorageUrl('product-images', 'sku-1/front.jpg', 'https://example.supabase.co/')
    ).toBe('https://example.supabase.co/storage/v1/object/public/product-images/sku-1/front.jpg');
    expect(
      buildPublicStorageUrl('product-images', 'sku-1/front.jpg', 'https://example.supabase.co')
    ).toBe('https://example.supabase.co/storage/v1/object/public/product-images/sku-1/front.jpg');
  });

  it('passes through existing http:// and https:// URLs unchanged', () => {
    expect(
      buildPublicStorageUrl(
        'product-images',
        'https://cdn.example.com/part.webp',
        'https://example.supabase.co'
      )
    ).toBe('https://cdn.example.com/part.webp');
    expect(
      buildPublicStorageUrl(
        'product-images',
        'http://cdn.example.com/part.webp',
        'https://example.supabase.co'
      )
    ).toBe('http://cdn.example.com/part.webp');
  });

  it('returns raw storagePath when baseUrl is missing or empty', () => {
    expect(buildPublicStorageUrl('product-images', 'sku-1/front.jpg', undefined)).toBe(
      'sku-1/front.jpg'
    );
    expect(buildPublicStorageUrl('product-images', 'sku-1/front.jpg', '')).toBe('sku-1/front.jpg');
  });
});

describe('fieldErrorsFromZod', () => {
  it('maps the first path segment to its first error message', () => {
    const errors = fieldErrorsFromZod([
      { path: ['email'], message: 'Invalid email' },
      { path: ['email'], message: 'Second email error ignored' },
      { path: ['items', 0, 'quantity'], message: 'Quantity must be positive' },
    ]);

    expect(errors).toEqual({
      email: 'Invalid email',
      items: 'Quantity must be positive',
    });
  });

  it('falls back to "form" when issue path is empty', () => {
    const errors = fieldErrorsFromZod([
      { path: [], message: 'Form-level error' },
      { path: [], message: 'Ignored second form error' },
    ]);

    expect(errors).toEqual({ form: 'Form-level error' });
  });

  it('handles an empty issue list and numeric root paths', () => {
    expect(fieldErrorsFromZod([])).toEqual({});
    expect(fieldErrorsFromZod([{ path: [0], message: 'Root index error' }])).toEqual({
      '0': 'Root index error',
    });
  });
});
