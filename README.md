# RePart BD

**Full Title:** RePart BD: An Electronics Recovery and Tested Spare Parts Marketplace  
**Tagline:** Old Electronics. Useful Parts. Less Waste.  
**Academic Course:** Software Development 3 (SD3)  
**Target Market:** Bangladesh (Currency: BDT / `৳`, Primary Language: English with extensible Bangla i18n scaffold)

---

## 1. Problem Statement & Objectives

Across Bangladesh, damaged laptops, smartphones, monitors, and networking hardware frequently sit unused or enter informal e-waste streams, while repair technicians and everyday buyers struggle to source genuine OEM spare parts with honest condition disclosures.

**Objectives:**
1. Provide a structured **electronics buyback workflow** (submission -> preliminary estimate -> hub receipt -> restricted inspection -> explicit final offer acceptance/rejection -> manual payment or policy-backed return).
2. Ensure **transparent spare-part listings** by storing `condition_grade` (Grade A–E) separately from `test_status` (Tested Working, Partially Tested, Untested, Faulty/Donor, Recycling Only).
3. Enforce **server-side financial & inventory integrity** (BDT integer-paisa calculations, PostgreSQL atomic order placement RPC, non-negative stock constraints, and audited manual refunds).
4. Protect privacy and prevent abuse via **Supabase Auth + PostgreSQL Row Level Security (RLS)**, zero device password collection, and restricted access to sensitive device identifiers.

---

## 2. Target Users

1. **General Customers (Sellers):** Submit damaged or unused devices, track quotations, and explicitly accept or reject final offers.
2. **Buyers & Technicians:** Search and filter spare parts by category, brand, condition grade, and test status, and purchase via COD or manually verified MFS/bank workflows.
3. **Repair Shop Partners:** Request unavailable parts and apply for verified B2B partnership supply.
4. **Administrators & Technicians:** Manage buybacks, restricted inspections, purchase-verified component recovery, product CRUD, atomic inventory movements, orders, refunds, and CMS content.

---

## 3. Technology Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript (strict)
- **Styling:** Tailwind CSS v4 (Attio-inspired architectural grid design with `#171719`, `#F0EEE9`, `#A8323B`, `#309D4B`)
- **Database, Auth & Storage:** Supabase (PostgreSQL + RLS + Supabase Auth + Storage buckets)
- **Validation & Forms:** Zod, React Hook Form
- **Icons:** Lucide React
- **Testing:** Vitest, Testing Library
- **Deployment Target:** Vercel + Supabase

---

## 4. System Architecture & Database Overview

Detailed Mermaid diagrams (System Architecture, Use-Case Diagram, Entity Relationship Diagram) and low-fidelity wireframes are documented in [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

The PostgreSQL schema is split into three version-controlled migrations in `supabase/migrations/`:
- `0001_initial_schema.sql`: Core normalized tables across Identity/Roles, Taxonomy, Buyback & Recovery, Product Catalog & Inventory, Orders/Payments/Shipments/Refunds, CMS, Notifications, and Audit Logs.
- `0002_rls_and_storage.sql`: Least-privilege RLS policies and private/public Storage bucket rules (`product-images`, `buyback-photos`, `inspection-evidence`).
- `0003_atomic_rpc_and_bootstrap.sql`: Concurrency-safe `create_order_atomic` and `adjust_inventory_atomic` PostgreSQL functions.

---

## 5. Installation & Local Setup

### Prerequisites
- Node.js `>= 20` (tested on `v26.13.1`)
- npm `>= 10`
- Git
- A Supabase project (optional for local UI preview; required for live DB/Auth persistence)

### Steps
```bash
git clone <YOUR_GITHUB_REPO_URL>
cd repart
npm install
cp .env.example .env.local
```

Edit `.env.local` with your Supabase project credentials:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-public-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

> **Note:** If `.env.local` is not yet configured, the application runs honestly in **Development Preview Mode** using local development fixtures (`src/lib/data/dev-fixtures.ts`) and displays a clear banner in the top bar without faking database writes.

---

## 6. Supabase Setup & Migrations

1. Create a new project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor** and run the files in order:
   1. `supabase/migrations/0001_initial_schema.sql`
   2. `supabase/migrations/0002_rls_and_storage.sql`
   3. `supabase/migrations/0003_atomic_rpc_and_bootstrap.sql`
   4. `supabase/seed.sql` (optional sample Bangladeshi spare-parts catalog, categories, FAQs, and CMS defaults)
3. Configure Authentication Redirect URLs in Supabase (`Authentication -> URL Configuration`):
   - `http://localhost:3000/**`
   - Your production Vercel URL (`https://your-app.vercel.app/**`)

### First-Admin Bootstrap Procedure
Never use a hardcoded admin password. Sign up normally once Auth pages are active (or create a user in Supabase Auth), then promote that user in the Supabase SQL Editor:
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
npm run test       # Run Vitest unit/domain tests
npm run build      # Production build verification
```

---

## 8. Seven-Week SD3 Progress Checklist

See [`docs/SRS_AND_ROADMAP.md`](./docs/SRS_AND_ROADMAP.md) for the full 7-week tracker.

- [x] **Week 1 — Planning & Setup** (Next.js/TS/Tailwind foundation, Attio-style UI, PostgreSQL schema + RLS migrations, ER/Use-Case/Architecture docs, initial Homepage & Marketplace, unit tests)
- [ ] **Week 2 — Frontend & Authentication**
- [ ] **Week 3 — Database & Buyback**
- [ ] **Week 4 — Admin & Inventory**
- [ ] **Week 5 — Orders & Refunds**
- [ ] **Week 6 — Integration, Security & UI**
- [ ] **Week 7 — Testing & Submission**

---

## 9. Known Limitations (Honest Scope Disclosure)

- **Manual Operations:** Initial release uses manual quotations, manual Cash-on-Delivery / bKash / Nagad / bank reference verification, and manual courier tracking numbers. No automated payment gateway or courier API is active.
- **Legal Review Needed:** Policy texts are academic/operational templates and must be reviewed under applicable Bangladesh consumer, e-commerce, and tax laws before commercial launch.
- **Bangla Localization:** English is primary; `src/lib/i18n/bn.ts` establishes the dictionary architecture for future Bangla translation expansion.

---

## 10. Documentation, Screenshots & Academic Metadata (Placeholders)

- **Student Name & ID:** `[To be filled by student]`
- **Supervisor:** `[To be filled by student]`
- **Live Deployment URL:** `[Pending Week 7 Vercel deployment]`
- **Screenshots:** `[To be added after running locally and verifying Week 2–7 UI states]`
