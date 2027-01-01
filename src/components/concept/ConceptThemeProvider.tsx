'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';

export type ConceptTheme = 'dark' | 'light';

interface ConceptThemeContextValue {
  theme: ConceptTheme;
  toggleTheme: () => void;
  setTheme: (theme: ConceptTheme) => void;
}

const ConceptThemeContext = createContext<ConceptThemeContextValue>({
  theme: 'dark',
  toggleTheme: () => {},
  setTheme: () => {},
});

const STORAGE_KEY = 'repart-theme';

function isIsolatedThemePath(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/platform' ||
    pathname.startsWith('/platform/') ||
    pathname === '/concept' ||
    pathname.startsWith('/concept/')
  );
}

/**
 * Site-wide theme state context applied via `html[data-site-theme]` across all public
 * and customer routes while keeping isolated surfaces (/admin, /platform) untouched.
 */
export function SiteThemeStateProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ConceptTheme>('dark');
  const [hydrated, setHydrated] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        setThemeState(saved);
      }
    } catch {
      // Ignore storage errors in restricted contexts.
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isIsolatedThemePath(pathname)) {
      delete document.documentElement.dataset.siteTheme;
      return;
    }
    document.documentElement.dataset.siteTheme = hydrated ? theme : 'dark';
  }, [theme, hydrated, pathname]);

  const setTheme = (next: ConceptTheme) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors.
    }
  };

  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark');

  return (
    <ConceptThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ConceptThemeContext.Provider>
  );
}

/**
 * Visual wrapper used by /concept (and safe standalone).
 */
export function ConceptThemeProvider({ children }: { children: ReactNode }) {
  return (
    <SiteThemeStateProvider>
      <ConceptThemeSurface>{children}</ConceptThemeSurface>
    </SiteThemeStateProvider>
  );
}

export function ConceptThemeSurface({ children }: { children: ReactNode }) {
  const { theme } = useConceptTheme();
  return (
    <div data-concept-theme={theme} className="concept-root relative min-h-screen">
      {children}
    </div>
  );
}

export function useConceptTheme(): ConceptThemeContextValue {
  return useContext(ConceptThemeContext);
}
