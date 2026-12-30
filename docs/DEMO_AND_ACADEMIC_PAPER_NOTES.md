# RePart BD — Project Demonstration & Academic Paper Notes

> **Final Companion Documents (Batch 9):**
> - Complete 8–10 minute recording script: [FINAL_DEMO_SCRIPT.md](file:///c:/Users/Asus/OneDrive/Desktop/Documents/antigravity/repart/docs/FINAL_DEMO_SCRIPT.md)
> - Academic figure/table checklist & verified evidence log: [ACADEMIC_PAPER_FIGURE_TABLE_CHECKLIST.md](file:///c:/Users/Asus/OneDrive/Desktop/Documents/antigravity/repart/docs/ACADEMIC_PAPER_FIGURE_TABLE_CHECKLIST.md)

## 1. Stable Demo URLs & Recommended Walkthrough

> **Demo Environment Rule:** Run live demonstrations against **Staging** (`mgpzvnqutyhgoqpphwig`) with synthetic demo accounts and records only. Never show real customer phone numbers, personal addresses, or credentials.

| # | Area | Route | What to Highlight |
|---|---|---|---|
| 1 | Public Homepage | `/` | Editorial layout, live featured spare parts, circular ecosystem narrative, 6-step How It Works, floating AI support assistant |
| 2 | Categories & Discovery | `/categories` | Taxonomy navigation across Mobile, Laptop/Desktop, TV/Monitor, Appliances, and Other Electronics |
| 3 | Parts Catalog | `/parts` | Search across SKU/name/brand/compatibility, BDT price range, condition grade, pagination |
| 4 | Product Details | `/parts/[slug]` | Honest condition grade, technician test notes, known defects disclosure, `In stock` / `Low stock` / `Out of stock` availability badge |
| 5 | Shopping Cart | `/cart` | Slide-over & page cart synced with live stock validation |
| 6 | Secure Checkout | `/checkout` | Saved BD addresses, Dhaka/outside-Dhaka fee calculation, COD + manual MFS reference, idempotency token protection |
| 7 | Order Tracking & Invoice | `/orders/[id]` & `/orders/[id]/invoice` | Fulfillment & delivery visual timelines, payment status transparency, early-stage cancellation, printable invoice |
| 8 | Repair Booking | `/repairs` & `/repairs/[id]` | BD `013–019` phone validation, optional WhatsApp, unique `RPR-` reference, private photo upload, in-app status history |
| 9 | Customer Dashboard | `/dashboard` | Unified customer portal tabs (Overview, Orders & Refunds, Buybacks, Repairs, Part Requests, Messages, Addresses, Notifications, Profile) |
| 10 | Seller Portal | `/seller/apply` & `/seller` | Seller onboarding, draft product submission, inventory overview, auditable commission/payout ledger *(activates after migration 0013)* |
| 11 | Admin Console | `/admin` | Live KPI overview, Buybacks, Inspections (`/admin/inspections`), Repairs (`/admin/repairs`), Orders (`/admin/orders` with payment & fulfillment filters), Refunds, Partners (`/admin/partners` with repair workload), Sellers (`/admin/sellers`), CMS & Audit |
| 12 | Inventory Management | `/admin/inventory` | Searchable stock table, inline low-stock thresholds, confirmation dialog before atomic stock adjustments, immutable movement ledger |

### Recommended 5–7 Minute Demo Sequence
1. **Storefront & Discovery (60s):** `/` → `/categories` → `/parts` → open a product detail page (show Grade A/B/C/D/E disclosure and honest stock label).
2. **Checkout & Order Safety (90s):** Add item → `/checkout` (show saved address + Dhaka fee) → place COD order → show confirmation, order timeline, delivery timeline, and invoice eligibility.
3. **Repair Booking Flow (60s):** `/repairs` → submit synthetic booking → show `RPR-` reference → open `/admin/repairs` → assign technician, add internal vs. customer note → show customer tracking excludes internal notes.
4. **Inventory & Fulfillment Controls (60s):** `/admin/inventory` → adjust stock via confirmation modal (show immutable ledger entry) → `/admin/orders` (filter by payment & fulfillment status, Call/WhatsApp links, manual dispatch).
5. **Ecosystem & Governance (60s):** `/admin/partners` (repair workload), `/admin/sellers` (commission & payout ledger foundation), `/admin/cms` (announcements & audit logs), floating Support Assistant.

---

## 2. Technical Documentation Notes for the Academic Paper

### Project Overview
RePart BD (*RePartBD – Hardware Lab*) is a Bangladesh-focused circular electronics recovery, spare-parts marketplace, buyback, and repair booking web platform built on Next.js 15 App Router, TypeScript, Tailwind CSS, and Supabase (PostgreSQL, Auth, Row Level Security, Storage).

### Problem Statement
Consumers and small repair shops in Bangladesh face high electronic waste, unreliable used-part grading, fragmented repair booking via informal messaging, and poor transparency around buyback valuation and stock availability.

### Objectives
1. Provide a transparent, honestly graded spare-parts marketplace priced in BDT with explicit defect and test disclosures.
2. Digitise device buyback intake, bench inspection, quotation approval, and traceable component recovery.
3. Support end-to-end electronics repair booking with role-separated customer, technician, and administrator workflows.
4. Enforce strict stock integrity, atomic order placement, idempotency, and least-privilege access control at both the server and database layers.
5. Prepare clean integration boundaries for Bangladeshi MFS/card gateways (bKash, Nagad, SSLCommerz), couriers (Steadfast, Pathao), and multi-seller onboarding without faking live financial transfers.

### System Architecture
- **Presentation & Routing Layer:** Next.js 15.5.31 App Router (`src/app/`) combining Server Components for authenticated data loading and Client Components for interactive workflows.
- **Domain & Action Layer:** Typed Server Actions (`src/lib/*/actions.ts`) with Zod validation, rate limiting, audit logging, and notifications; API routes (`src/app/api/`) for health checks, payment callbacks/webhooks, and grounded AI support.
- **Data & Security Layer:** Supabase PostgreSQL with migrations `0001–0012` applied to both Staging and Production (and draft migration `0013` prepared for seller marketplace and delivery event extensions), RLS policies, column-level `SELECT` grants, `SECURITY DEFINER` RPCs, and private Storage buckets.

### Technology Stack
- **Frontend:** Next.js 15.5.31, React 19.1.0, TypeScript, Tailwind CSS, Framer Motion, Lucide Icons.
- **Backend / Database:** Supabase PostgreSQL, Supabase Auth (`@supabase/ssr`), Supabase Storage, Zod validation.
- **Testing & CI:** Vitest, Testing Library, Playwright (desktop & mobile Chromium), GitHub Actions CI, Vercel deployment.
- **Optional Integrations (Gracefully Gated):** Upstash Redis rate limiting, Cloudflare Turnstile bot protection, Gemini/OpenAI-compatible support provider, bKash, Nagad, SSLCommerz (card), Steadfast, Pathao.

### Database Design (Core Domains)
- **Identity & RBAC:** `profiles`, `user_roles` (`customer`, `technician`, `admin`), `addresses`.
- **Catalog & Inventory:** `product_categories`, `brands`, `products` (with `stock_qty`, `reserved_qty`, `min_stock_threshold`), `product_images`, `product_compatibility`, immutable `inventory_movements`.
- **Commerce & Logistics:** `carts`, `cart_items`, `orders` (with `idempotency_key`), `order_items`, `payments`, `payment_webhook_events`, `shipments`, `order_status_history`, `refunds`, `refund_items`.
- **Buyback & Recovery:** `buyback_requests`, `buyback_request_images`, `quotations`, `quotation_decisions`, `device_receipts`, `device_inspections`, `recovery_records`, `recovered_components`.
- **Repairs & Support:** `repair_jobs`, `repair_status_history`, `repair_photos`, `part_requests`, `contact_messages`, `conversation_threads`, `conversation_messages`, `notifications`, `partner_applications`, `audit_logs`, `site_settings`, `faqs`.
- **Draft Extension (`0013`, unapplied):** `shipment_events`, `seller_applications`, `seller_payouts`, additive `products.seller_id` / `approval_status`.

### User Roles & Security Model
- **Customer:** Manages own profile/addresses, places orders, cancels pending orders, requests eligible refunds, submits/tracks buybacks, repair bookings, part requests, and message threads. Cannot read internal notes (`diagnosis_notes`, `admin_notes`).
- **Technician:** Accesses operational queues and updates **only assigned repair bookings** across permitted bench statuses. Blocked from admin-only pricing, reassignment, payment verification, and CMS settings.
- **Administrator:** Full console oversight across orders, payments, refunds, inventory, repairs, partners, sellers (with `0013`), CMS, announcements, and audit logs.
- **Defense-in-Depth:** Server-side `getUser()` + `user_roles` checks, PostgreSQL RLS, column-level privileges (`REVOKE` + explicit safe `GRANT SELECT`), `SECURITY DEFINER` RPCs with pinned `search_path = public`, atomic `FOR UPDATE` locks, HMAC-SHA256 webhook verification with replay protection, and audit logs redacting raw internal notes/PII.

### Key Verified Workflows
1. **Order Placement & Stock Integrity:** `create_order_atomic()` validates per-item JSONB quantities before aggregation, handles concurrent `idempotency_key` conflicts via `ON CONFLICT DO NOTHING`, locks `products` rows in deterministic UUID order (`FOR UPDATE`), deducts stock, and writes `inventory_movements` in one transaction.
2. **Order Cancellation:** `cancel_order_atomic()` prevents duplicate stock restoration using row locking and an `inventory_movements` existence check.
3. **Repair Lifecycle:** `submit_repair_booking()` validates BD phone/WhatsApp and reference format, initializes `repair_status_history`, and isolates internal diagnosis notes from customers via column grants.

### Testing Methodology
- **Unit & Integration Tests (Vitest):** Validation schemas, RBAC boundaries, status state machines, refund/commission paisa math, hydration parity, SQL security contracts.
- **Staging SQL Rollback Tests:** Direct PostgreSQL RLS, privilege, overload, trigger, idempotency, and cross-user IDOR tests executed inside `BEGIN; ... ROLLBACK;` on Staging.
- **End-to-End Tests (Playwright):** Desktop and mobile Chromium coverage for health endpoint, layout overflow, floating support widget, guest route redirects, and authenticated role-separated flows.

### Honest Limitations & Future Work
- Live merchant credentials are required to activate automated bKash, Nagad, SSLCommerz card payments, Steadfast, and Pathao API booking/sync.
- Automated SMS, email, and WhatsApp outbound notifications are not live; updates currently appear in-app.
- Seller marketplace persistence (`seller_applications`, `seller_payouts`, `products.seller_id`) and `shipment_events` await approval and staging application of draft migration `0013`.
- Payout ledger entries record manual settlements only; automated bank/MFS disbursements are intentionally out of scope.
- Future work: multi-hub inventory locations, Bangla/English full localization pass, live courier webhooks, and expanded analytics.
