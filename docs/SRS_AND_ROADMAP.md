# RePart BD — 7-Week SD3 Progress Checklist & Setup Guide

> **Updated to match the actual codebase and live Supabase migrations (`0001`–`0007`).**  
> **GitHub:** https://github.com/MohammedNoor1234/Repart-BD  
> **Production URL:** https://repart-bd.vercel.app *(push latest local `main` to deploy recent changes)*

## 1. Seven-Week SD3 Milestone Tracker

### Week 1 — Planning and Setup (Complete)
- [x] Finalize requirements, scope, and database normalization (37 `public` tables, 14 enums, 60 explicit FKs across migrations `0001`–`0007`)
- [x] Prepare Use-Case diagram, ER diagram, System Architecture diagram, and wireframes (`docs/ARCHITECTURE.md`, `docs/ERD_MODULAR.md`)
- [x] Initialize Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, Vitest, Zod, Lucide
- [x] Establish locked RePart BD editorial palette (`#F8F6F2` warm ivory, `#FFFFFF`, `#171717` charcoal, `#242323`, `#A83D42` muted red, `#C65B60`, `#849B83` sage, `#E8E3DC` stone, `#77736F`) with `Instrument Serif`, `Inter`, and `JetBrains Mono`
- [x] Create Supabase schema, RLS policies, storage bucket rules, atomic RPCs, and development seed (`supabase/`)
- [x] Connect GitHub remote (`origin`) and apply migrations `0001`–`0007` to live Supabase

### Week 2 — Frontend and Authentication (Complete)
- [x] Responsive shared layout, liquid-glass header, mobile drawer, skip-to-content link, and footer
- [x] Public 9-section editorial homepage (`/`) with hydration-safe reduced-motion animations
- [x] `/parts` filters/search/sorting and `/parts/[slug]` product details page with compatibility disclosures
- [x] Supabase Auth signup, login, logout, PKCE/OTP `/auth/callback`, resend-confirmation recovery, and middleware session refresh
- [x] Customer `/dashboard` portal (profile, addresses, buybacks, orders, partner status, in-app notifications with mark-one/mark-all read)

### Week 3 — Database and Buyback (Complete — Live E2E Pending Test Data)
- [x] Multi-step `/sell-electronics` form with client + server Zod validation (browser-safe `validation.ts`, server-only `ref-code.ts`)
- [x] Private `buyback-photos` upload to Supabase Storage with size/type validation and signed URL access
- [x] Persist `buyback_requests` + `buyback_status_history` and generate `RPB-YYMMDD-XXXX` reference codes
- [x] Authenticated `/track-request` tracking, quote history, final-offer acceptance/rejection, and next-step guidance
- [x] Customer pre-receipt buyback withdrawal/cancellation (`cancelBuybackRequestAction`, blocked once received/inspected, race-safe conditional update, audited)
- [x] Staff-only private `inspection-evidence` Storage upload, 15-min signed-URL viewing, and removal (`device_inspections.evidence_paths`, verified live 6/6 Storage RLS checks)
- [ ] Customer buyback post-submission edit form (deferred; customers withdraw and re-submit pre-receipt if needed)

### Week 4 — Admin and Inventory (Complete)
- [x] Server-side staff/admin role verification (`user_roles` + `requireStaffUser()` + `getVerifiedStaffContext()` + RLS)
- [x] `/admin` Live Overview using standard `GET` row queries with honest `—` error states
- [x] `/admin/buybacks` + `/admin/buybacks/[id]` (initial/final quotes, receipt, inspection, recovery gate) + `writeAuditLog()` across all 7 buyback/offer operations
- [x] Dedicated `/admin/inspections` workspace and `/admin/inspections/[id]` bench view with mutually exclusive horizontal tab navigation
- [x] Product CRUD, `product-images` management, compatibility CRUD, atomic inventory ledger (`adjust_inventory_atomic`), and purchase-verified component promotion (`promote_recovered_component_to_inventory`, migration `0006`)

### Week 5 — Orders and Refunds (Complete)
- [x] `/cart` with live catalog price and stock revalidation
- [x] `/checkout` calling `create_order_atomic` (COD, hub pickup, and manual bKash/Nagad/bank references)
- [x] Customer `/orders/[id]` and admin `/admin/orders` + `/admin/orders/[id]` (manual payment verification and courier tracking)
- [x] Atomic cancellation & stock restoration (`cancel_order_atomic`, migration `0007`)
- [x] Refund claim & admin decision workflow with remaining-balance validation (`decideRefundAction`) and DB trigger `trg_refund_requires_paid_payment`
- [x] Phase 8 notification triggers: payment verification/failure/cancel, shipment dispatch/delivery, revised buyback quotation alerts, and 5-minute duplicate suppression (`writeUserNotification`)

### Week 6 — Integration, Security and UI (Complete — Optional `0008` RLS Hardening Noted)
- [x] Purchase-verified recovered component promotion into catalog/inventory
- [x] `/partners` application & `/admin/partners` review hardened by migration `0005` (internal notes/reviewer restricted from customers)
- [x] Modular shared helpers (`search.ts`, `storage.ts`, `server/{audit,notifications,validation}.ts`, `auth/staff.ts`, `StatusBanner.tsx`, `MetricCard.tsx`)
- [x] Unified horizontal-tab `/dashboard` and `/admin` portal templates (11 live admin tabs, no vertical sidebar); `/dashboard` redirects `admin` users directly to `/admin` (HTTP `307`) and header `Dashboard` targets `/admin` exclusively for admins
- [x] `/contact` and `/request-part` DB-backed forms (reusing `contact_messages` and `part_requests`), included in `sitemap.xml`, plus `/admin/messages` and `/admin/part-requests`
- [x] Admin-only `/admin/cms` console (FAQs CRUD, `site_settings` brand/shipping editor, safe plain-text `content_pages` editor, read-only redacted/paginated `audit_logs`; technicians blocked)
- [x] Security boundary scans (`0` client/server leaks, `node:crypto` server-only, service-role strictly server-side, zero `dangerouslySetInnerHTML`)
- [ ] Optional DB-level hardening migration `0008_contact_part_requests_rls_hardening.sql` (documented in `DATABASE_AUDIT.md`, not yet created/applied)

### Week 7 — Testing and Submission (In Progress)
- [x] Vitest unit/component/hydration suite passing (25 files, 151 tests), plus `typecheck`, `lint`, and `next build` (45 routes)
- [x] Secure `/api/health` endpoint (`200`/`503`, `no-store`, zero secrets/internals)
- [x] GitHub Actions CI workflow (`.github/workflows/ci.yml`: typecheck, lint, Vitest, build, Playwright)
- [x] Playwright E2E suite passing locally (12/12 desktop & mobile tests covering public flows, overflow, auth gates, and role-separated dashboards)
- [x] Live `inspection-evidence` Storage RLS verification (6/6 passing)
- [x] Vercel project deployed (`https://repart-bd.vercel.app`) — push approved commit to sync
- [ ] Final academic metadata, screenshots, and submission polish

### Deferred Beyond Core SD3 Scope
- Live bKash / Nagad / SSLCommerz payment gateway APIs & webhooks (code & sandbox adapters present; real merchant creds + `payment_webhook_events` wiring pending)
- Automated Pathao / Steadfast / RedX / Paperfly courier APIs (code & sandbox adapters present; real merchant creds pending)
- External email (beyond Supabase Auth confirmation) and SMS notifications
- AI customer support assistant (Phase 9 — UI/KB live; Gemini/OpenAI error logging & live key verification pending)
- Seeded `device_models` catalog, automated buyback pricing, partner portal, and Bangla UI toggle

### Post-Release QA Fixes & Feature Queue (Mapped to Existing Phases)

#### Quick Bug Fixes & Polish (Phase 14 — QA & Stabilization)
- [ ] **Buyback form hidden-required crash (`SellElectronicsForm.tsx`):** Replace native `required` on hidden inactive steps (`faultDescription` etc.) with per-step JS validation + visible error banner and auto-focus.
- [ ] **AI Support silent fallback & layout shift (`provider.ts`, `SupportAssistantClient.tsx`):** Log non-OK Gemini/OpenAI HTTP errors server-side (currently silent when falling back to Verified KB), add conversational greeting / natural fallback, auto-scroll the chat thread, and prevent vertical jump when the loading indicator toggles.
- [ ] **BD phone validation copy (6 validation files):** Update error message/placeholder from `(e.g., 017XXXXXXXX)` to `(e.g., 013–019XXXXXXXX)` — regex `/^(?:\+?88)?01[3-9]\d{8}$/` already accepts all Bangladeshi operator prefixes (`013`–`019`).
- [ ] **Parts search brand & suggestions (`repository.ts`, `/parts`):** Live Supabase search already filters `name`, `sku`, and `short_description`, but does not yet match `brands.name` directly or offer search suggestions/fuzzy matching.
- [ ] **Header `min-w-0` safety (`SiteHeader.tsx`):** Keep mobile overflow verified down to `375px` and add `min-w-0` on the top status strip flex child.
- [ ] **Security / maintenance PRs:** Zod v4 upgrade (`GHSA-mrhx-c7xc-m3w5`), Turnstile frontend widget + CSP `script-src`, remove unused `ComingNextPanel.tsx` / `MilestoneRouteNotice.tsx`.

#### Auth & Account UX (Phase 2 / Phase 11)
- [ ] **Show/hide password eye icon** on `LoginForm.tsx` and `SignUpForm.tsx`.
- [ ] **Forgot password / password recovery flow** (`resetPasswordForEmail` + reset page).
- [ ] **Change password inside `/dashboard` Account Settings** (`supabase.auth.updateUser({ password })`).
- [ ] **Clearer login/signup error feedback** (note: generic "Invalid login credentials" is intentional for security so attackers cannot enumerate registered emails; keep it friendly and add clear inline field cues).
- [ ] **Post-signup auto-login:** Already redirects straight to `/dashboard` when Supabase returns an active session (`Confirm email` OFF); keep email confirmation enabled in production for security unless intentionally switched off.

#### Customer & Commerce Enhancements (Phase 6 / Phase 7 / Phase 11 / Phase 12)
- [ ] **Edit / withdraw buyback listing from `/dashboard`** (customer history *already* shows all statuses even after review; add edit/withdraw controls where business rules allow).
- [ ] **Printable / downloadable invoices** for completed orders and buyback sales.
- [ ] **Two-way customer ↔ admin messaging** (one-way message-to-admin already works via `/contact` and support escalation → `/admin/messages`).
- [ ] **bKash / Nagad QR code payment option** during checkout (Phase 12 extension).
- [ ] **Appearance settings:** Light / Dark / Custom theme mode in account settings.
- [ ] **Important announcement pop-up modal** (admin-configurable in CMS with dismiss/frequency cap so it does not annoy visitors randomly).

---

## 2. First-Admin Bootstrap Procedure (No Hardcoded Passwords)

Never embed a hardcoded admin password in source code or seed files. To create the first admin safely:
1. Sign up normally on `/auth/signup` (or create a user in Supabase Auth Dashboard).
2. Open the Supabase SQL Editor (privileged service access) and run:
```sql
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role
FROM auth.users
WHERE email = 'your-admin-email@example.com'
ON CONFLICT (user_id, role) DO NOTHING;
```
