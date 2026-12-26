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
}: ProductVisualProps) {
  if (imageUrl) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={imageUrl}
        alt={alt}
        loading="lazy"
        className={`h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04] ${className ?? ''}`}
      />
    );
  }

  const Icon = getCategoryGlyph(categorySlug);

  return (
    <div className="repart-grid-bg relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#F8F6F2] p-6">
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(168, 61, 66, 0.08), transparent 62%)',
        }}
        aria-hidden="true"
      />
      <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-[#E8E3DC] bg-white shadow-xs transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:scale-[1.04]">
        <Icon className="h-7 w-7 stroke-[1.5] text-[#242323]" aria-hidden="true" />
      </div>
      <span className="relative mt-3 font-mono text-[10px] uppercase tracking-[0.1em] text-[#77736F]">
        {sku}
      </span>
    </div>
  );
}
