# RePart BD — Academic Paper Figure & Table Checklist

> **Academic Integrity Rules:**
> - **Never** fabricate analytics totals, user-survey data, latency benchmarks, or test passes.
> - Extract live figures directly from `/admin/analytics` CSV exports (or mark clearly as `[INSERT LIVE EXTRACTION ON <DATE>]`).
> - Clearly distinguish **automated unit/integration tests**, **local Playwright public runs**, **Staging SQL/authenticated tests**, and **manual smoke tests**.
> - Keep terminology identical to the RePart BD implementation (`condition_grade`, `RPR-`, `RPO-`, `create_order_atomic()`, `is_seller_owner()`, etc.).

---

## Part A — Proposed Figures (10)

| Placeholder | Proposed Title | What It Demonstrates | Source / Evidence in Repo | Artifact Type |
|---|---|---|---|---|
| **Figure 1** | RePart BD Layered System Architecture | Next.js App Router, Server Actions/API Routes, Supabase Auth/Storage/PostgreSQL, optional gated adapters (payments, couriers, AI support, rate limiting). | `src/app/`, `src/lib/`, `src/app/api/`, [DEMO_AND_ACADEMIC_PAPER_NOTES.md](file:///c:/Users/Asus/OneDrive/Desktop/Documents/antigravity/repart/docs/DEMO_AND_ACADEMIC_PAPER_NOTES.md) | Diagram (Mermaid / draw.io) |
| **Figure 2** | Application Module & Route Map | Separation of Public Storefront, Customer Dashboard (`/dashboard`), Seller Portal (`/seller`), Technician Operations, and Admin Console (`/admin`). | `src/app/`, `src/components/admin/AdminSidebarNav.tsx`, `src/lib/auth/redirects.ts` | Diagram |
| **Figure 3** | Core PostgreSQL Entity-Relationship Diagram (Migrations `0001–0013`) | Normalized relationships across Identity, Catalog/Inventory, Orders/Payments/Shipments, Buyback/Recovery, Repairs, Messaging, and Sellers. | `supabase/migrations/0001_initial_schema.sql` through `0013_seller_marketplace_and_delivery.sql` | ER Diagram |
| **Figure 4** | Atomic Customer Purchase & Checkout Flow | Client cart → server stock/price revalidation → `create_order_atomic()` row locking (`FOR UPDATE`) + idempotency key → order/invoice/inventory movement. | `src/components/orders/CheckoutClient.tsx`, `src/lib/orders/actions.ts`, `supabase/migrations/0012_repair_booking_enhancements.sql` | Sequence / Flowchart |
| **Figure 5** | Buyback Intake, Inspection & Component Recovery Workflow | Submission (`ownership_confirmed`) → receipt → `/admin/inspections` bench check → quotation decision → recovery record & inventory conversion. | `src/app/admin/(console)/inspections/`, `src/lib/buyback/actions.ts`, `src/lib/buyback/repair-actions.ts` | Flowchart |
| **Figure 6** | Repair Booking & Technician Scoping Workflow | Customer `/repairs` submission (`submit_repair_booking()` RPC) → `RPR-` tracking → admin assignment → technician bench updates (assigned jobs only) → `diagnosis_notes` isolation. | `src/app/repairs/`, `src/app/admin/(console)/repairs/`, `supabase/migrations/0012_repair_booking_enhancements.sql` | Flowchart |
| **Figure 7** | Order Payment & Delivery Lifecycle State Machine | Payment status separation (`pending`/`processing`/`paid`/`failed`/`refunded`), HMAC webhook claim-then-finalize replay guard, and shipment states (`pending` → `out_for_delivery` → `delivered`/`failed`/`returned`). | `src/app/api/payments/webhook/[provider]/route.ts`, `src/lib/domain/status.ts`, `src/components/orders/CustomerOrderDetailClient.tsx` | State Diagram |
| **Figure 8** | Defense-in-Depth Role-Based Access Control (RBAC) Overview | Guest (`anon`), Customer, Seller, Technician, and Admin gates across Next.js route guards, Server Actions, PostgreSQL RLS, column grants, and `SECURITY DEFINER` RPCs. | `supabase/migrations/0002_rls_and_storage.sql`, `0008_contact_part_requests_rls_hardening.sql`, `0012`, `0013` | Layered Diagram |
| **Figure 9** | Admin Analytics & Reporting Dashboard (`/admin/analytics`) | Real-data KPI cards (verified paid vs. pending revenue, orders, buybacks, repairs, inventory, recovery), trend bars, and safe CSV export controls. | Live capture of `/admin/analytics?range=30d` (sanitized data only) | Screenshot *(capture needed)* |
| **Figure 10** | Multi-Seller Onboarding, Approval & Commission Workflow | `/seller/apply` (`submit_seller_application()` RPC) → Admin review (`/admin/sellers`) → draft product submission → `is_seller_owner()` RLS read → Admin approval/publish → paisa-exact payout ledger. | `src/app/seller/`, `src/app/admin/(console)/sellers/`, `src/lib/sellers/commission.ts`, `0013_seller_marketplace_and_delivery.sql` | Flowchart / Swimlane |

---

## Part B — Proposed Tables (8)

| Placeholder | Proposed Title | What It Demonstrates | Source / Evidence in Repo | Artifact Type |
|---|---|---|---|---|
| **Table 1** | Technology Stack & Optional Integrations | Exact framework/library versions and honestly gated external integrations (Upstash, Turnstile, Gemini/OpenAI-compatible AI, bKash, Nagad, SSLCommerz, Steadfast, Pathao). | `package.json`, `src/lib/payments/`, `src/lib/couriers/`, `src/lib/server/rate-limit.ts` | Structured Table |
| **Table 2** | Functional Requirements & Implementation Status | Mapping of implemented modules (Storefront, Categories, Wishlist lite, Recommendations lite, Checkout, Buybacks, Repairs, Inventory, Sellers, Analytics, PWA manifest) vs. *Future Work* (Coupons, Loyalty, Reviews DB, Outbound SMS/Email, Live Merchant Keys). | Repo routes + [DEMO_AND_ACADEMIC_PAPER_NOTES.md](file:///c:/Users/Asus/OneDrive/Desktop/Documents/antigravity/repart/docs/DEMO_AND_ACADEMIC_PAPER_NOTES.md) | Status Matrix |
| **Table 3** | User Roles & Least-Privilege Permissions | Side-by-side matrix for `anon`, `customer`, approved `seller`, `technician`, `admin`, and `service_role` across tables, RPCs, and protected routes. | `supabase/migrations/0002`, `0008`, `0011`, `0012`, `0013`, `src/lib/auth/` | Permission Matrix |
| **Table 4** | Core Database Entities & Purposes | All active tables grouped by domain (`profiles`, `products`, `inventory_movements`, `orders`, `payments`, `payment_webhook_events`, `shipments`, `shipment_events`, `buyback_requests`, `repair_jobs`, `seller_applications`, `seller_payouts`, `audit_logs`, etc.). | `supabase/migrations/0001–0013` | Schema Summary |
| **Table 5** | Security Controls & Mitigations | Threat → Control mapping: IDOR, forged status/notes, `anon` `/parts` RLS leak (`is_seller_owner()` fix caught on Staging!), webhook replay/tampering, spreadsheet CSV formula injection (`= + - @`), overselling/race conditions, PII redaction in audit logs & analytics. | `src/lib/server/rate-limit.ts`, `src/app/api/payments/webhook/[provider]/route.ts`, `src/lib/admin/analytics.ts`, `supabase/staging_tests/` | Security Table |
| **Table 6** | Verification Strategy & Actual Test Results | Honest breakdown separating automated Vitest, static checks, build, local Playwright, Staging SQL rollback verification, and manual smoke tests (see verified baseline below). | Terminal outputs & `supabase/staging_tests/03_*.sql`, `04_*.sql` | Results Table |
| **Table 7** | Feature Coverage & External Readiness | Core v1 (implemented & deployed) vs. integration-ready (awaiting merchant credentials) vs. deferred Phase II scope. | `src/lib/payments/providers/`, `src/lib/couriers/providers/`, `src/app/manifest.ts` | Coverage Summary |
| **Table 8** | Demonstration Dataset Summary | Counts extracted from live `/admin/analytics` CSV exports on recording day (zero fabricated values). | `/api/admin/analytics/export?dataset=*&range=all` → `[INSERT ACTUAL EXPORT VALUES HERE]` | Data Extraction *(capture needed)* |

---

## Verified Test & Release Evidence (Batch 9 on top of Commit `aa53c13`)

- **Migrations:** `0001–0013` applied and verified on **both** Staging (`mgpzvnqutyhgoqpphwig`) and Production (including Staging-caught `anon` `/parts` RLS bug fixed via `public.is_seller_owner(UUID)` + `TO authenticated`). Batch 9 added **zero** migrations.
- **`npx next typegen`:** PASS
- **TypeScript (`tsc --noEmit`):** PASS
- **ESLint (`next lint`):** PASS (`No ESLint warnings or errors`)
- **Vitest (`vitest run`):** PASS — `42/42` test files, `248/248` tests
- **Next.js production build (`next@15.5.31`):** PASS (emits `/admin/analytics`, `/api/admin/analytics/export`, `/api/catalog/wishlist-items`, `/manifest.webmanifest`)
- **Local Playwright (`PW_CHANNEL=chrome npm run test:e2e`):** `8 passed, 0 failed, 6 skipped` — **Do NOT report the 6 skipped local credentialed tests as passed locally.**
- **Credentialed Playwright tests:** Executed separately against Staging (`mgpzvnqutyhgoqpphwig`) previously when Staging env vars & test accounts were configured; Batch 5.2 SQL (`03_migration_0012_verification.sql`) and Batch 7/8 SQL (`04_migration_0013_verification.sql`) both returned `Success. No rows returned` on Staging (unconditional `ROLLBACK`).
- **Analytics Totals:** `[EXTRACT FROM /admin/analytics CSV EXPORT — DO NOT ESTIMATE]`
- **Physical E-Waste Mass (kg) / CO₂ Saved:** *Not tracked in current PostgreSQL schema — state explicitly as a limitation / future enhancement.*
