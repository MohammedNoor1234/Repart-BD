# RePart BD — Short Database Table Guide (SD3 Documentation)

This concise reference explains the purpose, primary key, and relationships of every table in the **RePart BD** PostgreSQL database, organized into **6 logical modules**. All definitions match [`supabase/migrations/0001_initial_schema.sql`](../supabase/migrations/0001_initial_schema.sql) without changes.

- **Total Entities:** 38 (`auth.users` + 37 `public` tables)
- **Total Explicit Foreign Keys:** 60 (35 intra-module, 25 cross-module)
- **Modular Diagrams:** [`docs/ERD_MODULAR.md`](./ERD_MODULAR.md) | Printable PDF: [`docs/diagrams/RePart_BD_Modular_ERD.pdf`](./diagrams/RePart_BD_Modular_ERD.pdf)

---

## Module 1: Users & Authentication (4 Entities)

| Table | Purpose | Primary Key | Key Relationships |
| --- | --- | --- | --- |
| `auth.users` | Supabase-managed user authentication credentials and identities. | `id` (`UUID`) | `1:1` parent of `profiles` (via `on_auth_user_created` trigger). |
| `profiles` | Stores user full name, phone, email, locale (`en`/`bn`), and account status. | `id` (`UUID`, FK → `auth.users.id`) | Central identity hub referenced by user/staff FKs across Modules 2–6. |
| `user_roles` | Assigns `customer`, `technician`, or `admin` roles independently of `profiles`. | `id` (`UUID`) | `user_id` → `profiles.id`; `assigned_by` → `profiles.id`; `UNIQUE(user_id, role)`. |
| `addresses` | Saves Bangladeshi shipping and device pickup addresses (`division`, `district`, `area`). | `id` (`UUID`) | `user_id` → `profiles.id` (`1:N`). |

---

## Module 2: Electronics Buyback (12 Tables)

| Table | Purpose | Primary Key | Key Relationships |
| --- | --- | --- | --- |
| `device_categories` | Classifies accepted buyback hardware (Smartphones, Laptops, Monitors, etc.). | `id` (`UUID`) | `1:N` parent of `device_models` and `buyback_requests`. |
| `brands` | Canonical hardware manufacturer list (Dell, HP, Samsung, Xiaomi, etc.). | `id` (`UUID`) | `1:N` parent of `device_models`, `buyback_requests`, and `products` *(Mod 3)*. |
| `device_models` | Catalogs specific device models under a brand and device category. | `id` (`UUID`) | `brand_id` → `brands.id`; `category_id` → `device_categories.id`; `UNIQUE(brand_id, name)`. |
| `buyback_requests` | Customer device sale submissions (`RPB-` code, faults, pickup preference, ownership & policy checks). | `id` (`UUID`) | `user_id` → `profiles.id` *(Mod 1)*; `category_id` → `device_categories.id`; `brand_id` → `brands.id`. |
| `buyback_request_images` | Stores private `buyback-photos` storage paths for customer-uploaded device photos. | `id` (`UUID`) | `buyback_request_id` → `buyback_requests.id` (`1:N`). |
| `quotations` | Initial estimates and post-inspection final BDT offers with return-shipping responsibility. | `id` (`UUID`) | `buyback_request_id` → `buyback_requests.id`; `created_by` → `profiles.id` *(Mod 1)*. |
| `quotation_decisions` | Records explicit customer acceptance or rejection of a specific quotation. | `id` (`UUID`) | `quotation_id` → `quotations.id` (`1:0..1` `UNIQUE`); `buyback_request_id` → `buyback_requests.id`; `decided_by` → `profiles.id` *(Mod 1)*. |
| `buyback_status_history` | Audit timeline of every buyback workflow status change. | `id` (`UUID`) | `buyback_request_id` → `buyback_requests.id`; `changed_by` → `profiles.id` *(Mod 1)*. |
| `device_receipts` | Logs physical arrival of a buyback device at the Dhaka hub. | `id` (`UUID`) | `buyback_request_id` → `buyback_requests.id` (`1:0..1` `UNIQUE`); `received_by` → `profiles.id` *(Mod 1)*. |
| `device_inspections` | Staff-only technical inspection log including restricted serial/IMEI verification (`RLS`). | `id` (`UUID`) | `buyback_request_id` → `buyback_requests.id` (`1:0..1` `UNIQUE`); `inspector_id` → `profiles.id` *(Mod 1)*. |
| `recovery_records` | Records component harvesting batch for a purchase-verified device (`purchase_verified = TRUE`). | `id` (`UUID`) | `buyback_request_id` → `buyback_requests.id` (`1:0..1` `UNIQUE`); `inspector_id` → `profiles.id` *(Mod 1)*. |
| `recovered_components` | Lists individual parts harvested from a recovery batch and links them into catalog inventory. | `id` (`UUID`) | `recovery_record_id` → `recovery_records.id`; optional `product_id` → `products.id` *(Mod 3)* & `category_id` → `product_categories.id` *(Mod 3)*. |

---

## Module 3: Products & Inventory (5 Tables)

| Table | Purpose | Primary Key | Key Relationships |
| --- | --- | --- | --- |
| `product_categories` | Spare-part catalog categories (RAM, Storage Drives, Displays, Donor Boards, etc.). | `id` (`UUID`) | `1:N` parent of `products` and `recovered_components` *(Mod 2)*. |
| `products` | Sellable spare parts with BDT pricing, stock counts, and separate `condition_grade` (`A`–`E`) & `test_status`. | `id` (`UUID`) | `category_id` → `product_categories.id`; `brand_id` → `brands.id` *(Mod 2)*; `source_buyback_id` → `buyback_requests.id` *(Mod 2)*. |
| `product_images` | Stores public `product-images` bucket paths and primary image flags for listings. | `id` (`UUID`) | `product_id` → `products.id` (`1:N`). |
| `product_compatibility` | Documents compatible laptop/phone brands, models, and connector notes for each part. | `id` (`UUID`) | `product_id` → `products.id` (`1:N`). |
| `inventory_movements` | Immutable ledger tracking stock additions, order deductions, and manual adjustments (`balance_after >= 0`). | `id` (`UUID`) | `product_id` → `products.id`; `source_buyback_id` → `buyback_requests.id` *(Mod 2)*; `performed_by` → `profiles.id` *(Mod 1)*. |

---

## Module 4: Shopping & Orders (6 Tables)

| Table | Purpose | Primary Key | Key Relationships |
| --- | --- | --- | --- |
| `carts` | Persistent shopping cart container per authenticated customer. | `id` (`UUID`) | `user_id` → `profiles.id` *(Mod 1)* (`1:0..1` `UNIQUE`). |
| `cart_items` | **Junction table** (`carts` ↔ `products`) storing quantities of items in a user's cart. | `id` (`UUID`) | `cart_id` → `carts.id`; `product_id` → `products.id` *(Mod 3)*; `UNIQUE(cart_id, product_id)`. |
| `orders` | Customer order header storing totals (`subtotal_bdt`, `delivery_fee_bdt`, `total_bdt`) and JSONB address/policy snapshots. | `id` (`UUID`) | `user_id` → `profiles.id` *(Mod 1)*. |
| `order_items` | **Junction table** (`orders` ↔ `products`) freezing SKU, name, grade, test status, and unit price at checkout. | `id` (`UUID`) | `order_id` → `orders.id`; `product_id` → `products.id` *(Mod 3)*. |
| `order_status_history` | Audit log of order lifecycle transitions (`pending_confirmation` → `delivered`, etc.). | `id` (`UUID`) | `order_id` → `orders.id`; `changed_by` → `profiles.id` *(Mod 1)*. |
| `payments` | Tracks manual/COD order payments and buyback payouts (`CHECK` enforces XOR between `order_id` and `buyback_request_id`). | `id` (`UUID`) | `order_id` → `orders.id` OR `buyback_request_id` → `buyback_requests.id` *(Mod 2)*; `verified_by` → `profiles.id` *(Mod 1)*. |

---

## Module 5: Returns & Refunds (3 Tables)

| Table | Purpose | Primary Key | Key Relationships |
| --- | --- | --- | --- |
| `shipments` | Tracks courier/dispatch status and shipping cost responsibility for orders, inbound buybacks, and buyback returns. | `id` (`UUID`) | `order_id` → `orders.id` *(Mod 4)*; `buyback_request_id` → `buyback_requests.id` *(Mod 2)*; `updated_by` → `profiles.id` *(Mod 1)*. |
| `refunds` | Customer return/refund claims with `eligible_max_bdt` cap, return shipping responsibility, and admin decisions. | `id` (`UUID`) | `order_id` → `orders.id` *(Mod 4)*; `requested_by` & `decided_by` → `profiles.id` *(Mod 1)*. |
| `refund_items` | **Junction table** (`refunds` ↔ `order_items`) recording returned quantity per ordered line item. | `id` (`UUID`) | `refund_id` → `refunds.id`; `order_item_id` → `order_items.id` *(Mod 4)*. |

---

## Module 6: Admin & Website Management (8 Tables)

| Table | Purpose | Primary Key | Key Relationships |
| --- | --- | --- | --- |
| `part_requests` | Customer/technician requests for out-of-stock or unavailable spare parts with BDT budget. | `id` (`UUID`) | Optional `user_id` → `profiles.id` *(Mod 1)*. |
| `partner_applications` | B2B repair-shop partnership applications reviewed manually by admins. | `id` (`UUID`) | Optional `user_id` & `reviewed_by` → `profiles.id` *(Mod 1)*. |
| `contact_messages` | Public contact/support inquiry inbox for admin follow-up. | `id` (`UUID`) | **Standalone table** (no foreign keys). |
| `faqs` | CMS-managed Frequently Asked Questions displayed on the homepage and `/faq`. | `id` (`UUID`) | **Standalone table** (no foreign keys). |
| `site_settings` | Key-value JSONB configuration store (`brand`, `shipping_rules`, `payment_methods`, `condition_grades`). | `key` (`TEXT`) | Optional `updated_by` → `profiles.id` *(Mod 1)*. |
| `content_pages` | CMS-editable Markdown content and SEO metadata for informational and policy pages. | `slug` (`TEXT`) | Optional `updated_by` → `profiles.id` *(Mod 1)*. |
| `notifications` | In-app notifications sent to users for order, buyback, and refund events. | `id` (`UUID`) | `user_id` → `profiles.id` *(Mod 1)*; soft `entity_id` (`UUID`, no FK). |
| `audit_logs` | Security and admin change log recording `old_values`, `new_values`, and `metadata`. | `id` (`UUID`) | Optional `actor_id` → `profiles.id` *(Mod 1)*; soft `entity_id` (`TEXT`, no FK). |
