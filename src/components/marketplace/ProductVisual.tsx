import Image from 'next/image';
import {
  BatteryCharging,
  Cpu,
  Fan,
  HardDrive,
  MemoryStick,
  Monitor,
} from 'lucide-react';

interface ProductVisualProps {
  imageUrl: string | null;
  alt: string;
  categorySlug: string;
  sku: string;
  className?: string;
  theme?: 'light' | 'dark';
}

function getCategoryGlyph(categorySlug: string) {
  switch (categorySlug) {
    case 'laptop-ram':
      return MemoryStick;
    case 'storage-drives':
      return HardDrive;
    case 'displays-panels':
      return Monitor;
    case 'batteries-adapters':
      return BatteryCharging;
    case 'cooling-heatsinks':
      return Fan;
    default:
      return Cpu;
  }
}

export function ProductVisual({
  imageUrl,
  alt,
  categorySlug,
  sku,
  className,
  theme = 'light',
}: ProductVisualProps) {
  if (imageUrl) {
    return (
      <div className="relative h-full w-full">
        <Image
          src={imageUrl}
          alt={alt}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          loading="lazy"
          className={`object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04] ${className ?? ''}`}
        />
      </div>
    );
  }

  const Icon = getCategoryGlyph(categorySlug);
  const isDark = theme === 'dark';

  return (
    <div
      className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden p-6 ${
        isDark ? 'repart-dark-grid-bg bg-[#171715]' : 'repart-grid-bg bg-[#F8F6F2]'
      }`}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background: isDark
            ? 'radial-gradient(circle at 50% 45%, rgba(208, 102, 107, 0.14), transparent 62%)'
            : 'radial-gradient(circle at 50% 45%, rgba(168, 61, 66, 0.08), transparent 62%)',
        }}
        aria-hidden="true"
      />
      <div
        className={`relative flex h-16 w-16 items-center justify-center rounded-2xl border shadow-xs transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:scale-[1.04] ${
          isDark
            ? 'border-white/[0.12] bg-[#222320]'
            : 'border-[#E8E3DC] bg-white'
        }`}
      >
        <Icon
          className={`h-7 w-7 stroke-[1.5] ${isDark ? 'text-[#F6F4EF]' : 'text-[#242323]'}`}
          aria-hidden="true"
        />
      </div>
      <span
        className={`relative mt-3 font-mono text-[10px] uppercase tracking-[0.1em] ${
          isDark ? 'text-[#F6F4EF]/58' : 'text-[#77736F]'
        }`}
      >
        {sku}
      </span>
    </div>
  );
}
