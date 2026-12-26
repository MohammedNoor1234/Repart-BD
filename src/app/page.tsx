import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  HardDrive,
  Laptop,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Wrench,
} from 'lucide-react';
import { ExplodedDeviceHero } from '@/components/home/ExplodedDeviceHero';
import { CategoryExplorer } from '@/components/home/CategoryExplorer';
import { FaqAccordion } from '@/components/home/FaqAccordion';
import { ProductCard } from '@/components/marketplace/ProductCard';
import {
  MagneticWrap,
  ScrollReveal,
  StaggerContainer,
  StaggerItem,
  TextReveal,
} from '@/components/motion/MotionPrimitives';
import { getHomepageData } from '@/lib/data/repository';
import { CONDITION_GRADES } from '@/lib/domain/grades';
import type { ConditionGrade } from '@/types/domain';

export const dynamic = 'force-dynamic';

const SELL_STEPS = [
  {
    step: '01',
    title: 'Submit Device & Faults',
    body: 'Share device category, model, photos, and power status. Confirm lawful ownership and review our return-shipping rules.',
  },
  {
    step: '02',
    title: 'Preliminary Estimate',
    body: 'Our Dhaka team reviews your listing and sends an initial BDT estimate—clearly marked subject to physical inspection.',
  },
  {
    step: '03',
    title: 'Inspect & Approve Final Offer',
    body: 'After bench inspection, you receive a final offer with clear explanations. Accept for payout or reject under disclosed terms.',
  },
];

const BUY_STEPS = [
  {
    step: '01',
    title: 'Filter by Grade & Test Status',
    body: 'Search spare parts with separate Condition Grade (A–E) and actual Test Status—never disguising untested stock.',
  },
  {
    step: '02',
    title: 'Verify Notes & Compatibility',
    body: 'Read bench logs, MemTest/SMART readings, cosmetic defects, and connector revision warnings before adding to cart.',
  },
  {
    step: '03',
    title: 'Checkout Safely in BDT',
    body: 'Pay via Cash on Delivery or manually verified bKash, Nagad, or bank transfer references with clear return windows.',
  },
];

const ACCEPTED_DEVICE_PREVIEW = [
  { label: 'Laptops & Ultrabooks', detail: 'Broken hinge, dead board, cracked shell' },
  { label: 'Smartphones & Tablets', detail: 'Cracked display, battery wear, no power' },
  { label: 'Monitors & Displays', detail: 'Panel damage, backlight or power fault' },
  { label: 'Networking & Components', detail: 'Routers, GPUs, PSUs, OEM chargers' },
];

export default async function HomePage() {
  const { brand, categories, featuredProducts, recentProducts, faqs, source } =
    await getHomepageData();
  const gradeList = (Object.keys(CONDITION_GRADES) as ConditionGrade[]).map(
    (k) => CONDITION_GRADES[k]
  );
  const isSample = source === 'development_seed';

  return (
    <div className="bg-[#F8F6F2] text-[#171717]">
      {/* 1. IMMERSIVE EDITORIAL HERO */}
      <section className="repart-grid-bg relative overflow-hidden border-b border-[#E8E3DC]">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-80 opacity-70"
          style={{
            background:
              'radial-gradient(ellipse 65% 55% at 50% 0%, rgba(168, 61, 66, 0.09), transparent 70%)',
          }}
          aria-hidden="true"
        />
        <div className="mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 lg:px-8 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            {/* Editorial Copy Column */}
            <div className="space-y-6 lg:col-span-6">
              <div className="glass-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#242323]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#A83D42]" aria-hidden="true" />
                <span>Bangladesh Hardware Recovery</span>
              </div>

              <h1 className="font-serif text-[48px] leading-[1.01] tracking-[-0.025em] text-[#171717] sm:text-[62px] lg:text-[72px]">
                <TextReveal delay={0.02}>Old Electronics.</TextReveal>
                <TextReveal delay={0.1}>
                  <span className="italic text-[#A83D42]">Useful Parts.</span>
                </TextReveal>
                <TextReveal delay={0.18}>
                  Less <span className="italic text-[#242323]">Waste.</span>
                </TextReveal>
              </h1>

              <p className="max-w-lg text-[15px] leading-relaxed text-[#77736F] sm:text-base">
                {brand.supportingMessage}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <MagneticWrap>
                  <Link
                    href="/parts"
                    className="inline-flex items-center gap-2 rounded-full bg-[#171717] px-6 py-3 text-sm font-medium text-[#F8F6F2] shadow-sm transition-colors hover:bg-[#A83D42]"
                  >
                    <span>Explore Spare Parts</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </MagneticWrap>
                <MagneticWrap>
                  <Link
                    href="/sell-electronics"
                    className="glass-pill inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-medium text-[#171717] transition-colors hover:border-[#A83D42]/45 hover:text-[#A83D42]"
                  >
                    <span>Sell Your Electronics</span>
                  </Link>
                </MagneticWrap>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-[#E8E3DC] pt-6">
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.09em] text-[#77736F]">
                    Grading
                  </span>
                  <span className="mt-1 block text-xs font-semibold text-[#171717] sm:text-sm">
                    Grade A – E
                  </span>
                </div>
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.09em] text-[#77736F]">
                    Delivery
                  </span>
                  <span className="mt-1 block text-xs font-semibold text-[#171717] sm:text-sm">
                    BDT · Nationwide
                  </span>
                </div>
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.09em] text-[#77736F]">
                    Privacy
                  </span>
                  <span className="mt-1 block text-xs font-semibold text-[#171717] sm:text-sm">
                    Zero Passwords
                  </span>
                </div>
              </div>
            </div>

            {/* Original Exploded Hardware Visual Column */}
            <div className="lg:col-span-6">
              <ExplodedDeviceHero />
            </div>
          </div>
        </div>
      </section>

      {/* 2. FEATURED SPARE PARTS */}
      <section className="border-b border-[#E8E3DC] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <ScrollReveal className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
                {isSample ? 'Curated Preview · Sample Data' : 'Curated Inventory · Live DB'}
              </span>
              <h2 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717] sm:text-5xl">
                Featured <span className="italic">spare parts</span>
              </h2>
              <p className="mt-2 max-w-xl text-sm text-[#77736F]">
                Original pulled modules documented with honest condition grades, bench test notes, and transparent BDT pricing.
              </p>
            </div>
            <Link
              href="/parts"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-4 py-2 text-xs font-medium text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
            >
              <span>View all parts</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </ScrollReveal>

          {featuredProducts.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2] p-10 text-center text-sm text-[#77736F]">
              No published products found in the database yet.
            </div>
          ) : (
            <StaggerContainer className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featuredProducts.map((product) => (
                <StaggerItem key={product.id}>
                  <ProductCard product={product} isSampleData={isSample} />
                </StaggerItem>
              ))}
            </StaggerContainer>
          )}
        </div>
      </section>

      {/* 3. INTERACTIVE CATEGORY EXPLORER */}
      <section className="border-b border-[#E8E3DC] bg-[#F8F6F2]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <ScrollReveal className="mb-8 max-w-2xl">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#77736F]">
              Catalog Taxonomy
            </span>
            <h2 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717] sm:text-5xl">
              Explore by <span className="italic text-[#A83D42]">component</span>
            </h2>
          </ScrollReveal>

          <CategoryExplorer
            categories={categories}
            products={featuredProducts.length > 0 ? [...featuredProducts, ...recentProducts.filter((r) => !featuredProducts.some((f) => f.id === r.id))] : recentProducts}
            dataSource={source}
          />
        </div>
      </section>

      {/* 4. HOW REPART BD WORKS */}
      <section className="border-b border-[#E8E3DC] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <ScrollReveal className="max-w-2xl">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#849B83]">
              Clear Manual Workflows
            </span>
            <h2 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717] sm:text-5xl">
              How RePart BD <span className="italic">works</span>
            </h2>
          </ScrollReveal>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Selling Track */}
            <ScrollReveal className="rounded-3xl border border-[#E8E3DC] bg-[#F8F6F2]/70 p-7 sm:p-9">
              <div className="flex items-center justify-between border-b border-[#E8E3DC] pb-4">
                <div className="flex items-center gap-2.5">
                  <Smartphone className="h-5 w-5 text-[#A83D42]" aria-hidden="true" />
                  <h3 className="font-serif text-2xl text-[#171717]">Selling Devices</h3>
                </div>
                <Link
                  href="/sell-electronics"
                  className="font-mono text-[11px] font-medium text-[#A83D42] hover:underline"
                >
                  Start &rarr;
                </Link>
              </div>
              <div className="mt-6 space-y-6">
                {SELL_STEPS.map((item) => (
                  <div key={item.step} className="flex gap-4">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#A83D42]/30 bg-white font-mono text-xs font-semibold text-[#A83D42]">
                      {item.step}
                    </span>
                    <div>
                      <h4 className="text-sm font-semibold text-[#171717]">{item.title}</h4>
                      <p className="mt-1 text-xs leading-relaxed text-[#77736F]">{item.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollReveal>

            {/* Buying Track */}
            <ScrollReveal delay={0.08} className="rounded-3xl border border-[#E8E3DC] bg-[#F8F6F2]/70 p-7 sm:p-9">
              <div className="flex items-center justify-between border-b border-[#E8E3DC] pb-4">
                <div className="flex items-center gap-2.5">
                  <HardDrive className="h-5 w-5 text-[#849B83]" aria-hidden="true" />
                  <h3 className="font-serif text-2xl text-[#171717]">Buying Spare Parts</h3>
                </div>
                <Link
                  href="/parts"
                  className="font-mono text-[11px] font-medium text-[#2F4430] hover:underline"
                >
                  Browse &rarr;
                </Link>
              </div>
              <div className="mt-6 space-y-6">
                {BUY_STEPS.map((item) => (
                  <div key={item.step} className="flex gap-4">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#849B83]/40 bg-white font-mono text-xs font-semibold text-[#2F4430]">
                      {item.step}
                    </span>
                    <div>
                      <h4 className="text-sm font-semibold text-[#171717]">{item.title}</h4>
                      <p className="mt-1 text-xs leading-relaxed text-[#77736F]">{item.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* 5. SELL YOUR OLD ELECTRONICS */}
      <section className="repart-grid-bg border-b border-[#E8E3DC] bg-[#F8F6F2]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <ScrollReveal className="space-y-5 lg:col-span-6">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
                Buyback Intake Program
              </span>
              <h2 className="font-serif text-4xl leading-[1.06] tracking-[-0.02em] text-[#171717] sm:text-5xl">
                Turn unused hardware into <span className="italic text-[#A83D42]">fair value</span>
              </h2>
              <p className="max-w-lg text-sm leading-relaxed text-[#77736F]">
                Dead motherboard, cracked laptop screen, or outdated office hardware? Submit your device for an honest preliminary estimate—and if you reject our final post-inspection offer, we never harvest your device.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/sell-electronics"
                  className="inline-flex items-center gap-2 rounded-full bg-[#A83D42] px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-[#8E2F34]"
                >
                  <span>Start Buyback Submission</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/track-request"
                  className="glass-pill inline-flex items-center rounded-full px-5 py-3 text-sm font-medium text-[#171717] hover:border-[#171717]/30"
                >
                  Track Existing Request
                </Link>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.1} className="lg:col-span-6">
              <div className="glass-panel rounded-3xl p-6 sm:p-8">
                <div className="flex items-center justify-between border-b border-[#E8E3DC] pb-4">
                  <div className="flex items-center gap-2">
                    <ClipboardCheck className="h-4 w-4 text-[#A83D42]" aria-hidden="true" />
                    <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#171717]">
                      Accepted Hardware Categories
                    </span>
                  </div>
                  <span className="rounded-full bg-[#849B83]/18 px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#2F4430]">
                    Dhaka Hub
                  </span>
                </div>
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {ACCEPTED_DEVICE_PREVIEW.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-2xl border border-[#E8E3DC] bg-white p-4"
                    >
                      <p className="text-sm font-semibold text-[#171717]">{item.label}</p>
                      <p className="mt-1 text-xs text-[#77736F]">{item.detail}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-5 flex items-center gap-2 text-[11.5px] text-[#77736F]">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#849B83]" aria-hidden="true" />
                  <span>
                    Never send PINs, unlock passwords, SIM cards, or un-wiped drives.
                  </span>
                </p>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* 6. RECENTLY ADDED PRODUCTS */}
      <section className="border-b border-[#E8E3DC] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <ScrollReveal className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#77736F]">
                {isSample ? 'Fresh Sample Arrivals' : 'Latest Lab Releases'}
              </span>
              <h2 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717] sm:text-5xl">
                Recently added <span className="italic">components</span>
              </h2>
            </div>
            <Link
              href="/parts?sort=newest"
              className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#A83D42] hover:text-[#8E2F34]"
            >
              <span>Browse newest first</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </ScrollReveal>

          <StaggerContainer className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {recentProducts.map((product) => (
              <StaggerItem key={product.id}>
                <ProductCard product={product} isSampleData={isSample} />
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      {/* 7. PRODUCT CONDITION GRADING */}
      <section className="border-b border-[#E8E3DC] bg-[#F8F6F2]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <ScrollReveal className="max-w-2xl">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
              Zero Misleading Claims
            </span>
            <h2 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717] sm:text-5xl">
              Condition grading <span className="italic">standard</span>
            </h2>
            <p className="mt-2 text-sm text-[#77736F]">
              Physical condition grade and functional testing status are stored separately so buyers always know exactly what they are ordering.
            </p>
          </ScrollReveal>

          <StaggerContainer className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-5">
            {gradeList.map((g) => (
              <StaggerItem key={g.grade}>
                <div className="flex h-full flex-col justify-between rounded-2xl border border-[#E8E3DC] bg-white p-5">
                  <div>
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-semibold ${g.badgeClassName}`}
                    >
                      {g.shortLabel}
                    </span>
                    <h3 className="mt-3.5 text-sm font-semibold text-[#171717]">
                      {g.title.replace(`${g.shortLabel} — `, '')}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#77736F]">
                      {g.description}
                    </p>
                  </div>
                  <span className="mt-5 block border-t border-[#E8E3DC] pt-3 font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
                    {g.resaleEligible ? 'Marketplace Eligible' : 'Recycling Stream'}
                  </span>
                </div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      {/* 8. REPAIR-SHOP PARTNERSHIP */}
      <section className="border-b border-[#242323] bg-[#171717] text-[#F8F6F2]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <ScrollReveal className="space-y-5 lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#F8F6F2]/15 bg-white/5 px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#849B83]">
                <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                <span>B2B Repair Network</span>
              </span>
              <h2 className="font-serif text-4xl leading-[1.06] tracking-[-0.02em] sm:text-5xl">
                Built for Bangladeshi <span className="italic text-[#C65B60]">repair shops</span>
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-[#F8F6F2]/70">
                Source original pulled displays, RAM, cooling assemblies, and micro-soldering donor boards directly from inspected buyback intake—instead of risking unreliable clones.
              </p>
              <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
                <div className="flex items-start gap-3 rounded-2xl border border-[#F8F6F2]/12 bg-[#242323]/70 p-4">
                  <Laptop className="mt-0.5 h-4 w-4 shrink-0 text-[#849B83]" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold">Priority Sourcing</h3>
                    <p className="mt-1 text-xs text-[#F8F6F2]/65">
                      Submit bulk part requests and track allocations directly with our lab.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-2xl border border-[#A83D42]/40 bg-[#A83D42]/12 p-4">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#C65B60]" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold">Verified Ownership Only</h3>
                    <p className="mt-1 text-xs text-[#F8F6F2]/75">
                      No stolen or locked-device harvesting. Ownership confirmation is mandatory.
                    </p>
                  </div>
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.1} className="lg:col-span-5">
              <div className="rounded-3xl border border-[#F8F6F2]/12 bg-[#F8F6F2] p-7 text-[#171717]">
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#A83D42]">
                  Partner Application
                </span>
                <h3 className="mt-2 font-serif text-3xl leading-tight">
                  Need consistent OEM parts or donor lots?
                </h3>
                <p className="mt-2.5 text-xs leading-relaxed text-[#77736F]">
                  Apply as a verified repair shop partner in Dhaka, Chattogram, Sylhet, or anywhere in Bangladesh. Applications are manually reviewed.
                </p>
                <div className="mt-6 flex flex-wrap gap-2.5">
                  <Link
                    href="/partners"
                    className="inline-flex items-center gap-2 rounded-full bg-[#171717] px-5 py-2.5 text-xs font-medium text-[#F8F6F2] transition-colors hover:bg-[#A83D42]"
                  >
                    <span>Apply as Partner</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/request-part"
                    className="inline-flex items-center rounded-full border border-[#E8E3DC] bg-white px-5 py-2.5 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717]"
                  >
                    Request Specific Part
                  </Link>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* 9. FREQUENTLY ASKED QUESTIONS */}
      <section className="bg-[#F8F6F2]">
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <ScrollReveal className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#77736F]">
                Questions &amp; Trust
              </span>
              <h2 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717]">
                Frequently asked <span className="italic">questions</span>
              </h2>
            </div>
            <Link href="/faq" className="text-xs font-medium text-[#A83D42] hover:underline">
              View all FAQs &rarr;
            </Link>
          </ScrollReveal>

          <ScrollReveal delay={0.08} className="mt-8">
            <FaqAccordion faqs={faqs} />
          </ScrollReveal>

          <div className="mt-10 grid grid-cols-1 gap-4 rounded-2xl border border-[#E8E3DC] bg-white p-6 sm:grid-cols-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#849B83]" aria-hidden="true" />
              <div>
                <h3 className="text-xs font-semibold text-[#171717]">Explicit Offer Approval</h3>
                <p className="mt-1 text-[11.5px] text-[#77736F]">
                  Quotes never change silently after acceptance.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#849B83]" aria-hidden="true" />
              <div>
                <h3 className="text-xs font-semibold text-[#171717]">Protected Identifiers</h3>
                <p className="mt-1 text-[11.5px] text-[#77736F]">
                  Inspection serial/IMEI logs are staff-only via RLS.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#A83D42]" aria-hidden="true" />
              <div>
                <h3 className="text-xs font-semibold text-[#171717]">Honest Manual Ops</h3>
                <p className="mt-1 text-[11.5px] text-[#77736F]">
                  Quotes, couriers, and MFS/COD checks are verified manually.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
