# RePart BD — Database Schema Documentation

This document explains the PostgreSQL database design of **RePart BD** in clear academic language, based strictly on the SQL migration files in [`supabase/migrations/`](../supabase/migrations/):

- [`0001_initial_schema.sql`](../supabase/migrations/0001_initial_schema.sql) — 14 enum types, **37 normalized tables**, indexes, and triggers.
- [`0002_rls_and_storage.sql`](../supabase/migrations/0002_rls_and_storage.sql) — Role helper functions, Row Level Security (RLS) policies on all 37 tables, and 3 Supabase Storage buckets.
- [`0003_atomic_rpc_and_bootstrap.sql`](../supabase/migrations/0003_atomic_rpc_and_bootstrap.sql) — Atomic PL/pgSQL functions (`adjust_inventory_atomic` and `create_order_atomic`).

> **Note:** At the time this documentation was generated, the migrations exist in the repository as SQL source files and have not yet been verified against a live deployed Supabase database instance.

---

## 1. High-Level Database Design Principles

1. **Third Normal Form (3NF) with Controlled Historical Snapshots:** Core entities (users, categories, brands, products, orders, buyback requests) are normalized to eliminate duplicate updates. However, transaction tables such as `order_items` and `orders` intentionally store immutable snapshots (`unit_price_bdt`, `sku_snapshot`, `name_snapshot`, `condition_grade_snapshot`, `test_status_snapshot`, `shipping_address_snapshot`, `policy_snapshot`) so that later catalog price or address edits never rewrite past invoices.
2. **Exact Monetary Precision (`NUMERIC(12, 2)`):** All Bangladeshi Taka (BDT) financial columns use fixed-point `NUMERIC(12, 2)` instead of floating-point types to prevent rounding errors.
3. **Separation of Condition Grade and Test Status:** Products and recovered components store `condition_grade` (`A`–`E`) separately from `test_status` (`tested_working`, `partially_tested`, `untested`, `failed_donor`, `recycling_only`) to prevent misleading claims.
4. **Data Protection & Least Privilege:** Sensitive operational records (such as `device_inspections.restricted_device_identifier` for serial/IMEI verification) are isolated in staff-only tables protected by PostgreSQL Row Level Security.

---

## 2. Custom Enum Types (14 Types)

| Enum Type | Allowed Values | Purpose |
| --- | --- | --- |
| `app_role` | `customer`, `technician`, `admin` | Role-based access control |
| `condition_grade` | `A`, `B`, `C`, `D`, `E` | Physical/resale grade of parts |
| `test_status` | `tested_working`, `partially_tested`, `untested`, `failed_donor`, `recycling_only` | Honest testing state |
| `product_status` | `draft`, `published`, `archived` | Catalog visibility lifecycle |
| `buyback_status` | `submitted`, `under_review`, `initial_quoted`, `awaiting_shipment`, `in_transit_to_hub`, `received`, `inspecting`, `final_offered`, `offer_accepted`, `offer_rejected`, `payment_processing`, `paid`, `return_in_progress`, `returned`, `recovered`, `closed`, `cancelled` | Buyback workflow state machine |
| `quotation_stage` | `initial`, `final` | Distinguishes pre-inspection estimate from post-inspection offer |
| `quotation_status` | `pending`, `accepted`, `rejected`, `expired`, `superseded` | Lifecycle of an individual quotation |
| `pickup_preference` | `pickup`, `dropoff`, `courier` | Device collection or receipt channel |
| `order_status` | `pending_confirmation`, `confirmed`, `processing`, `shipped`, `delivered`, `cancelled`, `return_requested`, `returned`, `refund_pending`, `refunded` | Order lifecycle state machine |
| `payment_method` | `cash_on_delivery`, `manual_bkash`, `manual_nagad`, `manual_bank_transfer`, `cash_pickup` | Supported manual & COD methods |
| `payment_status` | `pending`, `processing`, `paid`, `failed`, `cancelled` | Payment verification state |
| `shipping_responsibility` | `business`, `customer`, `shared` | Tracks who bears courier costs |
| `refund_status` | `requested`, `under_review`, `approved`, `rejected`, `return_in_progress`, `refund_processing`, `refunded`, `closed` | Refund review lifecycle |
| `inventory_movement_type` | `recovery_in`, `manual_adjustment`, `order_deduction`, `order_restore`, `return_restock`, `damaged_writeoff` | Inventory ledger audit reasons |

---

## 3. Detailed Table Reference (By Logical Group)

### Group 1: User and Authentication Management

#### `auth.users` *(Supabase Managed Table)*
- **Purpose:** Stores core authentication credentials and user identities managed by Supabase Auth.
- **Relationship:** One-to-one (`1:1`) parent of `public.profiles`. Trigger `on_auth_user_created` calls `public.handle_new_user()` to automatically create a matching `profiles` row and default `'customer'` role in `user_roles`.

#### `profiles`
- **Purpose:** Stores application-level user metadata (name, phone, email, preferred language, account status).
- **Primary Key:** `id` (`UUID`, also a foreign key referencing `auth.users(id)` with `ON DELETE CASCADE`).
- **Key Constraints:** `preferred_locale IN ('en', 'bn')`, `account_status IN ('active', 'suspended')`.
- **Relationships:**
  - `1:1` with `auth.users`.
  - `1:N` parent to `user_roles`, `addresses`, `orders`, `notifications`, `buyback_requests`, `part_requests`, `partner_applications`, `refunds`, and staff-action columns (`assigned_by`, `created_by`, `decided_by`, `changed_by`, `received_by`, `inspector_id`, `performed_by`, `verified_by`, `updated_by`, `reviewed_by`, `actor_id`).
  - `1:0..1` parent to `carts`.

#### `user_roles`
- **Purpose:** Assigns one or more system roles (`customer`, `technician`, `admin`) to a user without storing roles directly on `profiles`.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `user_id` -> `profiles(id)` (`NOT NULL`, `ON DELETE CASCADE`)
  - `assigned_by` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL`)
- **Key Constraints:** `UNIQUE (user_id, role)` prevents assigning the same role twice to the same user.

#### `addresses`
- **Purpose:** Stores saved Bangladeshi delivery/collection addresses (`division`, `district`, `area`, `street_address`, `postal_code`).
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:** `user_id` -> `profiles(id)` (`NOT NULL`, `ON DELETE CASCADE`).
- **Cardinality:** `N:1` with `profiles` (one customer can save multiple addresses).

---

### Group 2: Device Buyback and Quotations

#### `device_categories`
- **Purpose:** Classifies electronic devices accepted for buyback (e.g., Smartphones, Laptops, Monitors).
- **Primary Key:** `id` (`UUID`).
- **Key Constraints:** `name UNIQUE`, `slug UNIQUE`.
- **Relationships:** `1:N` parent to `device_models` and `buyback_requests`.

#### `brands`
- **Purpose:** Canonical list of hardware manufacturers (e.g., Dell, HP, Samsung, Xiaomi) shared across buyback and spare-parts catalog.
- **Primary Key:** `id` (`UUID`).
- **Key Constraints:** `name UNIQUE`, `slug UNIQUE`.
- **Relationships:** `1:N` parent to `device_models`, `buyback_requests` (optional), and `products` (optional).

#### `device_models`
- **Purpose:** Catalogs known device models under a brand and device category.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `brand_id` -> `brands(id)` (`NOT NULL`, `ON DELETE CASCADE`)
  - `category_id` -> `device_categories(id)` (`NOT NULL`, `ON DELETE CASCADE`)
- **Key Constraints:** `UNIQUE (brand_id, name)`. Acts as an associative table linking `brands` and `device_categories` (`M:N` relationship between brands and categories).

#### `buyback_requests`
- **Purpose:** Core record of a customer's damaged or unused device submission, including condition, power status, pickup preference, and legal/policy confirmations.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `user_id` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL`)
  - `category_id` -> `device_categories(id)` (`NOT NULL`)
  - `brand_id` -> `brands(id)` (`NULL`, `ON DELETE SET NULL`)
- **Key Constraints:**
  - `reference_code UNIQUE` (e.g., `RPB-261214-XXXX`)
  - `CHECK (ownership_confirmed = TRUE)` and `CHECK (policy_accepted = TRUE)` enforce mandatory legal ownership and policy agreement at the database level.
  - `CHECK (expected_price_bdt IS NULL OR expected_price_bdt >= 0)`
- **Relationships:**
  - `1:N` parent to `buyback_request_images`, `quotations`, `quotation_decisions`, `buyback_status_history`, `payments`, `shipments`, `products` (`source_buyback_id`), and `inventory_movements` (`source_buyback_id`).
  - `1:0..1` parent to `device_receipts`, `device_inspections`, and `recovery_records`.

#### `buyback_request_images`
- **Purpose:** Stores metadata and storage paths (`buyback-photos` private bucket) for customer-uploaded photos of a submitted device.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:** `buyback_request_id` -> `buyback_requests(id)` (`NOT NULL`, `ON DELETE CASCADE`).

#### `quotations`
- **Purpose:** Records initial estimates (`stage = 'initial'`) and post-inspection final offers (`stage = 'final'`) issued for a buyback request, along with return-shipping responsibility and adjustment explanations.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `buyback_request_id` -> `buyback_requests(id)` (`NOT NULL`, `ON DELETE CASCADE`)
  - `created_by` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL`)
- **Key Constraints:** `CHECK (offered_amount_bdt >= 0)`.
- **Relationships:** `1:0..1` parent to `quotation_decisions`.

#### `quotation_decisions`
- **Purpose:** Records the customer's explicit acceptance or rejection of a specific quotation, preventing silent price changes.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `quotation_id` -> `quotations(id)` (`NOT NULL`, **`UNIQUE`**, `ON DELETE CASCADE`) — ensures at most one decision per quotation (`1:0..1`).
  - `buyback_request_id` -> `buyback_requests(id)` (`NOT NULL`, `ON DELETE CASCADE`)
  - `decided_by` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL`)
- **Key Constraints:** `CHECK (decision IN ('accepted', 'rejected'))`.

#### `buyback_status_history`
- **Purpose:** Immutable timeline log of every status transition for a buyback request.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `buyback_request_id` -> `buyback_requests(id)` (`NOT NULL`, `ON DELETE CASCADE`)
  - `changed_by` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL`)

---

### Group 3: Inspection and Component Recovery

#### `device_receipts`
- **Purpose:** Logs physical arrival of a buyback device at the Dhaka hub (courier/collector, tracking number, package condition).
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `buyback_request_id` -> `buyback_requests(id)` (`NOT NULL`, **`UNIQUE`**, `ON DELETE CASCADE`) — `1:0..1` with `buyback_requests`.
  - `received_by` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL`)

#### `device_inspections`
- **Purpose:** Staff-only technical inspection record, including physical damage, functional test results, battery safety, and sensitive ownership verification identifiers (`restricted_device_identifier`, protected from customer access by RLS).
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `buyback_request_id` -> `buyback_requests(id)` (`NOT NULL`, **`UNIQUE`**, `ON DELETE CASCADE`) — `1:0..1` with `buyback_requests`.
  - `inspector_id` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL`)

#### `recovery_records`
- **Purpose:** Represents the component harvesting batch for an acquired device.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `buyback_request_id` -> `buyback_requests(id)` (`NOT NULL`, **`UNIQUE`**, `ON DELETE RESTRICT`) — `1:0..1` with `buyback_requests`.
  - `inspector_id` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL`)
- **Key Constraints:** `CHECK (purchase_verified = TRUE)` enforces the rule that devices cannot be harvested unless purchase ownership is verified; costs must be `>= 0`.
- **Relationships:** `1:N` parent to `recovered_components`.

#### `recovered_components`
- **Purpose:** Individual spare parts extracted during a recovery batch, graded and tested before being added to sellable product inventory.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `recovery_record_id` -> `recovery_records(id)` (`NOT NULL`, `ON DELETE CASCADE`)
  - `product_id` -> `products(id)` (`NULL`, `ON DELETE SET NULL`)
  - `category_id` -> `product_categories(id)` (`NULL`, `ON DELETE SET NULL`)
- **Key Constraints:** `CHECK (quantity > 0)`, `CHECK (allocated_cost_bdt >= 0)`.

---

### Group 4: Products and Inventory

#### `product_categories`
- **Purpose:** Taxonomy for spare parts sold in the marketplace (e.g., Laptop Memory, Storage Drives, Displays, Donor Boards).
- **Primary Key:** `id` (`UUID`).
- **Key Constraints:** `name UNIQUE`, `slug UNIQUE`.
- **Relationships:** `1:N` parent to `products` and `recovered_components`.

#### `products`
- **Purpose:** Sellable spare-part listings with BDT pricing, stock quantities, separate `condition_grade` and `test_status`, technician test notes, known defects, and optional origin buyback link.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `category_id` -> `product_categories(id)` (`NOT NULL`)
  - `brand_id` -> `brands(id)` (`NULL`, `ON DELETE SET NULL`)
  - `source_buyback_id` -> `buyback_requests(id)` (`NULL`, `ON DELETE SET NULL`)
- **Key Constraints:** `sku UNIQUE`, `slug UNIQUE`, non-negative checks on `price_bdt`, `stock_qty`, `reserved_qty`, `min_stock_threshold`, and `warranty_days`.
- **Relationships:** `1:N` parent to `product_images`, `product_compatibility`, `inventory_movements`, `cart_items`, `order_items`, and `recovered_components`.

#### `product_images`
- **Purpose:** Stores image paths (`product-images` public bucket), alt text, and primary flag for marketplace listings.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:** `product_id` -> `products(id)` (`NOT NULL`, `ON DELETE CASCADE`).

#### `product_compatibility`
- **Purpose:** Lists compatible device brands/models and connector notes for a spare part.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:** `product_id` -> `products(id)` (`NOT NULL`, `ON DELETE CASCADE`).

#### `inventory_movements`
- **Purpose:** Append-only ledger recording every stock increase or decrease (`recovery_in`, `order_deduction`, `manual_adjustment`, etc.) and resulting `balance_after`.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `product_id` -> `products(id)` (`NOT NULL`, `ON DELETE CASCADE`)
  - `source_buyback_id` -> `buyback_requests(id)` (`NULL`, `ON DELETE SET NULL`)
  - `performed_by` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL`)
- **Key Constraints:** `CHECK (balance_after >= 0)`. Also contains `reference_id UUID` (a polymorphic reference without a formal SQL FK).

---

### Group 5: Cart, Orders and Payments

#### `carts`
- **Purpose:** Persistent shopping cart container per authenticated customer.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:** `user_id` -> `profiles(id)` (`NOT NULL`, **`UNIQUE`**, `ON DELETE CASCADE`) — enforces `1:0..1` cart per user.
- **Relationships:** `1:N` parent to `cart_items`.

#### `cart_items` *(Junction Table: `carts` ↔ `products`)*
- **Purpose:** Resolves the many-to-many (`M:N`) relationship between shopping carts and products.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `cart_id` -> `carts(id)` (`NOT NULL`, `ON DELETE CASCADE`)
  - `product_id` -> `products(id)` (`NOT NULL`, `ON DELETE CASCADE`)
- **Key Constraints:** `UNIQUE (cart_id, product_id)`, `CHECK (quantity > 0)`.

#### `orders`
- **Purpose:** Customer spare-part order header storing customer contact details, JSONB address/policy snapshots, subtotal, delivery fee, and total BDT amounts.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:** `user_id` -> `profiles(id)` (`NOT NULL`, `ON DELETE RESTRICT`).
- **Key Constraints:** `order_number UNIQUE`, `CHECK (policy_accepted = TRUE)`, non-negative monetary checks.
- **Relationships:** `1:N` parent to `order_items`, `order_status_history`, `payments`, `shipments`, and `refunds`.

#### `order_items` *(Junction Table: `orders` ↔ `products`)*
- **Purpose:** Resolves the `M:N` relationship between orders and products while freezing immutable product snapshots (`sku_snapshot`, `name_snapshot`, `condition_grade_snapshot`, `test_status_snapshot`, `unit_price_bdt`, `line_total_bdt`) at purchase time.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `order_id` -> `orders(id)` (`NOT NULL`, `ON DELETE CASCADE`)
  - `product_id` -> `products(id)` (`NOT NULL`, `ON DELETE RESTRICT`)
- **Key Constraints:** `CHECK (quantity > 0)`, non-negative price/line-total checks.
- **Relationships:** `1:N` parent to `refund_items`.

#### `order_status_history`
- **Purpose:** Immutable audit timeline of order status changes.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `order_id` -> `orders(id)` (`NOT NULL`, `ON DELETE CASCADE`)
  - `changed_by` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL`)

#### `payments`
- **Purpose:** Tracks both incoming customer order payments (COD / manual bKash, Nagad, bank transfer) and outgoing buyback payouts.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `order_id` -> `orders(id)` (`NULL`, `ON DELETE CASCADE`)
  - `buyback_request_id` -> `buyback_requests(id)` (`NULL`, `ON DELETE CASCADE`)
  - `verified_by` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL`)
- **Key Constraints:**
  - `CHECK (amount_bdt >= 0)`
  - Polymorphic XOR constraint: `(payable_type = 'order' AND order_id IS NOT NULL AND buyback_request_id IS NULL) OR (payable_type = 'buyback' AND buyback_request_id IS NOT NULL AND order_id IS NULL)`.

---

### Group 6: Shipping and Refunds

#### `shipments`
- **Purpose:** Tracks manual courier/dispatch details for spare-part orders, inbound buyback devices, and returned rejected buyback devices.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `order_id` -> `orders(id)` (`NULL`, `ON DELETE CASCADE`)
  - `buyback_request_id` -> `buyback_requests(id)` (`NULL`, `ON DELETE CASCADE`)
  - `updated_by` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL`)
- **Key Constraints:** `shippable_type IN ('order', 'buyback_inbound', 'buyback_return')`, `status IN ('pending', 'packed', 'dispatched', 'in_transit', 'delivered', 'returned', 'failed')`, non-negative cost checks.

#### `refunds`
- **Purpose:** Tracks customer return/refund requests, eligible maximum caps, return shipping cost responsibility, and administrator approval/rejection decisions.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `order_id` -> `orders(id)` (`NOT NULL`, `ON DELETE RESTRICT`)
  - `requested_by` -> `profiles(id)` (`NOT NULL`, `ON DELETE RESTRICT`)
  - `decided_by` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL`)
- **Key Constraints:** `CHECK (requested_amount_bdt <= eligible_max_bdt)` and `CHECK (approved_amount_bdt IS NULL OR approved_amount_bdt <= eligible_max_bdt)` prevent refunds from exceeding eligible paid amounts.
- **Relationships:** `1:N` parent to `refund_items`.

#### `refund_items` *(Junction Table: `refunds` ↔ `order_items`)*
- **Purpose:** Resolves the `M:N` relationship between refund requests and specific ordered line items, recording how many units of each item are being refunded.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `refund_id` -> `refunds(id)` (`NOT NULL`, `ON DELETE CASCADE`)
  - `order_item_id` -> `order_items(id)` (`NOT NULL`, `ON DELETE RESTRICT`)
- **Key Constraints:** `CHECK (quantity > 0)`.

---

### Group 7: Customer Requests and Partnerships

#### `part_requests`
- **Purpose:** Allows buyers or technicians to request unavailable spare parts with specifications, quantity, and maximum BDT budget.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:** `user_id` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL` — allows guest or logged-in submissions).
- **Key Constraints:** `CHECK (quantity > 0)`, `status IN ('submitted', 'reviewing', 'sourcing', 'quoted', 'fulfilled', 'unavailable', 'closed')`.

#### `partner_applications`
- **Purpose:** Stores repair-shop B2B partnership applications for manual admin review.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:**
  - `user_id` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL`)
  - `reviewed_by` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL`)
- **Key Constraints:** `CHECK (contact_consent = TRUE)`, `status IN ('pending', 'under_review', 'approved', 'rejected')`.

---

### Group 8: CMS, Notifications and Audit Logs

#### `contact_messages` *(Standalone Table — No Foreign Keys)*
- **Purpose:** Public contact/support form inbox for admin follow-up.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:** None.
- **Key Constraints:** `status IN ('new', 'read', 'replied', 'archived')`.

#### `faqs` *(Standalone Table — No Foreign Keys)*
- **Purpose:** CMS-managed Frequently Asked Questions displayed on `/` and `/faq`.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:** None.

#### `site_settings`
- **Purpose:** Key-value JSONB configuration store (e.g., `brand`, `shipping_rules`, `payment_methods`, `condition_grades`).
- **Primary Key:** `key` (`TEXT` natural key).
- **Foreign Keys:** `updated_by` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL`).

#### `content_pages`
- **Purpose:** Stores CMS-editable Markdown content and SEO metadata for informational and policy pages (`/about`, `/how-it-works`, `/privacy-policy`, `/terms`, `/shipping-policy`, `/return-refund-policy`).
- **Primary Key:** `slug` (`TEXT` natural key).
- **Foreign Keys:** `updated_by` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL`).

#### `notifications`
- **Purpose:** In-app user notifications for order, buyback, and refund events.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:** `user_id` -> `profiles(id)` (`NOT NULL`, `ON DELETE CASCADE`).
- **Note:** `entity_type` (`TEXT`) + `entity_id` (`UUID`) form a soft polymorphic link without an explicit SQL foreign key.

#### `audit_logs`
- **Purpose:** Security and administrative audit trail storing `old_values`, `new_values`, and `metadata` in `JSONB`.
- **Primary Key:** `id` (`UUID`).
- **Foreign Keys:** `actor_id` -> `profiles(id)` (`NULL`, `ON DELETE SET NULL`).
- **Note:** `entity_type` + `entity_id` (`TEXT`) form a soft polymorphic link without an explicit SQL foreign key.

---

## 4. Relationship Types & Special Structures Summary

| Relationship Pattern | Examples in RePart BD | How Enforced in SQL |
| --- | --- | --- |
| **One-to-One (`1:1` / `1:0..1`)** | `auth.users`—`profiles`, `profiles`—`carts`, `buyback_requests`—`device_receipts`, `buyback_requests`—`device_inspections`, `buyback_requests`—`recovery_records`, `quotations`—`quotation_decisions` | Shared PK (`profiles.id`) or `UNIQUE` constraint on the foreign-key column |
| **One-to-Many (`1:N`)** | `profiles`→`addresses`, `profiles`→`orders`, `buyback_requests`→`quotations`, `products`→`product_images`, `recovery_records`→`recovered_components` | Standard non-unique foreign key (`REFERENCES`) |
| **Many-to-Many (`M:N` via Junction)** | `carts`↔`products` (`cart_items`), `orders`↔`products` (`order_items`), `refunds`↔`order_items` (`refund_items`), `brands`↔`device_categories` (`device_models`) | Associative table with two foreign keys and line attributes |
| **Polymorphic XOR Link** | `payments` (`order_id` or `buyback_request_id`) | Nullable FKs + `CHECK` constraint ensuring exactly one target is populated |
| **Standalone (0 FKs)** | `contact_messages`, `faqs` | Independent tables with no inbound or outbound `REFERENCES` |
| **Polymorphic Soft References (No FK)** | `inventory_movements.reference_id`, `notifications.entity_id`, `audit_logs.entity_id` | Untyped/multi-entity IDs paired with `movement_type` or `entity_type` |

---

## 5. Triggers, Security Functions, Storage & Atomic RPCs

- **Triggers (`0001_initial_schema.sql`):**
  - `on_auth_user_created` -> `handle_new_user()` inserts `profiles` and `'customer'` in `user_roles`.
  - `set_updated_at()` updates `updated_at = NOW()` on `BEFORE UPDATE` across 17 mutable tables.
- **RLS & Storage (`0002_rls_and_storage.sql`):**
  - All 37 `public` tables have `ENABLE ROW LEVEL SECURITY` with 74 table/storage policies governed by `has_role()`, `is_staff()`, and `is_admin()`.
  - 3 Supabase Storage buckets: `product-images` (public read, 5 MB), `buyback-photos` (private per-user folder / staff, 5 MB), `inspection-evidence` (staff-only, 8 MB).
- **Atomic RPCs (`0003_atomic_rpc_and_bootstrap.sql`):**
  - `adjust_inventory_atomic(...)`: Requires `is_staff()`, prevents negative `stock_qty`, and inserts a matching `inventory_movements` ledger row atomically.
  - `create_order_atomic(...)`: Requires `auth.uid()`, locks `products` rows `FOR UPDATE`, validates `published` status and available stock, computes BDT line totals and subtotals from authoritative DB prices, deducts `stock_qty`, and creates `orders`, `order_items`, `inventory_movements`, `payments`, `shipments`, and `order_status_history` in one transaction.
