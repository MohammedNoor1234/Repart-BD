import type { Metadata } from 'next';
import { CheckCircle2, Layers, ShieldCheck, Truck, Wrench } from 'lucide-react';
import { PartnerApplicationForm } from '@/components/partners/PartnerApplicationForm';
import { getServerAuthContext } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Repair-Shop Partnerships',
  description:
    'Apply as a verified repair-shop partner in Bangladesh for OEM pulled spare parts, donor boards, and wholesale sourcing.',
};

const BENEFITS = [
  {
    icon: Layers,
    title: 'Honest Graded Supply',
    body: 'Every component carries separate Condition Grade (A–E) and bench test notes—never misleadingly labeled as new or tested.',
  },
  {
    icon: Wrench,
    title: 'Donor Board Lots',
    body: 'Priority notification when faulty motherboards, PMICs, FPC connectors, and micro-soldering lots enter recovery.',
  },
  {
    icon: Truck,
    title: 'Nationwide Dispatch',
    body: 'Manual courier coordination across Dhaka, Chattogram, Sylhet, Rajshahi, Khulna, and regional hubs.',
  },
  {
    icon: ShieldCheck,
    title: 'Purchase-Verified Origin',
    body: 'We strictly block stolen or unpaid devices from entering component recovery inventory.',
  },
];

const ELIGIBILITY = [
  'Operating repair shop, micro-soldering lab, refurbishment business, or institutional IT unit in Bangladesh.',
  'Valid physical shop/lab address and verifiable contact phone number.',
  'Agreement to abide by RePart BD component grade definitions (especially Grade D donor no-return terms).',
  'No involvement in lock-bypassing or trading unlawfully acquired hardware.',
];

export default async function PartnersPage() {
  const auth = await getServerAuthContext();

  return (
    <div className="min-h-screen bg-[#F8F6F2]">
      {/* Editorial Hero */}
      <section className="repart-grid-bg border-b border-[#E8E3DC] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-18">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
            B2B Repair Network · Bangladesh
          </span>
          <h1 className="mt-2 max-w-3xl font-serif text-4xl leading-[1.04] tracking-[-0.025em] text-[#171717] sm:text-5xl lg:text-6xl">
            Reliable OEM parts for <span className="italic text-[#A83D42]">repair shops</span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#77736F] sm:text-base">
            Partner with RePart BD for transparent wholesale sourcing of recovered displays, RAM, storage, cooling assemblies, and micro-soldering donor boards.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        {/* Benefits Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((b) => {
            const Icon = b.icon;
            return (
              <div
                key={b.title}
                className="rounded-2xl border border-[#E8E3DC] bg-white p-5"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F8F6F2] text-[#A83D42]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h2 className="mt-3.5 text-sm font-semibold text-[#171717]">{b.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#77736F]">{b.body}</p>
              </div>
            );
          })}
        </div>

        {/* Eligibility + Form */}
        <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-3xl border border-[#E8E3DC] bg-[#171717] p-7 text-[#F8F6F2]">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#849B83]">
                Eligibility Criteria
              </span>
              <h2 className="mt-2 font-serif text-3xl leading-tight">
                Who can apply?
              </h2>
              <ul className="mt-5 space-y-3 text-xs leading-relaxed text-[#F8F6F2]/80">
                {ELIGIBILITY.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#849B83]"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-[#E8E3DC] bg-white p-6 text-xs leading-relaxed text-[#77736F]">
              <h3 className="font-semibold text-[#171717]">Wholesale Sourcing Workflow</h3>
              <ol className="mt-3 list-decimal space-y-1.5 pl-4">
                <li>Submit your shop details and primary repair categories.</li>
                <li>Our Dhaka operations team manually reviews your application.</li>
                <li>Approved partners receive direct stock quotes and bulk-lot alerts via phone or email.</li>
              </ol>
            </div>
          </div>

          <div className="lg:col-span-7">
            <PartnerApplicationForm
              defaultName={auth.profile?.fullName ?? ''}
              defaultPhone={auth.profile?.phone ?? ''}
              defaultEmail={auth.profile?.email ?? auth.email ?? ''}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
