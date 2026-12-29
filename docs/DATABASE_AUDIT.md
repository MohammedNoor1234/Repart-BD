# RePart BD — Database Schema Correctness Audit

**Scope Audited:**
1. Project Requirements ([`README.md`](../README.md), [`docs/SRS_AND_ROADMAP.md`](./SRS_AND_ROADMAP.md), [`docs/ARCHITECTURE.md`](./ARCHITECTURE.md))
2. SQL Migrations ([`0001_initial_schema.sql`](../supabase/migrations/0001_initial_schema.sql), [`0002_rls_and_storage.sql`](../supabase/migrations/0002_rls_and_storage.sql), [`0003_atomic_rpc_and_bootstrap.sql`](../supabase/migrations/0003_atomic_rpc_and_bootstrap.sql))
3. Modular DBML ([`docs/ERD_MODULAR.dbml`](./ERD_MODULAR.dbml))
4. Short Table Guide ([`docs/DATABASE_TABLE_GUIDE.md`](./DATABASE_TABLE_GUIDE.md))
5. Exported ER Diagrams ([`docs/diagrams/`](./diagrams/) — `00_module_overview` through `06_admin_and_website_management` and [`docs/ERD_MODULAR.md`](./ERD_MODULAR.md))

**Audit Method:** Automated cross-check of SQL DDL against DBML, Table Guide, and SVGs, plus manual schema, constraint, RLS, and workflow inspection. **No schema, migration, diagram, or application files were modified during this audit.** *(Note: Migrations have not yet been executed against a live Supabase PostgreSQL instance.)*

---

## 1. Checklist Verification Against Audit Questions

| Audit Question | Result | Findings |
| --- | --- | --- |
| Every SQL table in DBML & ER diagrams? | **Yes (38/38)** | All 37 `public` tables + `auth.users` match across SQL, `ERD_MODULAR.dbml`, `DATABASE_TABLE_GUIDE.md`, and all 7 SVGs/PNGs. |
| All PKs and FKs correct? | **Yes (60/60)** | All 38 PKs, all columns, and all 60 explicit FKs (`ON DELETE` rules & nullability) match `0001_initial_schema.sql` with 0 missing or extra columns/refs. |
| Relationships & cardinalities accurate? | **Yes in SQL/DBML; minor label count bug in Overview** | DBML `Ref:` operators (`-` vs `>`) and module SVGs match SQL constraints. However, `00_module_overview.svg`, `ERD_MODULAR.md`, and `DATABASE_TABLE_GUIDE.md` misstate some cross-module FK summary counts (detailed in Section D). |
| Any important relationships missing? | **Yes** | Missing FK/constraints on `shipments` (no XOR check or `refund_id` link), `quotation_decisions` (no composite FK to guarantee matching `buyback_request_id`), and `recovery_records` (no DB check against `buyback_requests.status`). |
| Any required business entities missing? | **Minor** | No `refund_status_history` table (unlike buybacks and orders) and no `saved_views` / `wishlist` table mentioned in Week 2 roadmap. |
| Returns/refunds workflow represented correctly? | **Partial** | `refunds` + `refund_items` model partial/item returns well, but `refund_items` lacks an RLS `INSERT` policy, lacks `UNIQUE(refund_id, order_item_id)`, lacks quantity-cap validation against `order_items.quantity`, and `refunds.eligible_max_bdt` can be client-supplied. |
| Buyback quotations & decisions represented correctly? | **Partial** | `stage` (`initial`/`final`), `status`, and `1:0..1` `quotation_decisions` exist, but SQL does not prevent multiple active `pending` final quotations or decisions on expired/initial quotes. |
| Can rejected buyback devices be prevented from entering inventory? | **No (App-only, NOT enforced in DB)** | `recovery_records.purchase_verified = TRUE` is only a self-asserted boolean `CHECK`. PostgreSQL does **not** verify `buyback_requests.status IN ('paid', 'recovered')` before allowing rows in `recovery_records`, `products.source_buyback_id`, or `inventory_movements.source_buyback_id`. |
| Can recovered components be linked to source devices? | **Yes (Dual Path)** | Linked via `recovered_components -> recovery_records -> buyback_requests` and via `products.source_buyback_id` / `inventory_movements.source_buyback_id` (though `products.source_buyback_id` only holds one source device per SKU). |
| Orders, payments, shipments & inventory represented correctly? | **Partial** | Core snapshot design and `create_order_atomic` / `adjust_inventory_atomic` are strong, but `create_order_atomic` omits `p_manual_reference` for bKash/Nagad/bank, trusts `p_delivery_fee_bdt`, and `orders` allows direct client `INSERT` via RLS. |
| Customer & admin relationships properly represented? | **Yes (with minor gaps)** | `auth.users` ↔ `profiles` (`1:1`), separate `user_roles` (`RBAC`), and `is_staff()` / `is_admin()` helpers are clean; however, `account_status = 'suspended'` is not enforced in RLS or RPCs. |

---

## A. Confirmed Correct Elements

1. **100% Schema-to-Documentation Parity (Tables, Columns, Keys):** Every one of the **37 `public` tables + `auth.users`** (38 entities), all **14 custom enums**, and all **60 explicit foreign keys** in `0001_initial_schema.sql` appear accurately in `docs/ERD_MODULAR.dbml`, `docs/DATABASE_TABLE_GUIDE.md`, and the 7 exported ER diagrams (`00`–`06`).
2. **Financial & Grading Integrity:** All monetary amounts use `NUMERIC(12, 2)` with `>= 0` `CHECK` constraints, and `products` / `recovered_components` strictly separate `condition_grade` (`A`–`E`) from `test_status`.
3. **Historical Immutability on Orders:** `orders` (`shipping_address_snapshot`, `policy_snapshot`) and `order_items` (`sku_snapshot`, `name_snapshot`, `condition_grade_snapshot`, `test_status_snapshot`, `unit_price_bdt`, `line_total_bdt`) prevent catalog edits from altering historical orders.
4. **Role & Inspection Isolation:** Roles live in `user_roles` (not `profiles`), and `device_inspections` (containing `restricted_device_identifier`), `device_receipts`, `recovery_records`, `recovered_components`, and `inventory_movements` are locked to `is_staff()` via RLS in `0002_rls_and_storage.sql`.
5. **Concurrency-Safe Stock Deduction:** `create_order_atomic` uses `SELECT ... FOR UPDATE` on `products`, verifies `status = 'published'` and `stock_qty >= qty`, and writes `inventory_movements` in the same transaction.

---

## B. Missing Requirements

1. **DB-Level Enforcement of Purchase-Verified Recovery:** No trigger/constraint prevents `recovery_records` or `inventory_movements` from referencing a `buyback_requests` row whose `status` is `'offer_rejected'` or `'returned'`.
2. **Customer Submission of Manual MFS Payment References:** `create_order_atomic` has no `p_manual_reference` parameter, and `payments` RLS only allows `is_staff()` to insert/update, leaving customers no SQL/RLS path to submit bKash/Nagad/bank transaction IDs at checkout.
3. **Refund Line-Item Insertion Path & Status History:** `refund_items` has no `INSERT` RLS policy in `0002_rls_and_storage.sql` (neither customer nor staff via non-service client), and there is no `refund_status_history` table (unlike `buyback_status_history` and `order_status_history`).
4. **Guest Buyback Tracking Lookup:** `buyback_requests.tracking_token_hash` exists, but RLS requires `user_id = auth.uid()` and no RPC/lookup mechanism exists for token-based tracking.
5. **First-Admin Bootstrap SQL & Saved Views:** `0003_atomic_rpc_and_bootstrap.sql` omits any admin bootstrap routine despite its filename, and Week 2 roadmap's `"saved views"` in `/dashboard` has no backing table.
6. **Bangla Localization Columns for Catalog/CMS:** `profiles.preferred_locale` supports `'bn'`, but catalog/CMS tables (`products`, `product_categories`, `faqs`, `content_pages`) store English-only text columns.

---

## C. Potential Database Design Problems

1. **Critical — Direct Client `INSERT` Bypass on `orders`, `buyback_requests`, `buyback_status_history`, and `refunds` (`0002_rls_and_storage.sql`):**
   - `orders` allows `INSERT WITH CHECK (user_id = auth.uid())`, letting an authenticated user bypass `create_order_atomic` and insert forged totals (`total_bdt = 0`) or arbitrary `status` (`'delivered'`).
   - `buyback_requests` `INSERT` does not require `status = 'submitted'`.
   - `buyback_status_history` `INSERT` lets owners insert arbitrary status transitions.
   - `refunds` `INSERT` lets users supply `eligible_max_bdt` and `status` directly (e.g., inflating `eligible_max_bdt` or inserting `status = 'approved'`).
2. **Critical — Client-Controlled Delivery Fee in `create_order_atomic` (`0003_atomic_rpc_and_bootstrap.sql`):** `p_delivery_fee_bdt` is trusted from the caller rather than computed/validated server-side from `site_settings` (`shipping_rules`). Also `create_order_atomic` does not clear `cart_items` on checkout.
3. **Critical — Unenforced `recovery_records` Eligibility:** `CHECK (purchase_verified = TRUE)` does not cross-check `buyback_requests.status IN ('paid', 'recovered')`.
4. **Data Integrity — `quotation_decisions` Transitive Dependency:** `quotation_decisions` stores both `quotation_id` and `buyback_request_id` without a composite FK `(quotation_id, buyback_request_id) REFERENCES quotations(id, buyback_request_id)`, allowing mismatched IDs, and nothing restricts multiple `'pending'` final quotations per buyback.
5. **Data Integrity — `shipments` Missing XOR Constraint & Refund Link:** Unlike `payments`, `shipments` lacks a `CHECK` ensuring `order_id` vs `buyback_request_id` matches `shippable_type` cleanly, and return shipments for refunds are tracked via a bare `refunds.return_tracking_number` string rather than `shipments`.
6. **Data Integrity — Missing Uniqueness Constraints:**
   - `refund_items` lacks `UNIQUE (refund_id, order_item_id)` and a check capping returned quantity to `order_items.quantity`.
   - `addresses(user_id)` lacks a partial unique index for `is_default = TRUE`.
   - `product_images(product_id)` lacks a partial unique index for `is_primary = TRUE`.
7. **Unused / Unenforced Columns:** `products.reserved_qty` is never updated by `create_order_atomic`; `profiles.account_status = 'suspended'` is never checked in RLS or RPCs; `products.source_buyback_id` can only reference one buyback device even if multiple buybacks restock the same SKU.

---

## D. Differences Between Original Requirements, Code, and Documentation

1. **Table Count Discrepancy in Docs:** [`docs/SRS_AND_ROADMAP.md`](./SRS_AND_ROADMAP.md) states `"35 tables across 3 SQL migrations"`, whereas `0001_initial_schema.sql` actually has **37 `public` tables** (`+ auth.users` = 38 entities).
2. **Cross-Module FK Summary Counts in Modular Diagrams/Guide:**
   - The **actual** cross-module FK count in `0001_initial_schema.sql` (and listed in `ERD_MODULAR.md`'s bottom reference table) is **34 cross-module FKs** (26 intra-module FKs, total 60).
   - [`docs/DATABASE_TABLE_GUIDE.md`](./DATABASE_TABLE_GUIDE.md) line 9 incorrectly summarizes `"35 intra-module, 25 cross-module"`.
   - [`00_module_overview.svg`](./diagrams/00_module_overview.svg) and [`docs/ERD_MODULAR.md`](./ERD_MODULAR.md) overview diagram mislabel two arrow totals:
     - `Mod 1 <-> Mod 2` says `profiles (10 FKs)` — actual count is **7 FKs**.
     - `Mod 2 <-> Mod 3` says `brands/recovery (6 FKs)` in the SVG and `brands & source_buyback (4)` in Markdown — actual count is **5 FKs** (`3` from Mod 3 → Mod 2 + `2` from Mod 2 → Mod 3).
3. **`site_settings` Brand JSON Key Mismatch:** `supabase/seed.sql` uses `snake_case` keys (`supporting_message`, `hub_address`), while `src/lib/data/repository.ts` reads `camelCase` (`supportingMessage`, `hubAddress`).
4. **State Machine Enforcement:** `src/lib/domain/status.ts` enforces strict buyback and order state transitions in TypeScript, but PostgreSQL has no triggers/RPCs enforcing those state transitions yet.

---

## Proposed Fixes (Awaiting Your Approval — Nothing Modified Yet)

Before applying any changes, please confirm which of the following you want me to implement:

1. **New SQL Migration (`0004_security_and_integrity_fixes.sql`)** to fix the critical database & RLS issues:
   - Remove direct client `INSERT` on `orders` (force `create_order_atomic`) and constrain initial `status` on `buyback_requests` (`'submitted'`) and `refunds` (`'requested'`).
   - Add a `BEFORE INSERT` trigger on `recovery_records` verifying `buyback_requests.status IN ('paid', 'recovered')`.
   - Add `INSERT` policy / RPC for `refund_items`, `UNIQUE (refund_id, order_item_id)`, `shipments` XOR `CHECK`, composite FK on `quotation_decisions`, and partial unique indexes for `addresses.is_default` & `product_images.is_primary`.
   - Update `create_order_atomic` to support `p_manual_reference`, validate/compute shipping fees from `site_settings`, and enforce `account_status = 'active'`.
2. **Documentation Count Sync:** Update the overview arrow counts (`7 FKs`, `5 FKs` / `3+2`) in `docs/diagrams/00_module_overview.*` (re-exporting PNG/PDF), `docs/ERD_MODULAR.md`, and the `"26 intra-module, 34 cross-module"` summary line in `docs/DATABASE_TABLE_GUIDE.md`.


---

## Addendum — Live Migration & Security Verification Status (2026-12-28)

> Historical audit findings above reflect the initial pre-deployment review of migrations `0001`–`0003` and are intentionally preserved unchanged.

Current live Supabase verification status across all seven migrations (`0001`–`0007`):

- **Migrations Applied Live:** `0001_initial_schema.sql`, `0002_rls_and_storage.sql`, `0003_atomic_rpc_and_bootstrap.sql`, `0004_security_and_integrity_fixes.sql`, `0005_partner_rls_hardening.sql`, `0006_products_inventory_hardening.sql`, `0007_orders_cancellation_refunds_hardening.sql`.
- **Anonymous RPC Lockdown (verified read-only):** `adjust_inventory_atomic`, `promote_recovered_component_to_inventory`, `create_order_atomic`, and `cancel_order_atomic` all reject `anon` execution with `42501 permission denied`.
- **Migration `0005` (Partner RLS & Internal Notes):** `23/23` live security checks passed (guest/customer pending inserts allowed; forged `approved`/`reviewed_by`/`admin_notes` blocked; customer reads of internal notes and `reviewed_by` blocked; staff review, audit logs, and notifications working).
- **Migration `0006` (Products, Inventory & Storage):** `14/14` live DB/Storage checks passed (`adjust_inventory_atomic` validation, `promote_recovered_component_to_inventory` permissions, staff-only `product-images` UPDATE policy; manual browser verification completed).
- **Migration `0007` (Orders, Cancellation & Refunds):** `10/10` live `cancel_order_atomic()` checks passed (owner cancel restores stock once, duplicate cancel blocked, cross-user cancel blocked, unpaid refund blocked).
- **Still Pending Verification:** Direct end-to-end test of `trg_refund_requires_paid_payment` (`0007`) on a `paid` order transitioning through refund approval, plus full authenticated browser walkthrough on the deployed production URL.

---

## Addendum — Phase 11 Support, Part Requests & CMS Reuse (2026-12-28)

> No new database tables or migrations were created or applied for Phase 11. Migrations `0001`–`0007` remain unchanged.

- **Tables Reused:** `public.contact_messages`, `public.part_requests`, `public.faqs`, `public.content_pages`, `public.site_settings` (`brand`, `shipping_rules`), and `public.audit_logs`.
- **Application-Level Controls Active:**
  - `submitContactMessageAction` and `submitPartRequestAction` omit `.select()` for guest RLS compatibility, derive `user_id` strictly from the verified server session, and force initial `status` (`'new'` / `'submitted'`) and `admin_notes = ''`.
  - `getCustomerPartRequests` uses an explicit column allowlist that omits `admin_notes`.
  - `getAdminCmsData` and all six CMS Server Actions enforce `auth.isAdmin === true` (blocking `technician` and `customer` roles), keep `audit_logs` on the user-scoped client so PostgreSQL `public.is_admin()` stays enforced, and redact sensitive JSON keys via `sanitizeAuditJson()`.
- **Optional Future DB Hardening (`0008_contact_part_requests_rls_hardening.sql` — Not Created / Not Applied):**
  - Mirroring `0005_partner_rls_hardening.sql`, direct PostgREST `INSERT` policies on `contact_messages` and `part_requests` do not yet enforce default `status` / empty `admin_notes` at the database level, and `part_requests` does not yet revoke column-level `SELECT` on `admin_notes` from owning customers. Consider adding and reviewing migration `0008` in a dedicated step if direct client-key PostgREST hardening is required before commercial launch.
- **Public Route Sync Note:** `faqs` and `site_settings` (`brand`, `shipping_rules`) drive live storefront/checkout pages; `content_pages` records are editable in `/admin/cms` as safe escaped plain text, while `/about`, `/how-it-works`, and policy routes currently retain static editorial templates until wired.

---

## Addendum — Migration `0008` Drafted for Contact Messages & Part Requests (2026-12-29)

> **Status: DRAFTED LOCALLY — NOT APPLIED TO PRODUCTION.** Existing migrations `0001`–`0007` were not modified.

### Reproduced Vulnerabilities (Direct PostgREST Against Live DB — Zero Residue)

Using isolated ephemeral accounts (deleted after verification; final row counts `contact_messages=0`, `part_requests=0`):

1. **Finding 1 (`contact_messages` forged `INSERT`):** Direct `anon` PostgREST `INSERT` persisted `status = 'replied'` and `admin_notes = 'FORGED_CM_NOTE_...'`.
2. **Finding 2 (`part_requests` forged `INSERT`):** Direct `anon` (and authenticated customer) PostgREST `INSERT` persisted `status = 'fulfilled'` and `admin_notes = 'FORGED_PR_NOTE_...'` / `'CUST_FORGED'`.
3. **Finding 3 (`part_requests` `admin_notes` read):** Owning customer PostgREST `SELECT id, admin_notes` and `SELECT *` both exposed `admin_notes = 'SECRET_INTERNAL_NOTE_...'`.
4. **Confirmed Safe Baseline:** Pure unauthenticated `anon` `SELECT` returned `0` rows on both `contact_messages` and `part_requests` under existing RLS.

### Why Both RLS & Column-Level Grants Are Required

In PostgreSQL, **table-level grants combine additively with column-level grants**. Because Supabase default schema grants confer table-level `SELECT`, `INSERT`, `UPDATE`, and `DELETE` on `public` tables to `anon` and `authenticated`, adding column-level `GRANT`s alone does not restrict access. Every privilege must be revoked at table level first (`REVOKE ALL PRIVILEGES ... FROM PUBLIC, anon, authenticated`), then explicitly re-granted on safe columns only.

### Proposed Fix — `supabase/migrations/0008_contact_part_requests_rls_hardening.sql`

- **`public.contact_messages`:**
  - Hardens `"Public submit contact messages"` (`INSERT`) to enforce `status = 'new' AND (admin_notes IS NULL OR admin_notes = '')`.
  - Revokes all table-level privileges from `PUBLIC`, `anon`, `authenticated`.
  - Grants `INSERT (name, email, phone, subject, message)` to `anon, authenticated` (`id`, `status`, `admin_notes`, `created_at` omitted so DB defaults apply).
  - Grants `SELECT (id, name, email, phone, subject, message, status, created_at)` and `UPDATE (status)` to `authenticated` only (still gated by `public.is_staff()` RLS). `anon` has zero `SELECT`/`UPDATE`/`DELETE`; `admin_notes` is inaccessible to `PUBLIC`, `anon`, and `authenticated`.
- **`public.part_requests`:**
  - Hardens `"Anyone authenticated or public route creates part requests"` (`INSERT`) to enforce `(user_id IS NULL OR user_id = auth.uid()) AND status = 'submitted' AND (admin_notes IS NULL OR admin_notes = '')`.
  - Revokes all table-level privileges from `PUBLIC`, `anon`, `authenticated`.
  - Grants `INSERT (user_id, part_name, category_name, brand_model, specification, quantity, max_budget_bdt, notes, contact_name, contact_phone, contact_email)` to `anon, authenticated` (`status` and `admin_notes` omitted so DB defaults apply).
  - Grants `SELECT (id, user_id, part_name, category_name, brand_model, specification, quantity, max_budget_bdt, notes, contact_name, contact_phone, contact_email, status, created_at, updated_at)` and `UPDATE (status)` to `authenticated` only (gated by owner/`public.is_staff()` RLS). `admin_notes` is strictly revoked (blocks both explicit `SELECT admin_notes` and `SELECT *`). `anon` has zero `SELECT`/`UPDATE`/`DELETE`.
- **Application Sync (`src/lib/support/{actions,queries}.ts`):**
  - `submitContactMessageAction` and `submitPartRequestAction` now omit `status`, `admin_notes`, and `.select()` on `.insert()` so PostgreSQL defaults apply cleanly under `0008` (and remain compatible before `0008` is applied).
  - `getAdminContactMessages`, `getAdminPartRequests`, `updateContactMessageAction`, and `updatePartRequestAction` now read/update via `createAdminSupabaseClient()` (`service_role`) strictly **after** `getVerifiedStaffContext()` (matching migration `0005` partner workflows).
  - `getCustomerPartRequests` stays on the user-scoped client with the customer-safe column allowlist omitting `admin_notes`.
  - `src/lib/admin/overview.ts` continues to select only `id` (permitted for staff under `0008`).

### Verification Status

- **Live DB Status:** **NOT APPLIED** (awaiting explicit user approval to run `0008_contact_part_requests_rls_hardening.sql` in Supabase SQL Editor).
- **Therefore, Findings 1–3 Status:** Reproducible on current live DB until `0008` is applied; **closed in code & ready to close at DB level** once `0008` is executed and re-verified with the direct PostgREST suite.
- **SQL Inspection Queries (Run in Supabase SQL Editor Before & After Applying `0008`):**
  ```sql
  SELECT grantee, table_name, privilege_type
  FROM information_schema.role_table_grants
  WHERE table_schema = 'public'
    AND table_name IN ('contact_messages', 'part_requests')
  ORDER BY table_name, grantee, privilege_type;

  SELECT grantee, table_name, column_name, privilege_type
  FROM information_schema.column_privileges
  WHERE table_schema = 'public'
    AND table_name IN ('contact_messages', 'part_requests')
    AND column_name IN ('status', 'admin_notes')
  ORDER BY table_name, column_name, grantee, privilege_type;
  ```
