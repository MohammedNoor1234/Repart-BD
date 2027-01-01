'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Keeps isolated surfaces (/platform, legacy /concept, and the standalone /admin portal + /admin/login)
 * completely free of customer storefront chrome (header, banner, footer, drawers, support widget).
 */
export function ConceptChromeGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (
    pathname === '/platform' ||
    pathname?.startsWith('/platform/') ||
    pathname === '/concept' ||
    pathname?.startsWith('/concept/') ||
    pathname === '/admin' ||
    pathname?.startsWith('/admin/')
  ) {
    return null;
  }
  return <>{children}</>;
}
