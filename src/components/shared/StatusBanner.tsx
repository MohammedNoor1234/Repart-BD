import { AlertCircle, CheckCircle2 } from 'lucide-react';

export interface StatusBannerState {
  status: 'idle' | 'error' | 'success';
  message?: string;
}

export interface StatusBannerProps {
  state: StatusBannerState;
  size?: 'default' | 'compact';
  radius?: 'lg' | 'xl';
  align?: 'center' | 'start';
}

export function StatusBanner({
  state,
  size = 'default',
  radius = 'lg',
  align = 'center',
}: StatusBannerProps) {
  if (state.status === 'idle' || !state.message) return null;

  const ok = state.status === 'success';
  const alignClass = align === 'start' ? 'items-start' : 'items-center';
  const radiusClass = radius === 'xl' ? 'rounded-xl' : 'rounded-lg';
  const paddingClass = size === 'compact' ? 'p-2.5' : 'p-3';
  const iconSizeClass = size === 'compact' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  const iconAlignClass = align === 'start' ? 'mt-0.5' : '';
  const toneClass = ok
    ? 'border-[#849B83]/45 bg-[#849B83]/15 text-[#2F4430]'
    : 'border-[#A83D42]/35 bg-[#A83D42]/[0.06] text-[#8E2F34]';

  return (
    <div
      role={ok ? 'status' : 'alert'}
      className={`flex ${alignClass} gap-2 ${radiusClass} border ${paddingClass} text-xs ${toneClass}`}
    >
      {ok ? (
        <CheckCircle2 className={`${iconAlignClass} ${iconSizeClass} shrink-0`.trim()} />
      ) : (
        <AlertCircle className={`${iconAlignClass} ${iconSizeClass} shrink-0`.trim()} />
      )}
      <span>{state.message}</span>
    </div>
  );
}
