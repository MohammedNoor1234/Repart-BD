import Link from 'next/link';

interface BrandLogoProps {
  inverted?: boolean;
}

export function BrandLogo({ inverted = false }: BrandLogoProps) {
  return (
    <Link
      href="/"
      className="group inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A83D42]"
    >
      <span
        className={`relative flex h-8 w-8 items-center justify-center rounded-[10px] border transition-transform duration-200 group-hover:scale-[1.04] ${
          inverted
            ? 'border-[#F8F6F2]/15 bg-[#F8F6F2] text-[#171717]'
            : 'border-[#171717] bg-[#171717] text-[#F8F6F2]'
        }`}
      >
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M5 5.5C5 4.67157 5.67157 4 6.5 4H13.5C16.2614 4 18.5 6.23858 18.5 9C18.5 11.1213 17.1794 12.9338 15.3168 13.6584L19 19.5H15.2L12.1 14.4H8.5V19.5H5V5.5ZM8.5 7.2V11.2H13.2C14.415 11.2 15.4 10.215 15.4 9C15.4 7.78497 14.415 6.8 13.2 6.8H8.5V7.2Z"
            fill="currentColor"
          />
          <circle cx="19.5" cy="5.5" r="2.6" fill="#A83D42" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`text-[15px] font-semibold tracking-[-0.025em] ${
            inverted ? 'text-[#F8F6F2]' : 'text-[#171717]'
          }`}
        >
          RePart <span className={inverted ? 'text-[#C65B60]' : 'text-[#A83D42]'}>BD</span>
        </span>
        <span
          className={`mt-0.5 font-mono text-[9.5px] uppercase tracking-[0.1em] ${
            inverted ? 'text-[#F8F6F2]/55' : 'text-[#77736F]'
          }`}
        >
          Hardware Lab
        </span>
      </span>
    </Link>
  );
}
