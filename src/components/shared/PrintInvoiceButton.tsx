'use client';

import { Printer } from 'lucide-react';

export function PrintInvoiceButton({ label = 'Print / Save PDF' }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="print:hidden inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-5 py-2 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42]"
    >
      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
