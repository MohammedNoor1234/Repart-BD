import type { ConditionGrade, TestStatus } from '@/types/domain';

export interface ConditionGradeSpec {
  grade: ConditionGrade;
  shortLabel: string;
  title: string;
  description: string;
  resaleEligible: boolean;
  /** Three-part badge contract strictly inside the locked RePart BD palette */
  badgeClassName: string;
}

export const CONDITION_GRADES: Record<ConditionGrade, ConditionGradeSpec> = {
  A: {
    grade: 'A',
    shortLabel: 'Grade A',
    title: 'Grade A — Tested Working',
    description: 'Tested and working under the recorded test procedure.',
    resaleEligible: true,
    badgeClassName: 'bg-[#849B83]/18 text-[#2F4430] border-[#849B83]/45',
  },
  B: {
    grade: 'B',
    shortLabel: 'Grade B',
    title: 'Grade B — Working with Disclosed Defect',
    description: 'Working, but with a clearly documented cosmetic or minor issue.',
    resaleEligible: true,
    badgeClassName: 'bg-[#E8E3DC]/80 text-[#242323] border-[#77736F]/30',
  },
  C: {
    grade: 'C',
    shortLabel: 'Grade C',
    title: 'Grade C — Untested',
    description: 'Not fully tested; sold explicitly as untested.',
    resaleEligible: true,
    badgeClassName: 'bg-[#F8F6F2] text-[#5B5753] border-[#77736F]/35',
  },
  D: {
    grade: 'D',
    shortLabel: 'Grade D',
    title: 'Grade D — Faulty / Donor',
    description: 'Not suitable for normal working-part resale; suitable for disclosed donor use.',
    resaleEligible: true,
    badgeClassName: 'bg-[#A83D42]/12 text-[#8E2F34] border-[#A83D42]/35',
  },
  E: {
    grade: 'E',
    shortLabel: 'Grade E',
    title: 'Grade E — Recycling Only',
    description: 'Not for ordinary resale; requires appropriate recycling or handling.',
    resaleEligible: false,
    badgeClassName: 'bg-[#171717] text-[#F8F6F2] border-[#171717]',
  },
};

export const TEST_STATUS_LABELS: Record<TestStatus, { label: string; dotClass: string }> = {
  tested_working: { label: 'Tested Working', dotClass: 'bg-[#849B83]' },
  partially_tested: { label: 'Partially Tested', dotClass: 'bg-[#C65B60]' },
  untested: { label: 'Untested', dotClass: 'bg-[#77736F]' },
  failed_donor: { label: 'Faulty / Donor', dotClass: 'bg-[#A83D42]' },
  recycling_only: { label: 'Recycling Only', dotClass: 'bg-[#171717]' },
};

export function isValidConditionGrade(value: string): value is ConditionGrade {
  return value in CONDITION_GRADES;
}

export function isValidTestStatus(value: string): value is TestStatus {
  return value in TEST_STATUS_LABELS;
}

/**
 * Prevents marketing copy from claiming a product is tested/working unless
 * stored fields actually support that claim.
 */
export function isClaimedTestedWorking(grade: ConditionGrade, testStatus: TestStatus): boolean {
  return (grade === 'A' || grade === 'B') && testStatus === 'tested_working';
}
