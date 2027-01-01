'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ArrowUpRight, Clock, Globe, Mail, X } from 'lucide-react';
import { useConceptReducedMotion } from '@/components/concept/motion/ConceptMotion';
import {
  BEHIND_REPART_COPY,
  REPART_CREATORS,
  type CreatorLinkKind,
} from '@/lib/credits/creators';

const EDGE_ZONE_PX = 28;
const SNAP_OPEN_RATIO = 0.28;
const SNAP_CLOSE_RATIO = 0.72;
const CLOSE_UNMOUNT_MS = 320;

function computePanelWidth(): number {
  if (typeof window === 'undefined') return 500;
  const vw = window.innerWidth;
  if (vw >= 1024) return Math.min(600, Math.max(430, Math.round(vw * 0.4)));
  if (vw >= 640) return Math.round(vw * 0.7);
  return Math.round(vw * 0.92);
}

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/**
 * Simple Icons monochrome paths (zero runtime icon-pack dependency).
 * Original brand colors reveal subtly on hover via CSS classes.
 */
function BrandIcon({ kind }: { kind: CreatorLinkKind }) {
  switch (kind) {
    case 'github':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current" aria-hidden="true">
          <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
        </svg>
      );
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current" aria-hidden="true">
          <path d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current" aria-hidden="true">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      );
    case 'portfolio':
      return <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'email':
      return <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
}

function linkHoverClasses(kind: CreatorLinkKind): string {
  switch (kind) {
    case 'github':
      return 'hover:border-white/30 hover:bg-white/[0.08] hover:text-white';
    case 'facebook':
      return 'hover:border-[#1877F2]/55 hover:bg-[#1877F2]/14 hover:text-[#66A6FF]';
    case 'youtube':
      return 'hover:border-[#FF0000]/55 hover:bg-[#FF0000]/14 hover:text-[#FF6B6B]';
    case 'portfolio':
      return 'hover:border-[#A5B49D]/55 hover:bg-[#A5B49D]/14 hover:text-[#D5E1CE]';
    case 'email':
      return 'hover:border-[#C65B60]/55 hover:bg-[#A83D42]/18 hover:text-[#F09A9E]';
  }
}

/**
 * Hidden studio credits slide-out panel discovered by dragging left-to-right from the
 * left viewport edge. No floating pill tab is shown; backdrop blur and dimming scale
 * continuously with every pixel of slide progress.
 */
export function BehindRepartPanel() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const reduced = useConceptReducedMotion();

  const closeRef = useRef<HTMLButtonElement>(null);
  const srTriggerRef = useRef<HTMLButtonElement>(null);
  const unmountTimerRef = useRef<number | null>(null);
  const openRef = useRef(open);
  openRef.current = open;

  const edgeDragRef = useRef<{
    startX: number;
    startY: number;
    panelWidth: number;
    locked: boolean;
    aborted: boolean;
    latestProgress: number;
  } | null>(null);

  const panelDragRef = useRef<{
    startX: number;
    startY: number;
    panelWidth: number;
    locked: boolean;
    aborted: boolean;
    latestProgress: number;
  } | null>(null);

  const clearUnmountTimer = () => {
    if (unmountTimerRef.current !== null) {
      window.clearTimeout(unmountTimerRef.current);
      unmountTimerRef.current = null;
    }
  };

  const snapOpen = useCallback(() => {
    clearUnmountTimer();
    setMounted(true);
    setOpen(true);
    setIsDragging(false);
    setProgress(1);
  }, []);

  const snapClosed = useCallback((restoreFocus = false) => {
    setOpen(false);
    setIsDragging(false);
    setProgress(0);
    clearUnmountTimer();
    if (reduced) {
      setMounted(false);
    } else {
      unmountTimerRef.current = window.setTimeout(() => {
        setMounted(false);
      }, CLOSE_UNMOUNT_MS);
    }
    if (restoreFocus) {
      window.setTimeout(() => srTriggerRef.current?.focus(), 80);
    }
  }, [reduced]);

  useEffect(() => () => clearUnmountTimer(), []);

  // Left-edge drag-to-open with live progressive blur tracking
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (openRef.current) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (e.clientX > EDGE_ZONE_PX) return;

      edgeDragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        panelWidth: computePanelWidth(),
        locked: false,
        aborted: false,
        latestProgress: 0,
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      const g = edgeDragRef.current;
      if (!g || g.aborted) return;

      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;

      if (!g.locked) {
        if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) {
          g.aborted = true;
          return;
        }
        if (dx > 8 && dx > Math.abs(dy) * 1.25) {
          g.locked = true;
          clearUnmountTimer();
          setMounted(true);
          setIsDragging(true);
        } else {
          return;
        }
      }

      const next = clamp01(dx / g.panelWidth);
      g.latestProgress = next;
      setProgress(next);
    };

    const onPointerEnd = () => {
      const g = edgeDragRef.current;
      edgeDragRef.current = null;
      if (!g || !g.locked) return;

      if (g.latestProgress >= SNAP_OPEN_RATIO) {
        snapOpen();
      } else {
        snapClosed(false);
      }
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerEnd, { passive: true });
    window.addEventListener('pointercancel', onPointerEnd, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
    };
  }, [snapOpen, snapClosed]);

  // Body scroll lock, Escape close, and initial focus when opened
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 70);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') snapClosed(true);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, snapClosed]);

  const handlePanelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('a, button, input, textarea, select')) return;

    panelDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      panelWidth: computePanelWidth(),
      locked: false,
      aborted: false,
      latestProgress: 1,
    };
  };

  const handlePanelPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = panelDragRef.current;
    if (!g || g.aborted) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    if (!g.locked) {
      if (Math.abs(dy) > 20 && Math.abs(dy) > Math.abs(dx)) {
        g.aborted = true;
        return;
      }
      if (dx < -8 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        g.locked = true;
        setIsDragging(true);
      } else {
        return;
      }
    }

    const next = clamp01(1 + dx / g.panelWidth);
    g.latestProgress = next;
    setProgress(next);
  };

  const handlePanelPointerEnd = () => {
    const g = panelDragRef.current;
    panelDragRef.current = null;
    if (!g || !g.locked) return;

    if (g.latestProgress <= SNAP_CLOSE_RATIO) {
      snapClosed(false);
    } else {
      snapOpen();
    }
  };

  const blurPx = (progress * 16).toFixed(1);
  const dimAlpha = (progress * 0.72).toFixed(3);
  const transitionStyle =
    isDragging || reduced ? 'none' : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)';
  const backdropTransitionStyle =
    isDragging || reduced
      ? 'none'
      : 'background-color 280ms cubic-bezier(0.22, 1, 0.36, 1), backdrop-filter 280ms cubic-bezier(0.22, 1, 0.36, 1)';

  return (
    <>
      {/* Zero visible floating handle; keyboard-only accessible entry point + thin invisible drag rail */}
      <button
        ref={srTriggerRef}
        type="button"
        onClick={snapOpen}
        aria-expanded={open}
        aria-controls="behind-repart-panel"
        className="sr-only focus:not-sr-only focus:fixed focus:top-20 focus:left-4 focus:z-[75] focus:rounded-full focus:border focus:border-white/20 focus:bg-[#171717] focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-[#F6F4EF] focus:shadow-lg"
      >
        Open Behind RePart creator credits
      </button>
      <div
        aria-hidden="true"
        data-testid="behind-repart-left-edge"
        className={`fixed top-0 bottom-0 left-0 z-[35] w-4 touch-pan-y cursor-ew-resize ${
          mounted ? 'pointer-events-none' : ''
        }`}
      />

      {mounted && (
        <div
          id="behind-repart-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="behind-repart-heading"
          className="fixed inset-0 z-[70] flex justify-start"
        >
          {/* Progressive blurred backdrop scaling directly with slide position */}
          <div
            data-testid="behind-repart-backdrop"
            onClick={() => snapClosed(true)}
            aria-hidden="true"
            className="fixed inset-0"
            style={{
              backgroundColor: `rgba(0, 0, 0, ${dimAlpha})`,
              backdropFilter: `blur(${blurPx}px)`,
              WebkitBackdropFilter: `blur(${blurPx}px)`,
              transition: backdropTransitionStyle,
            }}
          />

          {/* Left-edge studio credits panel (~40% desktop, ~92% mobile) */}
          <div
            data-testid="behind-repart-drawer"
            onPointerDown={handlePanelPointerDown}
            onPointerMove={handlePanelPointerMove}
            onPointerUp={handlePanelPointerEnd}
            onPointerCancel={handlePanelPointerEnd}
            style={{
              transform: `translateX(${((progress - 1) * 100).toFixed(2)}%)`,
              transition: transitionStyle,
            }}
            className="relative z-10 flex h-dvh w-[92vw] flex-col overflow-y-auto border-r border-white/[0.1] bg-[#131312] text-[#F6F4EF] shadow-[28px_0_80px_-20px_rgba(0,0,0,0.75)] select-none sm:w-[70vw] lg:w-[40vw] lg:min-w-[430px] lg:max-w-[600px]"
          >
            {/* Restrained ambient muted-red ember gradient at bottom edge */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[260px]"
              style={{
                background:
                  'radial-gradient(ellipse 75% 70% at 50% 100%, rgba(168, 61, 66, 0.16), transparent 72%)',
              }}
            />

            {/* Header */}
            <div className="relative flex items-center justify-between border-b border-white/[0.08] px-7 py-5 sm:px-10">
              <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#C65B60]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#A83D42]" aria-hidden="true" />
                <span>{BEHIND_REPART_COPY.eyebrow}</span>
              </span>
              <button
                ref={closeRef}
                type="button"
                onClick={() => snapClosed(true)}
                aria-label="Close Behind RePart panel"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.04] text-[#F6F4EF]/80 transition-colors hover:border-[#A83D42] hover:bg-[#A83D42] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C65B60]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Editorial content */}
            <div className="relative flex-1 px-7 py-9 sm:px-10 sm:py-11">
              <div>
                <h2
                  id="behind-repart-heading"
                  className="font-serif text-[clamp(40px,4.5vw,58px)] font-normal leading-[1.02] tracking-[-0.025em] text-[#F6F4EF]"
                >
                  {BEHIND_REPART_COPY.heading}
                  <span className="text-[#C65B60]">.</span>
                </h2>
                <p className="mt-3 text-[15px] font-medium tracking-[-0.01em] text-[#F6F4EF]/84">
                  {BEHIND_REPART_COPY.subheading}
                </p>
              </div>

              <div className="mt-6 space-y-3.5 text-[13.5px] leading-[1.72] text-[#F6F4EF]/62">
                {BEHIND_REPART_COPY.paragraphs.map((text) => (
                  <p key={text}>{text}</p>
                ))}
              </div>

              <div className="my-9 h-px w-full bg-white/[0.08]" aria-hidden="true" />

              {/* Creator Profiles with real portraits */}
              <div className="space-y-8">
                {REPART_CREATORS.map((creator) => (
                  <article
                    key={creator.id}
                    className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-6"
                  >
                    <div className="flex items-center gap-4">
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border border-white/[0.16] bg-[#1E1E1C] ring-2 ring-white/[0.05]">
                        <Image
                          src={creator.avatarSrc}
                          alt={creator.avatarAlt}
                          fill
                          sizes="56px"
                          className="object-cover object-top"
                        />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-[17px] font-semibold tracking-[-0.015em] text-[#F6F4EF]">
                          {creator.name}
                        </h3>
                        <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#F6F4EF]/52">
                          {creator.role}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-2">
                      {creator.links.map((link) => (
                        <a
                          key={link.href}
                          href={link.href}
                          {...(link.external
                            ? { target: '_blank', rel: 'noopener noreferrer' }
                            : {})}
                          className={`group inline-flex items-center gap-2 rounded-full border border-white/[0.11] bg-white/[0.03] px-3.5 py-2 text-[12px] font-medium text-[#F6F4EF]/78 transition-all duration-200 hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C65B60] ${linkHoverClasses(
                            link.kind
                          )}`}
                        >
                          <BrandIcon kind={link.kind} />
                          <span>{link.label}</span>
                          {link.external && (
                            <ArrowUpRight
                              className="h-3 w-3 opacity-50 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                              aria-hidden="true"
                            />
                          )}
                        </a>
                      ))}

                      {creator.portfolioComingSoon && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-white/[0.14] px-3.5 py-2 text-[11.5px] text-[#F6F4EF]/48">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Portfolio · Coming soon</span>
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>

            {/* Footer hint */}
            <div className="relative flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-7 py-4 font-mono text-[10px] uppercase tracking-[0.1em] text-[#F6F4EF]/42 sm:px-10">
              <span>RePart BD · Hardware Lab</span>
              <span>Drag left or press Esc to close</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
