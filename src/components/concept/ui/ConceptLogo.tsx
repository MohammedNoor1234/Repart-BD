/**
 * Minimalist geometric RePart BD mark for the isolated /concept experience.
 * Uses currentColor so it adapts seamlessly across Dark and Light themes.
 */
export function ConceptLogoMark({
  className = 'h-6 w-6',
  inverted,
}: {
  className?: string;
  inverted?: boolean;
}) {
  const strokeColor = inverted === true ? '#F6F4EF' : inverted === false ? '#20211F' : 'currentColor';
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <circle cx="16" cy="16" r="13.5" stroke={strokeColor} strokeWidth="2.1" />
      <path d="M8.5 22.5L22.5 8.5" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
      <path
        d="M12.5 25.5L25.5 12.5"
        stroke={strokeColor}
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.5"
      />
      <circle cx="10.8" cy="10.8" r="2.6" fill="#A83D42" />
    </svg>
  );
}
