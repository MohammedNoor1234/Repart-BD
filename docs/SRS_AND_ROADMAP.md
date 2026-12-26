# RePart BD — 7-Week SD3 Progress Checklist & Setup Guide

## 1. Seven-Week SD3 Milestone Tracker

### Week 1 — Planning and Setup (In Progress / Completing Now)
- [x] Finalize requirements, scope, and database normalization (35 tables across 3 SQL migrations)
- [x] Prepare Use-Case diagram, ER diagram, System Architecture diagram, and wireframes (`docs/ARCHITECTURE.md`)
- [x] Initialize Next.js (App Router), TypeScript (strict), Tailwind CSS v4, Vitest, Zod, Lucide
- [x] Configure Attio-inspired design system with custom palette (`#171719`, `#F0EEE9`, `#A8323B`, `#309D4B`)
- [x] Create Supabase schema, RLS policies, storage bucket rules, atomic RPCs, and development seed (`supabase/`)
- [x] Build initial shared layout, Homepage (`/`), Marketplace preview (`/parts`), Condition Grades section, and Environment Status banner
- [x] Write initial README, `.env.example`, and Week 1 unit tests
- [ ] Connect local Git repo to user's GitHub remote (awaiting user's GitHub repo URL)
- [ ] Apply migrations to user's Supabase project (awaiting user's Supabase URL & keys in `.env.local`)

### Week 2 — Frontend and Authentication
- [ ] Complete responsive shared layout, navigation drawer, and footer
- [ ] Complete `/parts` filters/pagination and `/parts/[slug]` product details page
- [ ] Implement Supabase Auth signup, login, logout, and middleware session refresh
- [ ] Build initial `/dashboard` customer portal (profile, addresses, saved views)
- [ ] Verify mobile/tablet/desktop responsiveness

### Week 3 — Database and Buyback
- [ ] Build multi-step `/sell-electronics` form with client + server Zod validation
- [ ] Implement private `buyback-photos` upload to Supabase Storage with size/type validation
- [ ] Persist `buyback_requests` + `buyback_status_history` and generate `RPB-` reference codes
- [ ] Build `/track-request` authenticated tracking and history timeline

### Week 4 — Admin and Inventory
- [ ] Implement server-side admin role verification (`user_roles` + RLS) and first-admin bootstrap
- [ ] Build `/admin` dashboard with live database KPIs
- [ ] Build Admin Buyback management (initial quote, receipt, restricted inspection, final quote, CSV export)
- [ ] Build Product CRUD, categories/brands management, and atomic inventory adjustments

### Week 5 — Orders and Refunds
- [ ] Implement `/cart` with server-side stock & price revalidation
- [ ] Implement `/checkout` calling `create_order_atomic` (COD + manual bKash/Nagad/bank workflow)
- [ ] Build customer order history + admin order/shipment/manual-payment management
- [ ] Build return & refund request workflow with shipping responsibility rules and audit trail

### Week 6 — Integration, Security and UI
- [ ] Integrate purchase-verified component recovery into product inventory
- [ ] Complete `/request-part`, `/partners`, `/contact`, and CMS-editable pages (`/about`, `/faq`, policies)
- [ ] Security & RLS audit across all endpoints and storage buckets
- [ ] Fix UI edge cases and verify full production build

### Week 7 — Testing and Submission
- [ ] Run full unit, integration, and E2E test suites
- [ ] Finalize SRS, test report, presentation slides outline, and demo script
- [ ] Configure Vercel deployment and verify production smoke tests
- [ ] Finalize GitHub repository documentation and screenshots

---

## 2. First-Admin Bootstrap Procedure (No Hardcoded Passwords)

Never embed a hardcoded admin password in source code or seed files. To create the first admin safely:
1. Sign up normally on `/auth/signup` (or create a user in Supabase Auth Dashboard).
2. Open the Supabase SQL Editor (which runs with privileged service access) and run:
```sql
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role
FROM auth.users
WHERE email = 'your-admin-email@example.com'
ON CONFLICT (user_id, role) DO NOTHING;
```
3. Future admins can be promoted by an existing admin inside `/admin` or via the SQL Editor.
