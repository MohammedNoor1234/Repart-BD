import { CONDITION_GRADES, TEST_STATUS_LABELS } from '@/lib/domain/grades';
import type { ConditionGrade, TestStatus } from '@/types/domain';

interface ConditionBadgeProps {
  grade: ConditionGrade;
  testStatus: TestStatus;
  compact?: boolean;
}

export function ConditionBadge({ grade, testStatus, compact = false }: ConditionBadgeProps) {
  const gradeSpec = CONDITION_GRADES[grade];
  const testSpec = TEST_STATUS_LABELS[testStatus];

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-medium tracking-tight ${gradeSpec.badgeClassName}`}
        title={gradeSpec.description}
      >
        {gradeSpec.shortLabel}
      </span>
      {!compact && (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E8E3DC] bg-[#F8F6F2] px-2 py-0.5 text-[10.5px] font-medium text-[#242323]">
          <span className={`h-1.5 w-1.5 rounded-full ${testSpec.dotClass}`} aria-hidden="true" />
          {testSpec.label}
        </span>
      )}
    </div>
  );
}
