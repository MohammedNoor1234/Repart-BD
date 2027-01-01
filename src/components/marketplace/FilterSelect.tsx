'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import { CONCEPT_EASE } from '@/components/concept/motion/ConceptMotion';

export interface FilterSelectOption {
  value: string;
  label: string;
  description?: string;
  dotClass?: string;
}

interface FilterSelectProps {
  id?: string;
  name: string;
  ariaLabel: string;
  defaultValue?: string;
  value?: string;
  options: FilterSelectOption[];
  placeholder?: string;
  compact?: boolean;
  variant?: 'pill' | 'field';
  onChangeValue?: (value: string) => void;
}

/**
 * Custom Linear/Apple-inspired editorial dropdown replacing native OS <select> boxes.
 * Emits a hidden <input name={name} value={selected} /> so shareable GET & Server Action forms work natively.
 */
export function FilterSelect({
  id,
  name,
  ariaLabel,
  defaultValue = '',
  value,
  options,
  placeholder = 'Select',
  compact = false,
  variant = 'pill',
  onChangeValue,
}: FilterSelectProps) {
  const [open, setOpen] = useState(false);
  const [internalSelected, setInternalSelected] = useState(defaultValue);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const isControlled = value !== undefined;
  const selected = isControlled ? value : internalSelected;

  useEffect(() => {
    if (!isControlled) {
      setInternalSelected(defaultValue);
    }
  }, [defaultValue, isControlled]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const selectedOption = options.find((o) => o.value === selected) ?? options[0];

  const selectOption = (nextVal: string) => {
    if (!isControlled) {
      setInternalSelected(nextVal);
    }
    setOpen(false);
    onChangeValue?.(nextVal);
    buttonRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        const currentIdx = Math.max(0, options.findIndex((o) => o.value === selected));
        setHighlightedIdx(currentIdx);
        setOpen(true);
      } else {
        setHighlightedIdx((prev) => (prev + 1) % options.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        const currentIdx = Math.max(0, options.findIndex((o) => o.value === selected));
        setHighlightedIdx(currentIdx);
        setOpen(true);
      } else {
        setHighlightedIdx((prev) => (prev - 1 + options.length) % options.length);
      }
    } else if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault();
      if (highlightedIdx >= 0 && options[highlightedIdx]) {
        selectOption(options[highlightedIdx].value);
      }
    } else if (e.key === 'Home' && open) {
      e.preventDefault();
      setHighlightedIdx(0);
    } else if (e.key === 'End' && open) {
      e.preventDefault();
      setHighlightedIdx(options.length - 1);
    }
  };

  return (
    <div ref={rootRef} className={`relative ${open ? 'z-[80]' : 'z-10'}`}>
      <input type="hidden" name={name} value={selected} />
      <button
        id={id}
        ref={buttonRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) {
            setHighlightedIdx(Math.max(0, options.findIndex((o) => o.value === selected)));
          }
        }}
        onKeyDown={handleKeyDown}
        className={`repart-select-trigger flex w-full items-center justify-between gap-2 border bg-white text-left text-xs font-medium text-[#171717] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A83D42]/45 ${
          variant === 'field' ? 'rounded-xl py-2.5' : 'rounded-full'
        } ${
          variant === 'field' ? 'px-3.5' : compact ? 'px-3.5 py-1.5' : 'px-3.5 py-2'
        } ${
          open
            ? 'border-[#171717] shadow-[0_6px_18px_-8px_rgba(23,23,23,0.18)]'
            : 'border-[#E8E3DC] hover:border-[#171717]/40'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {selectedOption?.dotClass && (
            <span className={`h-2 w-2 shrink-0 rounded-full ${selectedOption.dotClass}`} aria-hidden="true" />
          )}
          <span className="truncate">{selectedOption?.label ?? placeholder}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#77736F] transition-transform duration-180 ${
            open ? 'rotate-180 text-[#171717]' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: CONCEPT_EASE }}
            className="repart-select-menu absolute left-0 top-[calc(100%+6px)] z-[80] max-h-[280px] min-w-[215px] max-w-[min(320px,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-[#E5E1D8] bg-[#FAF8F5] p-1.5 shadow-[0_24px_56px_-14px_rgba(23,23,23,0.28)]"
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === selected;
              const isHighlighted = idx === highlightedIdx;

              return (
                <li
                  key={opt.value || '__all'}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIdx(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectOption(opt.value);
                  }}
                  className={`repart-select-option flex cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-xs transition-colors duration-100 ${
                    isSelected
                      ? 'bg-[#171717] text-[#F8F6F2] data-[selected=true]'
                      : isHighlighted
                        ? 'bg-[#EFECE6] text-[#171717]'
                        : 'text-[#242323] hover:bg-[#EFECE6]'
                  }`}
                  data-selected={isSelected ? 'true' : undefined}
                  data-highlighted={isHighlighted ? 'true' : undefined}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {opt.dotClass && (
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${opt.dotClass}`}
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <span className="block truncate font-medium">{opt.label}</span>
                      {opt.description && (
                        <span
                          className={`mt-0.5 block truncate text-[10.5px] ${
                            isSelected ? 'text-[#F8F6F2]/70' : 'text-[#77736F]'
                          }`}
                        >
                          {opt.description}
                        </span>
                      )}
                    </div>
                  </div>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#A5B49D]" aria-hidden="true" />}
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
