'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ExternalLink, MessageCircle, X } from 'lucide-react';
import { SupportAssistantClient } from '@/components/support/SupportAssistantClient';
import type { AiSupportMode } from '@/lib/ai-support/provider';

interface FloatingSupportWidgetProps {
  configuredProvider: AiSupportMode;
  userEmail?: string;
  userName?: string;
}

const PANEL_ID = 'repart-floating-support-panel';

export function shouldHideFloatingSupport(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname.startsWith('/auth/') ||
    pathname === '/support' ||
    pathname.startsWith('/support/')
  );
}

/**
 * Global bottom-right floating launcher that opens the existing
 * `SupportAssistantClient` in a compact, mobile-friendly dialog without
 * duplicating chat state, API logic, citations, or human escalation.
 * Hidden on `/admin`, `/auth/*` (login/signup), and full-page `/support`.
 */
export function FloatingSupportWidget({
  configuredProvider,
  userEmail,
  userName,
}: FloatingSupportWidgetProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  if (shouldHideFloatingSupport(pathname)) {
    return null;
  }

  return (
    <>
      {open && (
        <section
          id={PANEL_ID}
          role="dialog"
          aria-modal="false"
          aria-label="RePart BD Support Assistant"
          className="fixed right-3 bottom-20 left-3 z-[45] flex max-h-[75vh] flex-col overflow-hidden rounded-3xl border border-[#E8E3DC] bg-[#F8F6F2] shadow-2xl sm:right-6 sm:bottom-20 sm:left-auto sm:w-[400px]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#E8E3DC] bg-[#171717] px-4 py-3 text-[#F8F6F2]">
            <div>
              <p className="text-xs font-semibold">RePart BD Support</p>
              <p className="font-mono text-[10px] text-[#F8F6F2]/70">
                {configuredProvider === 'knowledge_base'
                  ? 'Verified FAQ & Policy KB'
                  : `AI Mode: ${configuredProvider}`}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <Link
                href="/support"
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-medium text-[#F8F6F2] transition-colors hover:bg-white/20"
              >
                <span>Full page</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close support chat"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-[#F8F6F2] transition-colors hover:bg-[#A83D42]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="overflow-y-auto p-3.5">
            <SupportAssistantClient
              compact
              configuredProvider={configuredProvider}
              userEmail={userEmail}
              userName={userName}
            />
          </div>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={PANEL_ID}
        aria-label={open ? 'Close support assistant' : 'Open support assistant'}
        className="fixed right-4 bottom-4 z-[45] inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#171717]/10 bg-[#171717] px-4 py-2.5 text-xs font-medium text-[#F8F6F2] shadow-lg transition-all hover:bg-[#A83D42] focus:outline-none focus:ring-2 focus:ring-[#A83D42] focus:ring-offset-2 focus:ring-offset-[#F8F6F2] sm:right-6 sm:bottom-6"
      >
        {open ? (
          <X className="h-4 w-4" aria-hidden="true" />
        ) : (
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
        )}
        <span>{open ? 'Close' : 'Support'}</span>
      </button>
    </>
  );
}
