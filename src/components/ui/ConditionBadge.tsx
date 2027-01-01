import { CONDITION_GRADES, TEST_STATUS_LABELS } from '@/lib/domain/grades';
import type { ConditionGrade, TestStatus } from '@/types/domain';

interface ConditionBadgeProps {
  grade: ConditionGrade;
  testStatus: TestStatus;
  compact?: boolean;
  theme?: 'light' | 'dark';
}

const DARK_GRADE_BADGE: Record<ConditionGrade, string> = {
  A: 'border-[#A5B49D]/45 bg-[#A5B49D]/18 text-[#D5E1CE]',
  B: 'border-[#A5B49D]/35 bg-white/[0.08] text-[#F6F4EF]',
  C: 'border-amber-400/40 bg-amber-400/16 text-amber-200',
  D: 'border-[#D0666B]/45 bg-[#A83D42]/24 text-[#F3B2B5]',
  E: 'border-white/20 bg-white/[0.08] text-[#F6F4EF]/80',
};

export function ConditionBadge({
  grade,
  testStatus,
  compact = false,
  theme = 'light',
}: ConditionBadgeProps) {
  const gradeSpec = CONDITION_GRADES[grade];
  const testSpec = TEST_STATUS_LABELS[testStatus];
  const isDark = theme === 'dark';

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-medium tracking-tight ${
          isDark ? DARK_GRADE_BADGE[grade] : gradeSpec.badgeClassName
        }`}
        title={gradeSpec.description}
      >
        {gradeSpec.shortLabel}
      </span>
      {!compact && (
        <span
          className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10.5px] font-medium ${
            isDark
              ? 'border-white/[0.14] bg-white/[0.07] text-[#F6F4EF]'
              : 'border-[#E8E3DC] bg-[#F8F6F2] text-[#242323]'
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${testSpec.dotClass}`} aria-hidden="true" />
          {testSpec.label}
        </span>
      )}
    </div>
  );
}
