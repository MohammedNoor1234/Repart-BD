'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Package, Search, X } from 'lucide-react';
import { formatBdt } from '@/lib/domain/pricing';
import type { LiveSearchResult } from '@/app/api/catalog/search/route';

interface LiveSearchBoxProps {
  defaultValue?: string;
  placeholder?: string;
  inputName?: string;
  className?: string;
  ariaLabel?: string;
}

function highlightMatch(text: string, query: string) {
  const q = query.trim();
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-[#A83D42]/20 px-0.5 text-inherit font-semibold">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

/**
 * Debounced live database search input with thumbnail suggestions, highlighted terms,
 * keyboard navigation (ArrowUp/ArrowDown/Enter/Escape), and honest empty state.
 */
export function LiveSearchBox({
  defaultValue = '',
  placeholder = 'Search part name, brand, model, category, or SKU...',
  inputName = 'q',
  className = '',
  ariaLabel = 'Search spare parts',
}: LiveSearchBoxProps) {
  const [query, setQuery] = useState(defaultValue);
  const [results, setResults] = useState<LiveSearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const listId = useId();

  useEffect(() => {
    setQuery(defaultValue);
  }, [defaultValue]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearched(false);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/catalog/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (res.ok) {
          const data = (await res.json()) as { results?: LiveSearchResult[] };
          setResults(data.results ?? []);
          setSearched(true);
          setActiveIdx(-1);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setResults([]);
        }
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (!open || results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === 'Enter' && activeIdx >= 0 && results[activeIdx]) {
      e.preventDefault();
      setOpen(false);
      router.push(`/parts/${results[activeIdx].slug}`);
    }
  };

  const showDropdown = open && query.trim().length >= 2;

  return (
    <div ref={rootRef} className={`relative ${open ? 'z-[75]' : 'z-10'} ${className}`}>
      <div className="relative">
        <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-[#77736F]" />
        <input
          type="search"
          role="combobox"
          name={inputName}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          aria-controls={listId}
          autoComplete="off"
          className="w-full rounded-full border border-[#E8E3DC] bg-white py-2 pr-9 pl-10 text-sm text-[#171717] placeholder:text-[#77736F]/70 focus:border-[#A83D42] focus:outline-none"
        />
        {loading ? (
          <Loader2
            className="absolute top-2.5 right-3 h-4 w-4 animate-spin text-[#77736F]"
            aria-hidden="true"
          />
        ) : query.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setResults([]);
              setSearched(false);
            }}
            aria-label="Clear search query"
            className="absolute top-2 right-2.5 rounded-full p-0.5 text-[#77736F] hover:text-[#171717]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {showDropdown && (
        <div
          id={listId}
          role="listbox"
          aria-label="Live product suggestions"
          className="repart-select-menu absolute inset-x-0 top-[calc(100%+8px)] z-[85] max-h-[380px] overflow-y-auto rounded-2xl border border-[#E5E1D8] bg-white p-1.5 shadow-[0_24px_60px_-14px_rgba(23,23,23,0.28)]"
        >
          {loading && results.length === 0 ? (
            <div className="px-4 py-5 text-center text-xs text-[#77736F]">Searching catalog...</div>
          ) : results.length === 0 && searched ? (
            <div className="px-4 py-6 text-center text-xs text-[#77736F]">
              No results found for <strong className="text-[#171717]">&ldquo;{query}&rdquo;</strong>.
              Try a brand, category, or SKU.
            </div>
          ) : (
            <>
              {results.map((item, idx) => (
                <Link
                  key={item.id}
                  href={`/parts/${item.slug}`}
                  role="option"
                  aria-selected={idx === activeIdx}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => setOpen(false)}
                  data-highlighted={idx === activeIdx ? 'true' : undefined}
                  className={`repart-select-option flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors ${
                    idx === activeIdx ? 'bg-[#EFECE6]' : 'hover:bg-[#F8F6F2]'
                  }`}
                >
                  <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E8E3DC] bg-[#F8F6F2]">
                    {item.primaryImageUrl ? (
                      <Image
                        src={item.primaryImageUrl}
                        alt={item.name}
                        fill
                        sizes="44px"
                        className="object-cover"
                      />
                    ) : (
                      <Package className="h-4 w-4 text-[#77736F]" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#171717]">
                      {highlightMatch(item.name, query)}
                    </p>
                    <p className="truncate text-[10.5px] text-[#77736F]">
                      {[item.brandName, item.categoryName, item.sku].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="block font-mono text-xs font-semibold text-[#171717]">
                      {formatBdt(item.priceBdt)}
                    </span>
                    <span className="block font-mono text-[9.5px] text-[#77736F]">
                      Grade {item.conditionGrade} · {item.stockQty > 0 ? 'In stock' : 'Out'}
                    </span>
                  </div>
                </Link>
              ))}
              <Link
                href={`/parts?q=${encodeURIComponent(query.trim())}`}
                onClick={() => setOpen(false)}
                className="mt-1 block rounded-xl border-t border-[#E8E3DC] px-3 py-2 text-center text-[11px] font-medium text-[#A83D42] hover:bg-[#F8F6F2]"
              >
                View all matching results for &ldquo;{query.trim()}&rdquo; →
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}
