# RePart BD

**Full Title:** RePart BD: An Electronics Recovery and Tested Spare Parts Marketplace  
**Tagline:** Old Electronics. Useful Parts. Less Waste.  
**Academic Course:** Software Development 3 (SD3)  
**Target Market:** Bangladesh (Currency: BDT / `৳`, Primary Language: English with extensible Bangla i18n scaffold)  
**GitHub Repository:** https://github.com/MohammedNoor1234/Repart-BD  
**Production URL:** https://repart-bd.vercel.app (Vercel deployment; push latest `main` to deploy new local commits)

---

## 1. Problem Statement & Objectives

Across Bangladesh, damaged laptops, smartphones, monitors, and networking hardware frequently sit unused or enter informal e-waste streams, while repair technicians and everyday buyers struggle to source genuine OEM spare parts with honest condition disclosures.

**Objectives:**
1. Provide a structured **electronics buyback workflow** (submission → preliminary estimate → hub receipt → restricted inspection → explicit final offer acceptance/rejection → manual payment or policy-backed return).
2. Ensure **transparent spare-part listings** by storing `condition_grade` (Grade A–E) separately from `test_status` (Tested Working, Partially Tested, Untested, Faulty/Donor, Recycling Only).
3. Enforce **server-side financial & inventory integrity** (BDT calculations, PostgreSQL atomic order placement/cancellation RPCs, non-negative stock constraints, and audited manual refunds).
4. Protect privacy and prevent abuse via **Supabase Auth + PostgreSQL Row Level Security (RLS)**, private Storage access for buyback photos/inspection evidence, zero device password collection, and server-side staff/admin verification.

---

## 2. Target Users

1. **General Customers (Sellers):** Submit damaged or unused devices, track quotations, and explicitly accept or reject final offers.
2. **Buyers & Technicians:** Search and filter spare parts by category, brand, condition grade, and test status, and place orders via Cash on Delivery or manually verified MFS/bank references.
3. **Repair Shop Partners:** Submit B2B partnership applications for manual admin review.
4. **Administrators & Technicians:** Manage buybacks, restricted inspections, purchase-verified component recovery, product CRUD, images, compatibility, atomic inventory movements, orders, refunds, and partner applications.

---

## 3. Technology Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript (strict)
- **Styling & Motion:** Tailwind CSS v4, Framer Motion, editorial palette (`#F8F6F2` warm ivory, `#FFFFFF` pure white, `#171717` deep charcoal, `#242323` soft black, `#A83D42` muted red, `#849B83` muted sage, `#E8E3DC` light stone, `#77736F` secondary text) with `Instrument Serif`, `Inter`, and `JetBrains Mono`
- **Database, Auth & Storage:** Supabase (PostgreSQL + RLS + Supabase Auth + Storage buckets: `product-images`, `buyback-photos`, `inspection-evidence`)
- **Validation & Forms:** Zod, React Hook Form
- **Icons:** Lucide React
- **Testing:** Vitest, Testing Library

---

## 4. Implemented vs Deferred Scope (Honest Status)

| Area | Status | Notes |
| --- | --- | --- |
| Public homepage, catalog, product details, SEO/policies | **Implemented** | 9-section editorial homepage (`/`), hydration-safe reduced-motion support, live Supabase catalog and FAQs |
| Authentication, sessions, email confirmation & `/orders` protection | **Implemented** | PKCE + OTP callback with open-redirect protection; live production-domain email click-through pending final redeploy QA |
| Buyback submission, photos, tracking, withdrawal, inspection, evidence, quotation & recovery | **Implemented & verified** | Pre-receipt customer withdrawal (`cancelBuybackRequestAction`, blocked once received/inspected), staff-only private `inspection-evidence` upload/signed-URL view/remove (`device_inspections.evidence_paths`), `writeAuditLog()` across all buyback/offer/evidence/withdrawal actions; IMEI/notes/evidence never exposed to customers |
| Dedicated Admin Inspections Workspace (`/admin/inspections`) | **Implemented** | Dual `received` / `inspecting` bench queues, KPIs, filters, `/admin/inspections/[id]` form with private evidence panel, mutually exclusive horizontal tab nav |
| Repair-shop partner applications & admin review (`0005`) | **Implemented & verified** | Internal notes/reviewer columns restricted from customers |
| Products CRUD, images, compatibility, inventory ledger & component promotion (`0006`) | **Implemented & verified** | Atomic stock adjustments and purchase-verified promotion |
| Cart, checkout, orders, COD/manual MFS refs, cancellation & refunds (`0007`) | **Implemented** | `cancel_order_atomic` verified live; app-level remaining-balance check in `decideRefundAction` + DB trigger `trg_refund_requires_paid_payment` |
| In-app Notifications (Phase 8) | **Implemented & verified** | Notifications fire after successful DB writes on order placement/status/cancel, payment verification/failure/cancel, shipment dispatch/delivery, refund decisions, buyback status/receipt/created & revised quotes, and linked part-request updates; 5-minute duplicate suppression, owner-only RLS, mark-one/mark-all read |
| Customer dashboard (`profile`, `addresses`, `buybacks`, `orders`, `part requests`, `partner status`, `notifications`) | **Implemented** | Horizontal-tab portal template with shared `MetricCard` (`—` on failure vs. `0`), `?tab=` URL persistence, customer-safe part requests (omits `admin_notes`), partner status summary, mark-one/mark-all notification read; `admin` users automatically redirect from `/dashboard` to `/admin` |
| Admin Dashboard (`/admin`) — 11 live modules | **Implemented** | Unified horizontal-tab portal matching `/dashboard` (no vertical sidebar, full name header, `Dashboard` routes directly to `/admin` for admins only); `Overview`, `Buybacks`, `Inspections`, `Partners`, `Products`, `Inventory`, `Orders`, `Refunds`, `Messages`, `Part Requests`, `CMS & Audit` |
| `/contact` & `/request-part` forms + `/admin/messages` & `/admin/part-requests` | **Implemented** | Reuses existing `contact_messages` and `part_requests` tables (no new migrations), guest + auth submissions, server-enforced status/`admin_notes`, customer notification on linked `part_requests` status change, included in `sitemap.xml` |
| `/admin/cms` (admin-only CMS & Audit Logs) | **Implemented** | Blocked for `technician` role; FAQs CRUD (`faqs` live on `/` and `/faq`), `site_settings` (`brand` live on header/footer/`/contact` + `shipping_rules` read by checkout), safe escaped plain-text editor for `content_pages` (public policy routes still use static editorial templates), read-only redacted/paginated `audit_logs` |
| AI customer support, live bKash/Nagad/SSLCommerz webhooks, courier APIs, automated buyback pricing | **Deferred** | Manual quotation, payment verification, and courier tracking active (`Ask Compatibility (Coming Soon)` kept honest on product detail pages) |
| Production readiness (`/api/health`, GitHub Actions CI, Playwright E2E) | **Implemented & verified** | Minimal non-secret `/api/health` (`200`/`503`), `.github/workflows/ci.yml`, Vitest (**25 files, 151 tests**), and Playwright E2E (**12/12 desktop + mobile tests passing**) |

---

## 5. System Architecture & Database Migrations

Detailed Mermaid diagrams and ERDs live in [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md), [`docs/ERD_MODULAR.md`](./docs/ERD_MODULAR.md), and [`docs/DATABASE_TABLE_GUIDE.md`](./docs/DATABASE_TABLE_GUIDE.md). Live verification notes are appended to [`docs/DATABASE_AUDIT.md`](./docs/DATABASE_AUDIT.md).

Run the **seven** version-controlled migrations in order inside the Supabase SQL Editor:
1. `supabase/migrations/0001_initial_schema.sql` — 37 normalized `public` tables, 14 enums, 60 explicit FKs
2. `supabase/migrations/0002_rls_and_storage.sql` — Least-privilege RLS policies and Storage bucket rules
3. `supabase/migrations/0003_atomic_rpc_and_bootstrap.sql` — `create_order_atomic` and `adjust_inventory_atomic` RPCs
4. `supabase/migrations/0004_security_and_integrity_fixes.sql` — Security, trigger, and integrity hardening
5. `supabase/migrations/0005_partner_rls_hardening.sql` — Partner application insert constraints and internal-note privacy
6. `supabase/migrations/0006_products_inventory_hardening.sql` — Inventory validation, `promote_recovered_component_to_inventory`, staff-only Storage update policy
7. `supabase/migrations/0007_orders_cancellation_refunds_hardening.sql` — `cancel_order_atomic` and refund eligibility/paid-balance triggers
8. `supabase/seed.sql` — Optional Bangladeshi spare-parts catalog, categories, FAQs, and CMS defaults

---

## 6. Installation & Local Setup

### Prerequisites
- Node.js `>= 20`
- npm `>= 10`
- Git
- A Supabase project (required for live DB, Auth, Storage, and all server mutations)

### Steps
```bash
git clone https://github.com/MohammedNoor1234/Repart-BD.git
cd Repart-BD
npm install
cp .env.example .env.local
```

Configure the **4** active environment variables in `.env.local` (and on your production host):
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-public-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

> **Note:** When Supabase environment variables are absent locally, read-only public views fall back to development preview fixtures (`src/lib/data/dev-fixtures.ts`) with a clear top-bar badge. When Supabase **is** configured, live catalog errors are never masked by fake products. Never prefix `SUPABASE_SERVICE_ROLE_KEY` with `NEXT_PUBLIC_`.

### Supabase Auth Redirect URLs
In Supabase Dashboard → **Authentication → URL Configuration**:
- Set **Site URL** to your deployed HTTPS origin (matching `NEXT_PUBLIC_SITE_URL`).
- Add `http://localhost:3000/auth/callback` (local) and `https://<your-domain>/auth/callback` (production) to **Redirect URLs**.

### First-Admin Bootstrap Procedure
Never hardcode admin passwords. Sign up normally via `/auth/signup`, then run in the Supabase SQL Editor:
```sql
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role
FROM auth.users
WHERE email = 'your-admin-email@example.com'
ON CONFLICT (user_id, role) DO NOTHING;
```

---

## 7. Development, Test & Build Commands

```bash
npm run dev        # Start local Next.js dev server (http://localhost:3000)
npm run typecheck  # Strict TypeScript check
npm run lint       # ESLint check
npm test           # Run Vitest unit/component test suite (25 files, 151 tests)
npm run test:e2e   # Run Playwright desktop & mobile E2E tests (12 tests)
npm run build      # Production build (do not run while `next dev` is active)
```

---

## 8. Academic Metadata & Known Limitations

- **Manual Operations:** Quotations, COD/bKash/Nagad/bank reference verification, and courier tracking references are verified manually.
- **Legal Review Needed:** Policy texts are academic templates and require review under applicable Bangladesh consumer, e-commerce, and tax laws before commercial launch.
- **Bangla Localization:** English is primary; `src/lib/i18n/bn.ts` scaffolds future localization.
- **Student Name & ID:** `[To be filled by student]`
- **Supervisor:** `[To be filled by student]`
- **Live Deployment URL:** https://repart-bd.vercel.app
- **Screenshots:** `[To be added after final live verification]`
