import Link from 'next/link';
import { ConceptLogoMark } from '@/components/concept/ui/ConceptLogo';

const FOOTER_COLUMNS = [
  {
    heading: 'Marketplace',
    links: [
      { label: 'Smartphones', href: '#marketplace' },
      { label: 'Laptops', href: '#marketplace' },
      { label: 'Tablets', href: '#marketplace' },
      { label: 'Components', href: '#marketplace' },
      { label: 'Accessories', href: '#marketplace' },
      { label: 'Live Catalog', href: '/parts' },
    ],
  },
  {
    heading: 'Buyback',
    links: [
      { label: 'Sell a Device', href: '#process' },
      { label: 'How It Works', href: '#process' },
      { label: 'Inspection Guide', href: '#inspection' },
      { label: 'Grading A–E', href: '#inspection' },
      { label: 'Track Request', href: '/track-request' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { label: 'About', href: '/about' },
      { label: 'Sustainability', href: '#sustainability' },
      { label: 'Hardware Lab', href: '#inspection' },
      { label: 'Partner Shops', href: '/partners' },
      { label: 'Become a Seller', href: '/seller/apply' },
    ],
  },
  {
    heading: 'Support',
    links: [
      { label: 'Help & FAQ', href: '/faq' },
      { label: 'Book a Repair', href: '/repairs' },
      { label: 'Request a Part', href: '/request-part' },
      { label: 'Support Desk', href: '/support' },
      { label: 'Contact Hub', href: '/contact' },
    ],
  },
  {
    heading: 'Legal',
    links: [
      { label: 'Privacy Policy', href: '/privacy-policy' },
      { label: 'Shipping Policy', href: '/shipping-policy' },
      { label: 'Returns & Warranty', href: '/return-refund-policy' },
      { label: 'Terms of Service', href: '/terms' },
    ],
  },
];

export function ConceptFooter() {
  return (
    <footer className="bg-[#111210] text-[#F6F4EF]">
      <div className="concept-shell px-5 pb-12 pt-18 sm:px-7 lg:px-10 lg:pt-22">
        <div className="grid grid-cols-2 gap-x-8 gap-y-12 md:grid-cols-3 lg:grid-cols-6">
          <div className="col-span-2 md:col-span-3 lg:col-span-1">
            <Link
              href="/platform"
              aria-label="RePart BD Platform Home"
              className="inline-flex items-center gap-2.5"
            >
              <ConceptLogoMark className="h-7 w-7" inverted />
            </Link>
            <p className="mt-5 max-w-[190px] text-[13px] leading-relaxed text-[#F6F4EF]/52">
              Technology deserves another life. Thoughtful reuse for Bangladesh.
            </p>
          </div>

          {FOOTER_COLUMNS.map((col) => (
            <div key={col.heading}>
              <h3 className="text-[13px] font-medium tracking-[-0.01em] text-[#F6F4EF]">
                {col.heading}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    {link.href.startsWith('#') ? (
                      <a
                        href={link.href}
                        className="text-[13px] text-[#F6F4EF]/52 transition-colors hover:text-[#F6F4EF]"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link
                        href={link.href}
                        className="text-[13px] text-[#F6F4EF]/52 transition-colors hover:text-[#F6F4EF]"
                      >
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-20 flex flex-col items-start justify-between gap-4 border-t border-white/[0.08] pt-7 text-[12.5px] text-[#F6F4EF]/48 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/privacy-policy" className="hover:text-[#F6F4EF]">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-[#F6F4EF]">
              Terms
            </Link>
            <Link href="/return-refund-policy" className="hover:text-[#F6F4EF]">
              Policies
            </Link>
            <Link href="/" className="text-[#A5B49D] hover:text-[#F6F4EF]">
              View Live Site →
            </Link>
          </div>
          <p className="font-c-mono text-[11px]">
            RePart BD · Platform Overview · {new Date().getFullYear()}
          </p>
        </div>
      </div>
    </footer>
  );
}
