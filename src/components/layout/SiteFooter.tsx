import Link from 'next/link';
import { Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import type { BrandSettings } from '@/types/domain';

interface SiteFooterProps {
  brand: BrandSettings;
}

export function SiteFooter({ brand }: SiteFooterProps) {
  return (
    <footer className="border-t border-[#242323] bg-[#171717] text-[#F8F6F2]">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <BrandLogo inverted />
            <p className="font-serif text-xl italic text-[#F8F6F2]">{brand.tagline}</p>
            <p className="max-w-xs text-xs leading-relaxed text-[#F8F6F2]/65">
              {brand.supportingMessage}
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#849B83]/35 bg-[#849B83]/12 px-3 py-1.5 font-mono text-[10.5px] text-[#F8F6F2]/90">
              <ShieldCheck className="h-3.5 w-3.5 text-[#849B83]" aria-hidden="true" />
              <span>Honest Condition &amp; Test Disclosure</span>
            </div>
          </div>

          <div>
            <h3 className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#F8F6F2]/65">
              Platform
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#F8F6F2]/80">
              <li>
                <Link href="/categories" className="transition-colors hover:text-[#C65B60]">
                  Browse Categories
                </Link>
              </li>
              <li>
                <Link href="/parts" className="transition-colors hover:text-[#C65B60]">
                  Explore Spare Parts
                </Link>
              </li>
              <li>
                <Link href="/sell-electronics" className="transition-colors hover:text-[#C65B60]">
                  Sell Your Electronics
                </Link>
              </li>
              <li>
                <Link href="/track-request" className="transition-colors hover:text-[#C65B60]">
                  Track Buyback Request
                </Link>
              </li>
              <li>
                <Link href="/repairs" className="transition-colors hover:text-[#C65B60]">
                  Book a Repair
                </Link>
              </li>
              <li>
                <Link href="/request-part" className="transition-colors hover:text-[#C65B60]">
                  Request Unavailable Part
                </Link>
              </li>
              <li>
                <Link href="/partners" className="transition-colors hover:text-[#C65B60]">
                  Repair Shop Partnership
                </Link>
              </li>
              <li>
                <Link href="/seller/apply" className="transition-colors hover:text-[#C65B60]">
                  Become a Seller
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#F8F6F2]/65">
              Policies &amp; Info
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#F8F6F2]/80">
              <li>
                <Link href="/about" className="transition-colors hover:text-[#C65B60]">
                  About RePart BD
                </Link>
              </li>
              <li>
                <Link href="/how-it-works" className="transition-colors hover:text-[#C65B60]">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/faq" className="transition-colors hover:text-[#C65B60]">
                  FAQ
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="transition-colors hover:text-[#C65B60]">
                  Privacy &amp; Data Wipe Policy
                </Link>
              </li>
              <li>
                <Link href="/shipping-policy" className="transition-colors hover:text-[#C65B60]">
                  Shipping Policy
                </Link>
              </li>
              <li>
                <Link href="/return-refund-policy" className="transition-colors hover:text-[#C65B60]">
                  Return &amp; Refund Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="transition-colors hover:text-[#C65B60]">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#F8F6F2]/65">
              Dhaka Recovery Hub
            </h3>
            <ul className="mt-4 space-y-3 text-xs leading-relaxed text-[#F8F6F2]/75">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C65B60]" aria-hidden="true" />
                <span>{brand.hubAddress}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[#C65B60]" aria-hidden="true" />
                <span>{brand.supportPhone}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-[#C65B60]" aria-hidden="true" />
                <span>{brand.supportEmail}</span>
              </li>
            </ul>
            <Link
              href="/contact"
              className="mt-5 inline-flex items-center rounded-full border border-[#F8F6F2]/20 px-4 py-2 text-xs font-medium text-[#F8F6F2] transition-colors hover:border-[#C65B60] hover:text-[#C65B60]"
            >
              Contact Support
            </Link>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-[#F8F6F2]/10 pt-6 text-xs text-[#F8F6F2]/60 sm:flex-row sm:items-center">
          <p>
            &copy; {new Date().getFullYear()} {brand.name}. Software Development 3 (SD3) Project.
          </p>
          <p className="font-mono text-[10.5px]">
            Manual quotes · Verified MFS/COD workflows · Honest component grading
          </p>
        </div>
      </div>
    </footer>
  );
}
