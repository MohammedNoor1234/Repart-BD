import { Check, X } from 'lucide-react';
import type { ProgressStep } from '@/lib/domain/customer-guidance';

interface StatusProgressBarProps {
  steps: ProgressStep[];
  label: string;
}

export function StatusProgressBar({ steps, label }: StatusProgressBarProps) {
  return (
    <nav aria-label={label} className="w-full overflow-x-auto pb-1">
      <ol
        className="grid min-w-[460px] gap-2"
        style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
      >
        {steps.map((step, idx) => {
          const isDone = step.state === 'done';
          const isCurrent = step.state === 'current';
          const isStopped = step.state === 'stopped';

          return (
            <li
              key={step.key}
              aria-current={isCurrent ? 'step' : undefined}
              className="relative flex flex-col items-center text-center"
            >
              {/* Connector bar behind dot */}
              {idx > 0 && (
                <span
                  aria-hidden="true"
                  className={`absolute top-3.5 right-1/2 -left-1/2 h-[2px] -translate-y-1/2 ${
                    isDone || isCurrent || isStopped ? 'bg-[#849B83]' : 'bg-[#E8E3DC]'
                  }`}
                />
              )}

              <span
                className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border font-mono text-[10.5px] font-semibold transition-colors ${
                  isDone
                    ? 'border-[#2F4430] bg-[#2F4430] text-white'
                    : isCurrent
                      ? 'border-[#A83D42] bg-[#A83D42] text-white ring-4 ring-[#A83D42]/12'
                      : isStopped
                        ? 'border-[#A83D42] bg-[#A83D42]/12 text-[#A83D42]'
                        : 'border-[#E8E3DC] bg-white text-[#77736F]'
                }`}
              >
                {isDone ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : isStopped ? (
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  idx + 1
                )}
              </span>

              <span
                className={`mt-2 text-[10.5px] leading-tight ${
                  isCurrent || isStopped
                    ? 'font-semibold text-[#171717]'
                    : isDone
                      ? 'font-medium text-[#2F4430]'
                      : 'text-[#77736F]'
                }`}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
