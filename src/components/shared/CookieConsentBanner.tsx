'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ShieldCheck, X } from 'lucide-react';
import { EDITORIAL_EASE } from '@/components/motion/MotionPrimitives';

const STORAGE_KEY = 'repart-cookie-consent';
export const OPEN_COOKIE_SETTINGS_EVENT = 'repart:open-cookie-settings';

type ConsentValue = 'essential' | 'all';

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const existing = window.localStorage.getItem(STORAGE_KEY);
      if (existing !== 'essential' && existing !== 'all') {
        setVisible(true);
      }
    } catch {
      // ignore restricted storage contexts
    }

    const onReopen = () => setVisible(true);
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, onReopen);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, onReopen);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVisible(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible]);

  const choose = (value: ConsentValue) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
      window.localStorage.setItem(`${STORAGE_KEY}-updated`, new Date().toISOString());
    } catch {
      // ignore
    }
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          role="dialog"
          aria-live="polite"
          aria-label="Cookie preferences"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 14 }}
          transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
          className="fixed bottom-[72px] left-3 right-3 z-[44] max-w-md rounded-2xl border border-[#E5E1D8] bg-white/96 p-4 text-[#171717] shadow-[0_18px_48px_-14px_rgba(23,23,23,0.22)] backdrop-blur-md sm:right-auto sm:bottom-6 sm:left-6 sm:p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#849B83]" aria-hidden="true" />
              <h2 className="text-[13px] font-semibold tracking-[-0.01em]">
                Privacy &amp; Cookie Choice
              </h2>
            </div>
            <button
              type="button"
              onClick={() => choose('essential')}
              aria-label="Keep essential cookies only and close"
              className="rounded-full p-1 text-[#77736F] hover:bg-[#F8F6F2] hover:text-[#171717]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <p className="mt-2 text-[12px] leading-relaxed text-[#64635E]">
            We use essential cookies strictly for sign-in security and local storage for your cart
            and theme. We do <strong>not</strong> run ad trackers or analytics pixels.{' '}
            <Link href="/cookie-policy" className="font-medium text-[#A83D42] underline underline-offset-2">
              Cookie Policy
            </Link>
            .
          </p>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => choose('essential')}
              className="rounded-full border border-[#E5E1D8] bg-[#F8F6F2] px-3.5 py-1.5 text-[11.5px] font-medium text-[#171717] transition-colors hover:border-[#171717]"
            >
              Essential Only
            </button>
            <button
              type="button"
              onClick={() => choose('all')}
              className="rounded-full bg-[#171717] px-3.5 py-1.5 text-[11.5px] font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42]"
            >
              Accept Preferences
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
