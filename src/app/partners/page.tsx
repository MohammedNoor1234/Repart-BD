import type { Metadata } from 'next';
import { CheckCircle2, Clock, Layers, ShieldCheck, Truck, Wrench } from 'lucide-react';
import { PartnerApplicationForm } from '@/components/partners/PartnerApplicationForm';
import { getServerAuthContext } from '@/lib/auth/session';
import { getCustomerPartnerApplications } from '@/lib/partners/queries';
import { PARTNER_STATUS_LABELS } from '@/lib/partners/validation';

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
  const ownApplications =
    auth.configured && auth.userId ? await getCustomerPartnerApplications(auth.userId) : [];

  return (
    <div className="min-h-screen bg-[#F8F6F2]">
      {/* Editorial Hero */}
      <section className="repart-grid-bg border-b border-[#E8E3DC] bg-white">
        <div className="mx-auto max-w-[1384px] px-5 py-14 sm:px-7 lg:px-10 lg:py-18">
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

      <div className="mx-auto max-w-[1384px] px-5 py-12 sm:px-7 lg:px-10">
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

        {/* Signed-in Applicant Status Tracker (applicant-safe columns only, migration 0005) */}
        {ownApplications.length > 0 && (
          <section className="mt-10 rounded-3xl border border-[#E8E3DC] bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E8E3DC] pb-4">
              <div>
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#A83D42]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Your Submitted Applications</span>
                </span>
                <h2 className="mt-1 font-serif text-2xl text-[#171717]">Application status</h2>
              </div>
              <span className="font-mono text-[10.5px] text-[#77736F]">
                Internal reviewer notes remain private
              </span>
            </div>

            <div className="mt-4 divide-y divide-[#E8E3DC]">
              {ownApplications.map((app) => (
                <div
                  key={app.id}
                  className="flex flex-col justify-between gap-3 py-4 text-xs sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10.5px] font-semibold text-[#77736F]">
                        {app.id.slice(0, 8).toUpperCase()}
                      </span>
                      <span className="font-semibold text-sm text-[#171717]">
                        {app.businessName}
                      </span>
                    </div>
                    <p className="text-[#77736F]">
                      {app.location} · Submitted{' '}
                      {new Date(app.createdAt).toLocaleDateString('en-BD', { dateStyle: 'medium' })}
                    </p>
                    {app.repairCategories.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {app.repairCategories.map((cat) => (
                          <span
                            key={cat}
                            className="rounded-md border border-[#E8E3DC] bg-[#F8F6F2] px-2 py-0.5 text-[10.5px] text-[#242323]"
                          >
                            {cat}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <span
                    className={`inline-flex w-fit shrink-0 rounded-full border px-3 py-1 font-mono text-[10.5px] font-semibold ${
                      app.status === 'approved'
                        ? 'border-[#849B83]/45 bg-[#849B83]/18 text-[#2F4430]'
                        : app.status === 'rejected'
                          ? 'border-[#A83D42]/35 bg-[#A83D42]/12 text-[#8E2F34]'
                          : 'border-[#E8E3DC] bg-[#F8F6F2] text-[#242323]'
                    }`}
                  >
                    {PARTNER_STATUS_LABELS[app.status]}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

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
