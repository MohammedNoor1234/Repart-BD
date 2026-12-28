import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Database,
  HardDrive,
  Laptop,
  Leaf,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Wrench,
} from 'lucide-react';
import { ExplodedDeviceHero } from '@/components/home/ExplodedDeviceHero';
import { EcosystemLoop } from '@/components/home/EcosystemLoop';
import { CategoryExplorer } from '@/components/home/CategoryExplorer';
import { SustainabilityDiagram } from '@/components/home/SustainabilityDiagram';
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

const ABOUT_PILLARS = [
  {
    index: '01',
    title: 'Honest Grade vs. Test Status',
    body: 'Physical condition (Grades A–E) and bench test status are stored in separate columns—so untested or donor modules are never disguised as working stock.',
    icon: CheckCircle2,
    tone: 'text-[#2F4430]',
  },
  {
    index: '02',
    title: 'Purchase-Verified Recovery',
    body: 'Only accepted, paid devices enter teardown. Database triggers prevent rejected buyback submissions from becoming sellable inventory.',
    icon: Database,
    tone: 'text-[#A83D42]',
  },
  {
    index: '03',
    title: 'Zero Passwords & Private Photos',
    body: 'We never collect device PINs or unlock codes. Customer-uploaded buyback photos remain private under Row Level Security.',
    icon: Lock,
    tone: 'text-[#242323]',
  },
];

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

const BUYBACK_PIPELINE = [
  'Submit',
  'Estimate',
  'Hub Receipt',
  'Inspection',
  'Final Offer',
  'Payout / Return',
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
  const explorerProducts =
    featuredProducts.length > 0
      ? [
          ...featuredProducts,
          ...recentProducts.filter((r) => !featuredProducts.some((f) => f.id === r.id)),
        ]
      : recentProducts;

  return (
    <div className="bg-[#F8F6F2] text-[#171717]">
      {/* 1. HERO */}
      <section className="repart-grid-bg relative overflow-hidden border-b border-[#E8E3DC]">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-80 opacity-75"
          style={{
            background:
              'radial-gradient(ellipse 65% 55% at 50% 0%, rgba(168, 61, 66, 0.1), transparent 70%)',
          }}
          aria-hidden="true"
        />
        <div className="mx-auto max-w-7xl px-4 pt-12 pb-14 sm:px-6 lg:px-8 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-6">
              <div className="glass-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#242323]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#A83D42]" aria-hidden="true" />
                <span>Bangladesh Circular Hardware Platform</span>
              </div>

              <h1 className="font-serif text-[48px] leading-[1.01] tracking-[-0.025em] text-[#171717] sm:text-[62px] lg:text-[74px]">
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

              <div className="flex flex-wrap items-center gap-3 pt-1">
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

              <nav
                aria-label="Homepage sections"
                className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#E8E3DC] pt-5 font-mono text-[10.5px] uppercase tracking-[0.09em] text-[#77736F]"
              >
                <a href="#about" className="transition-colors hover:text-[#171717]">
                  About
                </a>
                <a href="#ecosystem" className="transition-colors hover:text-[#A83D42]">
                  Ecosystem
                </a>
                <a href="#how-it-works" className="transition-colors hover:text-[#171717]">
                  How It Works
                </a>
                <a href="#buyback" className="transition-colors hover:text-[#171717]">
                  Buyback
                </a>
                <a href="#sustainability" className="transition-colors hover:text-[#2F4430]">
                  Sustainability
                </a>
                <a href="#partners" className="transition-colors hover:text-[#171717]">
                  Partners
                </a>
              </nav>
            </div>

            <div className="lg:col-span-6">
              <ExplodedDeviceHero />
            </div>
          </div>
        </div>
      </section>

      {/* 2. ABOUT REPART BD */}
      <section id="about" className="scroll-mt-24 border-b border-[#E8E3DC] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-22">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
            <ScrollReveal className="lg:col-span-5">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
                About RePart BD
              </span>
              <h2 className="mt-3 font-serif text-4xl leading-[1.06] tracking-[-0.02em] text-[#171717] sm:text-5xl">
                Built so working hardware never gets{' '}
                <span className="italic text-[#A83D42]">written off.</span>
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#77736F]">
                Across Bangladesh, broken laptops, smartphones, and monitors often sit unused or
                disappear into informal scrap piles—while buyers and repair shops gamble on
                unlabeled clones. RePart BD connects structured device buyback, internal bench
                inspection, and an honest BDT spare-parts marketplace inside one auditable platform.
              </p>
              <Link
                href="/about"
                className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#A83D42] transition-colors hover:text-[#8E2F34]"
              >
                <span>Read our full mission</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </ScrollReveal>

            <StaggerContainer className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-7">
              {ABOUT_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <StaggerItem key={pillar.index}>
                    <div className="flex h-full flex-col justify-between rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/75 p-6">
                      <div>
                        <div className="flex items-center justify-between">
                          <Icon className={`h-4 w-4 ${pillar.tone}`} aria-hidden="true" />
                          <span className="font-mono text-[10.5px] text-[#77736F]">
                            {pillar.index}
                          </span>
                        </div>
                        <h3 className="mt-4 text-sm font-semibold leading-snug text-[#171717]">
                          {pillar.title}
                        </h3>
                        <p className="mt-2 text-xs leading-relaxed text-[#77736F]">{pillar.body}</p>
                      </div>
                    </div>
                  </StaggerItem>
                );
              })}
            </StaggerContainer>
          </div>
        </div>
      </section>

      {/* 3. ECOSYSTEM — BUY, SELL, RECOVER, REPAIR & REUSE */}
      <section
        id="ecosystem"
        className="repart-dark-grid-bg scroll-mt-24 border-b border-[#242323] bg-[#171717] text-[#F8F6F2]"
      >
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <ScrollReveal className="mb-12 max-w-2xl">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#849B83]">
              The Circular Hardware Loop
            </span>
            <h2 className="mt-2 font-serif text-4xl leading-[1.06] tracking-[-0.02em] sm:text-5xl">
              One ecosystem: buy, sell,{' '}
              <span className="italic text-[#C65B60]">recover, repair</span> &amp; reuse
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#F8F6F2]/68">
              Every module in RePart BD reinforces the next—turning retired consumer hardware into
              documented OEM components for buyers and Bangladeshi repair shops.
            </p>
          </ScrollReveal>

          <EcosystemLoop />
        </div>
      </section>

      {/* 4. HOW IT WORKS */}
      <section id="how-it-works" className="scroll-mt-24 border-b border-[#E8E3DC] bg-[#F8F6F2]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <ScrollReveal className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#849B83]">
                Clear Manual Workflows
              </span>
              <h2 className="mt-2 font-serif text-4xl tracking-[-0.02em] text-[#171717] sm:text-5xl">
                How RePart BD <span className="italic">works</span>
              </h2>
            </div>
            <Link
              href="/how-it-works"
              className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#171717] hover:text-[#A83D42]"
            >
              <span>Detailed process guide</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </ScrollReveal>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ScrollReveal className="rounded-3xl border border-[#E8E3DC] bg-white p-7 sm:p-9">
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
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#A83D42]/30 bg-[#F8F6F2] font-mono text-xs font-semibold text-[#A83D42]">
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

            <ScrollReveal
              delay={0.08}
              className="rounded-3xl border border-[#E8E3DC] bg-white p-7 sm:p-9"
            >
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
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#849B83]/40 bg-[#F8F6F2] font-mono text-xs font-semibold text-[#2F4430]">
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

      {/* 5. FEATURED PRODUCTS & CATEGORY EXPLORER (single grid — zero duplicate cards) */}
      <section id="featured" className="scroll-mt-24 border-b border-[#E8E3DC] bg-white">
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
                Browse real pulled components with honest condition grades, bench test notes, and
                transparent BDT pricing—no account required to explore.
              </p>
            </div>
            <Link
              href="/parts"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-4 py-2 text-xs font-medium text-[#171717] transition-colors hover:border-[#A83D42] hover:text-[#A83D42]"
            >
              <span>View full catalog</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </ScrollReveal>

          {explorerProducts.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2] p-10 text-center text-sm text-[#77736F]">
              No published products found in the database yet.
            </div>
          ) : categories.length > 0 ? (
            <div className="mt-8">
              <CategoryExplorer
                categories={categories}
                products={explorerProducts}
                dataSource={source}
              />
            </div>
          ) : (
            <StaggerContainer className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {explorerProducts.slice(0, 6).map((product) => (
                <StaggerItem key={product.id}>
                  <ProductCard product={product} isSampleData={isSample} />
                </StaggerItem>
              ))}
            </StaggerContainer>
          )}
        </div>
      </section>

      {/* 6. BUYBACK */}
      <section id="buyback" className="repart-grid-bg scroll-mt-24 border-b border-[#E8E3DC] bg-[#F8F6F2]">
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
                Dead motherboard, cracked laptop screen, or outdated office hardware? Submit your
                device for an honest preliminary estimate—and if you reject our final post-inspection
                offer, we never harvest your device.
              </p>

              {/* 6-step pipeline strip */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {BUYBACK_PIPELINE.map((stage, i) => (
                  <div key={stage} className="inline-flex items-center gap-1.5">
                    <span className="rounded-full border border-[#E8E3DC] bg-white px-2.5 py-1 font-mono text-[10px] font-medium text-[#242323]">
                      {String(i + 1).padStart(2, '0')} {stage}
                    </span>
                    {i < BUYBACK_PIPELINE.length - 1 && (
                      <ArrowRight className="h-3 w-3 text-[#77736F]" aria-hidden="true" />
                    )}
                  </div>
                ))}
              </div>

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
                  className="glass-pill inline-flex items-center rounded-full px-5 py-3 text-sm font-medium text-[#171717] transition-colors hover:border-[#171717]/30"
                >
                  Track Existing Request
                </Link>
              </div>
              <p className="text-[11.5px] text-[#77736F]">
                Sign-in is required only when submitting a device or viewing private quotes and
                uploaded photos.
              </p>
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
                  <span>Never send PINs, unlock passwords, SIM cards, or un-wiped drives.</span>
                </p>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* 7. SUSTAINABILITY & GRADING STANDARD */}
      <section id="sustainability" className="scroll-mt-24 border-b border-[#E8E3DC] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-22">
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
            <ScrollReveal className="space-y-5 lg:col-span-5">
              <span className="inline-flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#2F4430]">
                <Leaf className="h-3.5 w-3.5 text-[#849B83]" aria-hidden="true" />
                <span>Circular Economy &amp; Reuse</span>
              </span>
              <h2 className="font-serif text-4xl leading-[1.06] tracking-[-0.02em] text-[#171717] sm:text-5xl">
                Reuse first.{' '}
                <span className="italic text-[#2F4430]">Responsible recycling</span> last.
              </h2>
              <p className="text-sm leading-relaxed text-[#77736F]">
                Manufacturing a single display or memory module consumes far more energy than
                recovering one from a retired device. RePart BD prioritizes direct component reuse
                when bench-tested safe, donor harvesting for skilled repairers, and strict separation
                of Grade E items from the marketplace.
              </p>
              <div className="space-y-2.5 pt-1 text-xs text-[#242323]">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#849B83]"
                    aria-hidden="true"
                  />
                  <span>No misleading greenwashing or fabricated carbon-saved counters.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#849B83]"
                    aria-hidden="true"
                  />
                  <span>Every promoted recovered part preserves its source buyback reference.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#849B83]"
                    aria-hidden="true"
                  />
                  <span>Ground-only courier handling disclosure for lithium batteries.</span>
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.08} className="lg:col-span-7">
              <SustainabilityDiagram />
            </ScrollReveal>
          </div>

          {/* Condition Grading Standard (A–E) */}
          <div className="mt-14 border-t border-[#E8E3DC] pt-12">
            <ScrollReveal className="max-w-2xl">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#A83D42]">
                Condition Grading Standard
              </span>
              <h3 className="mt-1.5 font-serif text-3xl tracking-[-0.02em] text-[#171717]">
                Five transparent grades, <span className="italic">zero guesswork</span>
              </h3>
            </ScrollReveal>

            <StaggerContainer className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-5">
              {gradeList.map((g) => (
                <StaggerItem key={g.grade}>
                  <div className="flex h-full flex-col justify-between rounded-2xl border border-[#E8E3DC] bg-[#F8F6F2]/65 p-5">
                    <div>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-semibold ${g.badgeClassName}`}
                      >
                        {g.shortLabel}
                      </span>
                      <h4 className="mt-3 text-sm font-semibold text-[#171717]">
                        {g.title.replace(`${g.shortLabel} — `, '')}
                      </h4>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#77736F]">
                        {g.description}
                      </p>
                    </div>
                    <span className="mt-4 block border-t border-[#E8E3DC] pt-3 font-mono text-[10px] uppercase tracking-[0.08em] text-[#77736F]">
                      {g.resaleEligible ? 'Marketplace Eligible' : 'Recycling Stream'}
                    </span>
                  </div>
                </StaggerItem>
              ))}
            </StaggerContainer>
          </div>
        </div>
      </section>

      {/* 8. PARTNERS */}
      <section id="partners" className="scroll-mt-24 border-b border-[#242323] bg-[#171717] text-[#F8F6F2]">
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
                Source original pulled displays, RAM, cooling assemblies, and micro-soldering donor
                boards directly from inspected buyback intake—instead of risking unreliable clones.
              </p>
              <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
                <div className="flex items-start gap-3 rounded-2xl border border-[#F8F6F2]/12 bg-[#242323]/70 p-4">
                  <Laptop className="mt-0.5 h-4 w-4 shrink-0 text-[#849B83]" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold">Direct Wholesale Applications</h3>
                    <p className="mt-1 text-xs text-[#F8F6F2]/65">
                      Apply online with business details. Applications are manually reviewed and
                      protected by admin-only internal notes.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-2xl border border-[#A83D42]/40 bg-[#A83D42]/12 p-4">
                  <ShieldAlert
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#C65B60]"
                    aria-hidden="true"
                  />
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
                  Apply as a verified repair-shop partner in Dhaka, Chattogram, Sylhet, Rajshahi,
                  Khulna, or anywhere in Bangladesh. Manual courier coordination applies.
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
                    Request Part (Coming Soon)
                  </Link>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* FAQ (Preserves live DB FAQs cleanly) */}
      <section className="border-b border-[#E8E3DC] bg-[#F8F6F2]">
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <ScrollReveal className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#77736F]">
                Questions &amp; Clarity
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
        </div>
      </section>

      {/* 9. FINAL CTA (Flows directly into SiteFooter) */}
      <section className="repart-dark-grid-bg relative overflow-hidden bg-[#171717] text-[#F8F6F2]">
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-72 opacity-80"
          style={{
            background:
              'radial-gradient(ellipse 60% 70% at 50% 100%, rgba(168, 61, 66, 0.22), transparent 72%)',
          }}
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-5xl px-4 py-20 text-center sm:px-6 lg:px-8 lg:py-24">
          <ScrollReveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#F8F6F2]/15 bg-white/5 px-3.5 py-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#849B83]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#849B83]" aria-hidden="true" />
              <span>RePart BD · Dhaka &amp; Nationwide</span>
            </span>
            <h2 className="mx-auto mt-5 max-w-3xl font-serif text-4xl leading-[1.04] tracking-[-0.025em] sm:text-6xl">
              Every circuit deserves a{' '}
              <span className="italic text-[#C65B60]">second chapter.</span>
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#F8F6F2]/68 sm:text-base">
              Browse honestly graded spare parts without signing up, or create an account to sell a
              device and track every step from intake to final offer.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <MagneticWrap>
                <Link
                  href="/parts"
                  className="inline-flex items-center gap-2 rounded-full bg-[#F8F6F2] px-7 py-3.5 text-sm font-medium text-[#171717] transition-colors hover:bg-[#A83D42] hover:text-white"
                >
                  <span>Explore Spare Parts</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </MagneticWrap>
              <MagneticWrap>
                <Link
                  href="/sell-electronics"
                  className="inline-flex items-center rounded-full border border-[#F8F6F2]/25 bg-white/5 px-7 py-3.5 text-sm font-medium text-[#F8F6F2] transition-colors hover:border-[#C65B60] hover:text-[#C65B60]"
                >
                  Sell Your Electronics
                </Link>
              </MagneticWrap>
            </div>
            <div className="mx-auto mt-10 flex max-w-2xl flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-[#F8F6F2]/10 pt-6 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#F8F6F2]/55">
              <span>Explicit offer approval</span>
              <span>Staff-only IMEI/serial logs</span>
              <span>Manual MFS &amp; COD checks</span>
            </div>
          </ScrollReveal>
        </div>
      </section>
    </div>
  );
}
