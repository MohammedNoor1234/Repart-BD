import type { Metadata } from 'next';
import Link from 'next/link';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { ContactForm } from '@/components/support/ContactForm';
import { getServerAuthContext } from '@/lib/auth/session';
import { getSiteBrandSettings } from '@/lib/data/repository';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Contact Support',
  description: 'Reach RePart BD support for buyback, order, pickup, or repair-shop inquiries.',
};

export default async function ContactPage() {
  const [{ brand }, auth] = await Promise.all([
    getSiteBrandSettings(),
    getServerAuthContext(),
  ]);
  const configured = isSupabaseConfigured();

  return (
    <div className="min-h-[78vh] bg-[#F8F6F2] py-12 sm:py-16">
      <div className="mx-auto max-w-[1384px] px-5 sm:px-7 lg:px-10">
        <div className="max-w-2xl">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            Customer Support
          </span>
          <h1 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717] sm:text-5xl">
            Contact <span className="italic">RePart BD</span>
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#77736F]">
            Questions about a buyback quote, spare-part compatibility, or courier delivery? Send us
            a message and our Dhaka operations team will follow up.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-[#E8E3DC] bg-white p-6 sm:p-8 lg:col-span-8">
            <ContactForm
              defaultName={auth.profile?.fullName ?? ''}
              defaultEmail={auth.profile?.email ?? auth.email ?? ''}
              defaultPhone={auth.profile?.phone ?? ''}
              configured={configured}
            />
          </div>

          <aside className="space-y-4 lg:col-span-4">
            <div className="rounded-3xl border border-[#E8E3DC] bg-white p-6 text-xs text-[#242323]">
              <h2 className="font-serif text-2xl text-[#171717]">Dhaka Recovery Hub</h2>
              <ul className="mt-4 space-y-3 text-[#77736F]">
                <li className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#A83D42]" aria-hidden="true" />
                  <span>{brand.hubAddress}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-[#A83D42]" aria-hidden="true" />
                  <span>{brand.supportPhone}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-[#A83D42]" aria-hidden="true" />
                  <span>{brand.supportEmail}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#849B83]" aria-hidden="true" />
                  <span>{brand.operatingHours}</span>
                </li>
              </ul>
            </div>

            <div className="rounded-3xl border border-[#E8E3DC] bg-white p-6 text-xs">
              <h3 className="font-semibold text-[#171717]">Looking for a specific part?</h3>
              <p className="mt-1.5 leading-relaxed text-[#77736F]">
                Submit specifications and budget on our sourcing form so our bench team can match
                incoming recovery inventory.
              </p>
              <Link
                href="/request-part"
                className="mt-4 inline-flex rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-4 py-2 font-medium text-[#171717] hover:border-[#A83D42] hover:text-[#A83D42]"
              >
                Request a Part →
              </Link>
            </div>

            <div className="rounded-3xl border border-[#E8E3DC] bg-white p-6 text-xs">
              <h3 className="font-semibold text-[#171717]">Need quick policy or order help?</h3>
              <p className="mt-1.5 leading-relaxed text-[#77736F]">
                Try the RePart BD Support Assistant grounded in published FAQs, shipping rules,
                and your signed-in orders.
              </p>
              <Link
                href="/support"
                className="mt-4 inline-flex rounded-full bg-[#171717] px-4 py-2 font-medium text-[#F8F6F2] hover:bg-[#A83D42]"
              >
                Open Support Assistant →
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
