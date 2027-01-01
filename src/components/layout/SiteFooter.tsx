import Link from 'next/link';
import { ConceptLogoMark } from '@/components/concept/ui/ConceptLogo';
import { CookieSettingsButton } from '@/components/shared/CookieSettingsButton';
import type { BrandSettings } from '@/types/domain';

interface SiteFooterProps {
  brand: BrandSettings;
}

const FOOTER_COLUMNS: {
  heading: string;
  links: { label: string; href: string; prefetch?: boolean }[];
}[] = [
  {
    heading: 'Marketplace',
    links: [
      { label: 'Explore Spare Parts', href: '/parts' },
      { label: 'Browse Categories', href: '/categories' },
      { label: 'Request a Part', href: '/request-part' },
      { label: 'Cart', href: '/cart' },
    ],
  },
  {
    heading: 'Buyback & Lab',
    links: [
      { label: 'Sell Electronics', href: '/sell-electronics' },
      { label: 'Track Request', href: '/track-request' },
      { label: 'Book a Repair', href: '/repairs' },
      { label: 'How It Works', href: '/how-it-works' },
    ],
  },
  {
    heading: 'Partners',
    links: [
      { label: 'Repair Shop Partnership', href: '/partners' },
      { label: 'Become a Seller', href: '/seller/apply' },
      { label: 'Seller Portal', href: '/seller', prefetch: false },
      { label: 'About RePart BD', href: '/about' },
    ],
  },
  {
    heading: 'Support',
    links: [
      { label: 'Help & FAQ', href: '/faq' },
      { label: 'Support Assistant', href: '/support' },
      { label: 'Contact Hub', href: '/contact' },
      { label: 'Create Account', href: '/auth/signup' },
    ],
  },
  {
    heading: 'Legal',
    links: [
      { label: 'Privacy Policy', href: '/privacy-policy' },
      { label: 'Cookie Policy', href: '/cookie-policy' },
      { label: 'Shipping Policy', href: '/shipping-policy' },
      { label: 'Return & Refund Policy', href: '/return-refund-policy' },
      { label: 'Terms of Service', href: '/terms' },
    ],
  },
];

export function SiteFooter({ brand }: SiteFooterProps) {
  return (
    <footer className="border-t border-white/[0.08] bg-[#111210] text-[#F6F4EF]">
      <div className="concept-shell px-5 pb-12 pt-16 sm:px-7 lg:px-10 lg:pt-20">
        <div className="grid grid-cols-2 gap-x-8 gap-y-11 md:grid-cols-3 lg:grid-cols-6">
          <div className="col-span-2 md:col-span-3 lg:col-span-1">
            <Link
              href="/"
              aria-label="RePart BD Home"
              className="flex h-6 items-center gap-2 text-[14px] font-semibold tracking-[-0.02em] text-[#F6F4EF]"
            >
              <ConceptLogoMark className="h-5 w-5 shrink-0" inverted />
              <span>{brand.name}</span>
            </Link>
            <p className="mt-4 max-w-[200px] text-[12.5px] leading-relaxed text-[#F6F4EF]/56">
              {brand.tagline}
            </p>
            <p className="mt-3 max-w-[200px] text-[11.5px] leading-relaxed text-[#F6F4EF]/42">
              {brand.hubAddress}
              <br />
              {brand.supportPhone}
              <br />
              {brand.supportEmail}
            </p>
          </div>

          {FOOTER_COLUMNS.map((col) => (
            <div key={col.heading}>
              <h3 className="flex h-6 items-center text-[12.5px] font-medium tracking-[-0.01em] text-[#F6F4EF]">
                {col.heading}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      prefetch={link.prefetch}
                      className="text-[12.5px] text-[#F6F4EF]/54 transition-colors duration-150 hover:text-[#F6F4EF]"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-16 flex flex-col items-start justify-between gap-4 border-t border-white/[0.08] pt-6 text-[12px] text-[#F6F4EF]/48 sm:flex-row sm:items-center lg:pr-28">
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/privacy-policy" className="hover:text-[#F6F4EF]">
              Privacy
            </Link>
            <Link href="/cookie-policy" className="hover:text-[#F6F4EF]">
              Cookies
            </Link>
            <CookieSettingsButton />
            <Link href="/terms" className="hover:text-[#F6F4EF]">
              Terms
            </Link>
            <Link href="/return-refund-policy" className="hover:text-[#F6F4EF]">
              Returns
            </Link>
            <Link href="/contact" className="text-[#A5B49D] hover:text-[#F6F4EF]">
              Contact Support →
            </Link>
          </div>
          <p className="font-mono text-[10.5px]">
            &copy; {new Date().getFullYear()} {brand.name}. Honest grading · Verified MFS/COD workflows.
          </p>
        </div>
      </div>
    </footer>
  );
}
