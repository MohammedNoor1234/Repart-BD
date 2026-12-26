# RePart BD — Modular Entity Relationship Diagrams (6 Modules)

This document organizes the **RePart BD** PostgreSQL database (**37 application tables + `auth.users`**, **60 foreign keys**) into **6 readable modules** plus a **High-Level Overview Diagram** for Software Development 3 (SD3) documentation.

All tables, columns, primary keys, foreign keys, and constraints are preserved verbatim from [`supabase/migrations/0001_initial_schema.sql`](../supabase/migrations/0001_initial_schema.sql).

**Exported Graphic Files (Ready for Report / Slides):**
- Vector SVGs & High-DPI PNGs: [`docs/diagrams/`](./diagrams/)
- Combined Printable PDF: [`docs/diagrams/RePart_BD_Modular_ERD.pdf`](./diagrams/RePart_BD_Modular_ERD.pdf)

---

## 0. High-Level Overview — How All 6 Modules Connect

```mermaid
flowchart LR
  M1["Module 1: Users & Authentication
(auth.users, profiles, user_roles, addresses)"]
  M2["Module 2: Electronics Buyback
(categories, brands, models, buyback_requests,
quotations, inspections, recovery)"]
  M3["Module 3: Products & Inventory
(product_categories, products, images,
compatibility, inventory_movements)"]
  M4["Module 4: Shopping & Orders
(carts, cart_items, orders, order_items,
order_status_history, payments)"]
  M5["Module 5: Returns & Refunds
(shipments, refunds, refund_items)"]
  M6["Module 6: Admin & Website Management
(part_requests, partner_applications, CMS,
contact_messages, faqs, notifications, audit_logs)"]

  M1 -->|"user_id / staff FKs (10)"| M2
  M1 -->|"performed_by (1)"| M3
  M1 -->|"user_id / verified_by (4)"| M4
  M1 -->|"requested_by / decided_by (3)"| M5
  M1 -->|"user_id / actor_id (7)"| M6

  M2 -->|"brands & source_buyback (4)"| M3
  M3 -->|"products & categories (2)"| M2
  M2 -->|"buyback payout (1)"| M4
  M3 -->|"cart_items & order_items (2)"| M4
  M2 -->|"buyback shipments (1)"| M5
  M4 -->|"orders & order_items (3)"| M5
```

---

## Module 1: Users & Authentication

Identity, role-based access control, and saved customer addresses.

![Module 1 ER Diagram](./diagrams/01_users_and_authentication.png)

```mermaid
erDiagram
  auth_users {
    uuid id PK
  }
  profiles {
    uuid id PK,FK
    text full_name
    text phone "nullable"
    text email "nullable"
    text preferred_locale
    text account_status
    timestamptz created_at
    timestamptz updated_at
  }
  user_roles {
    uuid id PK
    uuid user_id FK,UK
    app_role role UK
    uuid assigned_by FK "nullable"
    timestamptz created_at
  }
  addresses {
    uuid id PK
    uuid user_id FK
    text label
    text recipient_name
    text phone
    text division
    text district
    text area
    text street_address
    text postal_code "nullable"
    boolean is_default
    timestamptz created_at
    timestamptz updated_at
  }
  auth_users ||--o| profiles : "id"
  profiles ||--o{ user_roles : "user_id"
  profiles |o--o{ user_roles : "assigned_by"
  profiles ||--o{ addresses : "user_id"
```

**Cross-Module Foreign Keys Involving Module 1:**

| Source Table (Module) | FK Column | Target Table (Module) | On Delete |
| --- | --- | --- | --- |
| `buyback_requests` (Mod 2) | `user_id` | `profiles.id` (Mod 1) | `SET NULL` |
| `quotations` (Mod 2) | `created_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `quotation_decisions` (Mod 2) | `decided_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `buyback_status_history` (Mod 2) | `changed_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `device_receipts` (Mod 2) | `received_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `device_inspections` (Mod 2) | `inspector_id` | `profiles.id` (Mod 1) | `SET NULL` |
| `recovery_records` (Mod 2) | `inspector_id` | `profiles.id` (Mod 1) | `SET NULL` |
| `inventory_movements` (Mod 3) | `performed_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `part_requests` (Mod 6) | `user_id` | `profiles.id` (Mod 1) | `SET NULL` |
| `partner_applications` (Mod 6) | `user_id` | `profiles.id` (Mod 1) | `SET NULL` |
| `partner_applications` (Mod 6) | `reviewed_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `carts` (Mod 4) | `user_id` | `profiles.id` (Mod 1) | `CASCADE` |
| `orders` (Mod 4) | `user_id` | `profiles.id` (Mod 1) | `RESTRICT` |
| `payments` (Mod 4) | `verified_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `shipments` (Mod 5) | `updated_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `refunds` (Mod 5) | `requested_by` | `profiles.id` (Mod 1) | `RESTRICT` |
| `refunds` (Mod 5) | `decided_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `order_status_history` (Mod 4) | `changed_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `site_settings` (Mod 6) | `updated_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `content_pages` (Mod 6) | `updated_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `notifications` (Mod 6) | `user_id` | `profiles.id` (Mod 1) | `CASCADE` |
| `audit_logs` (Mod 6) | `actor_id` | `profiles.id` (Mod 1) | `SET NULL` |

---

## Module 2: Electronics Buyback

Device taxonomy, buyback submissions, quotations, hub inspection & component recovery.

![Module 2 ER Diagram](./diagrams/02_electronics_buyback.png)

```mermaid
erDiagram
  device_categories {
    uuid id PK
    text name UK
    text slug UK
    text description
    text icon_name
    integer sort_order
    boolean is_active
    timestamptz created_at
    timestamptz updated_at
  }
  brands {
    uuid id PK
    text name UK
    text slug UK
    boolean is_active
    timestamptz created_at
  }
  device_models {
    uuid id PK
    uuid brand_id FK,UK
    uuid category_id FK
    text name UK
    text model_code "nullable"
    integer release_year "nullable"
    timestamptz created_at
  }
  buyback_requests {
    uuid id PK
    text reference_code UK
    uuid user_id FK "nullable"
    uuid category_id FK
    uuid brand_id FK "nullable"
    text brand_name
    text model_name
    text approximate_age "nullable"
    text condition_summary
    text fault_description
    boolean powers_on
    text missing_parts "nullable"
    numeric_12_2 expected_price_bdt "nullable"
    pickup_preference pickup_preference
    text contact_name
    text contact_phone
    text contact_email "nullable"
    text collection_address
    boolean ownership_confirmed
    boolean policy_accepted
    boolean data_wipe_acknowledged
    text tracking_token_hash "nullable"
    buyback_status status
    timestamptz created_at
    timestamptz updated_at
  }
  buyback_request_images {
    uuid id PK
    uuid buyback_request_id FK
    text storage_path
    text caption "nullable"
    integer sort_order
    timestamptz created_at
  }
  quotations {
    uuid id PK
    uuid buyback_request_id FK
    quotation_stage stage
    numeric_12_2 offered_amount_bdt
    char_3 currency
    text quotation_notes
    text change_explanation "nullable"
    text inspection_summary "nullable"
    shipping_responsibility shipping_responsibility
    timestamptz valid_until "nullable"
    quotation_status status
    uuid created_by FK "nullable"
    timestamptz created_at
    timestamptz updated_at
  }
  quotation_decisions {
    uuid id PK
    uuid quotation_id FK,UK
    uuid buyback_request_id FK
    text decision
    uuid decided_by FK "nullable"
    text rejection_reason "nullable"
    timestamptz decided_at
  }
  buyback_status_history {
    uuid id PK
    uuid buyback_request_id FK
    buyback_status from_status "nullable"
    buyback_status to_status
    text note
    uuid changed_by FK "nullable"
    timestamptz created_at
  }
  device_receipts {
    uuid id PK
    uuid buyback_request_id FK,UK
    timestamptz received_at
    pickup_preference receipt_method
    text courier_or_collector "nullable"
    text tracking_reference "nullable"
    text package_condition
    uuid received_by FK "nullable"
    text notes
    timestamptz created_at
  }
  device_inspections {
    uuid id PK
    uuid buyback_request_id FK,UK
    uuid inspector_id FK "nullable"
    timestamptz inspected_at
    text received_condition
    text physical_damage
    text power_status
    text functional_test_results
    text missing_components
    text restricted_device_identifier "nullable"
    boolean ownership_verified
    text ownership_verification_notes
    boolean battery_safety_ok
    text estimated_salvage_notes
    text inspection_notes
    jsonb evidence_paths
    timestamptz created_at
    timestamptz updated_at
  }
  recovery_records {
    uuid id PK
    uuid buyback_request_id FK,UK
    uuid inspector_id FK "nullable"
    timestamptz recovery_date
    numeric_12_2 acquisition_cost_bdt
    numeric_12_2 recovery_labor_cost_bdt
    boolean purchase_verified
    text notes
    timestamptz created_at
  }
  recovered_components {
    uuid id PK
    uuid recovery_record_id FK
    uuid product_id FK "nullable"
    text component_name
    uuid category_id FK "nullable"
    integer quantity
    condition_grade condition_grade
    test_status test_status
    text test_notes
    numeric_12_2 allocated_cost_bdt
    boolean added_to_inventory
    timestamptz created_at
  }
  profiles {
    uuid id PK "From Module 1: Users & Authentication"
  }
  products {
    uuid id PK "From Module 3: Products & Inventory"
  }
  product_categories {
    uuid id PK "From Module 3: Products & Inventory"
  }
  brands ||--o{ device_models : "brand_id"
  device_categories ||--o{ device_models : "category_id"
  profiles |o--o{ buyback_requests : "user_id"
  device_categories ||--o{ buyback_requests : "category_id"
  brands |o--o{ buyback_requests : "brand_id"
  buyback_requests ||--o{ buyback_request_images : "buyback_request_id"
  buyback_requests ||--o{ quotations : "buyback_request_id"
  profiles |o--o{ quotations : "created_by"
  quotations ||--o| quotation_decisions : "quotation_id"
  buyback_requests ||--o{ quotation_decisions : "buyback_request_id"
  profiles |o--o{ quotation_decisions : "decided_by"
  buyback_requests ||--o{ buyback_status_history : "buyback_request_id"
  profiles |o--o{ buyback_status_history : "changed_by"
  buyback_requests ||--o| device_receipts : "buyback_request_id"
  profiles |o--o{ device_receipts : "received_by"
  buyback_requests ||--o| device_inspections : "buyback_request_id"
  profiles |o--o{ device_inspections : "inspector_id"
  buyback_requests ||--o| recovery_records : "buyback_request_id"
  profiles |o--o{ recovery_records : "inspector_id"
  recovery_records ||--o{ recovered_components : "recovery_record_id"
  products |o--o{ recovered_components : "product_id"
  product_categories |o--o{ recovered_components : "category_id"
```

**Cross-Module Foreign Keys Involving Module 2:**

| Source Table (Module) | FK Column | Target Table (Module) | On Delete |
| --- | --- | --- | --- |
| `buyback_requests` (Mod 2) | `user_id` | `profiles.id` (Mod 1) | `SET NULL` |
| `quotations` (Mod 2) | `created_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `quotation_decisions` (Mod 2) | `decided_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `buyback_status_history` (Mod 2) | `changed_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `device_receipts` (Mod 2) | `received_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `device_inspections` (Mod 2) | `inspector_id` | `profiles.id` (Mod 1) | `SET NULL` |
| `recovery_records` (Mod 2) | `inspector_id` | `profiles.id` (Mod 1) | `SET NULL` |
| `products` (Mod 3) | `brand_id` | `brands.id` (Mod 2) | `SET NULL` |
| `products` (Mod 3) | `source_buyback_id` | `buyback_requests.id` (Mod 2) | `SET NULL` |
| `recovered_components` (Mod 2) | `product_id` | `products.id` (Mod 3) | `SET NULL` |
| `recovered_components` (Mod 2) | `category_id` | `product_categories.id` (Mod 3) | `SET NULL` |
| `inventory_movements` (Mod 3) | `source_buyback_id` | `buyback_requests.id` (Mod 2) | `SET NULL` |
| `payments` (Mod 4) | `buyback_request_id` | `buyback_requests.id` (Mod 2) | `CASCADE` |
| `shipments` (Mod 5) | `buyback_request_id` | `buyback_requests.id` (Mod 2) | `CASCADE` |

---

## Module 3: Products & Inventory

Graded spare-part catalog, images, compatibility & stock movement ledger.

![Module 3 ER Diagram](./diagrams/03_products_and_inventory.png)

```mermaid
erDiagram
  product_categories {
    uuid id PK
    text name UK
    text slug UK
    text description
    integer sort_order
    boolean is_featured
    boolean is_active
    timestamptz created_at
    timestamptz updated_at
  }
  products {
    uuid id PK
    text sku UK
    text slug UK
    text name
    uuid category_id FK
    uuid brand_id FK "nullable"
    numeric_12_2 price_bdt
    integer stock_qty
    integer reserved_qty
    integer min_stock_threshold
    condition_grade condition_grade
    test_status test_status
    text test_notes
    text known_defects
    integer warranty_days
    boolean return_eligible
    boolean compatibility_uncertain
    text short_description
    text description
    text shipping_info
    product_status status
    boolean is_featured
    uuid source_buyback_id FK "nullable"
    timestamptz created_at
    timestamptz updated_at
  }
  product_images {
    uuid id PK
    uuid product_id FK
    text storage_path
    text alt_text
    boolean is_primary
    integer sort_order
    timestamptz created_at
  }
  product_compatibility {
    uuid id PK
    uuid product_id FK
    text brand_name
    text model_name
    text notes
  }
  inventory_movements {
    uuid id PK
    uuid product_id FK
    inventory_movement_type movement_type
    integer quantity_delta
    integer balance_after
    numeric_12_2 unit_cost_bdt "nullable"
    uuid source_buyback_id FK "nullable"
    uuid reference_id "nullable"
    text reason
    uuid performed_by FK "nullable"
    timestamptz created_at
  }
  brands {
    uuid id PK "From Module 2: Electronics Buyback"
  }
  buyback_requests {
    uuid id PK "From Module 2: Electronics Buyback"
  }
  profiles {
    uuid id PK "From Module 1: Users & Authentication"
  }
  product_categories ||--o{ products : "category_id"
  brands |o--o{ products : "brand_id"
  buyback_requests |o--o{ products : "source_buyback_id"
  products ||--o{ product_images : "product_id"
  products ||--o{ product_compatibility : "product_id"
  products ||--o{ inventory_movements : "product_id"
  buyback_requests |o--o{ inventory_movements : "source_buyback_id"
  profiles |o--o{ inventory_movements : "performed_by"
```

**Cross-Module Foreign Keys Involving Module 3:**

| Source Table (Module) | FK Column | Target Table (Module) | On Delete |
| --- | --- | --- | --- |
| `products` (Mod 3) | `brand_id` | `brands.id` (Mod 2) | `SET NULL` |
| `products` (Mod 3) | `source_buyback_id` | `buyback_requests.id` (Mod 2) | `SET NULL` |
| `recovered_components` (Mod 2) | `product_id` | `products.id` (Mod 3) | `SET NULL` |
| `recovered_components` (Mod 2) | `category_id` | `product_categories.id` (Mod 3) | `SET NULL` |
| `inventory_movements` (Mod 3) | `source_buyback_id` | `buyback_requests.id` (Mod 2) | `SET NULL` |
| `inventory_movements` (Mod 3) | `performed_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `cart_items` (Mod 4) | `product_id` | `products.id` (Mod 3) | `CASCADE` |
| `order_items` (Mod 4) | `product_id` | `products.id` (Mod 3) | `RESTRICT` |

---

## Module 4: Shopping & Orders

Persistent shopping carts, checkout snapshots, order status timeline & payments.

![Module 4 ER Diagram](./diagrams/04_shopping_and_orders.png)

```mermaid
erDiagram
  carts {
    uuid id PK
    uuid user_id FK,UK
    timestamptz created_at
    timestamptz updated_at
  }
  cart_items {
    uuid id PK
    uuid cart_id FK,UK
    uuid product_id FK,UK
    integer quantity
    timestamptz created_at
    timestamptz updated_at
  }
  orders {
    uuid id PK
    text order_number UK
    uuid user_id FK
    text customer_name
    text customer_phone
    text customer_email "nullable"
    jsonb shipping_address_snapshot
    text delivery_method
    text delivery_instructions
    numeric_12_2 subtotal_bdt
    numeric_12_2 delivery_fee_bdt
    numeric_12_2 total_bdt
    numeric_12_2 actual_shipping_cost_bdt "nullable"
    order_status status
    boolean policy_accepted
    jsonb policy_snapshot
    timestamptz created_at
    timestamptz updated_at
  }
  order_items {
    uuid id PK
    uuid order_id FK
    uuid product_id FK
    text sku_snapshot
    text name_snapshot
    condition_grade condition_grade_snapshot
    test_status test_status_snapshot
    numeric_12_2 unit_price_bdt
    integer quantity
    numeric_12_2 line_total_bdt
  }
  order_status_history {
    uuid id PK
    uuid order_id FK
    order_status from_status "nullable"
    order_status to_status
    text note
    uuid changed_by FK "nullable"
    timestamptz created_at
  }
  payments {
    uuid id PK
    text payable_type
    uuid order_id FK "nullable"
    uuid buyback_request_id FK "nullable"
    payment_method payment_method
    numeric_12_2 amount_bdt
    payment_status status
    text manual_reference "nullable"
    uuid verified_by FK "nullable"
    timestamptz paid_at "nullable"
    text notes
    timestamptz created_at
    timestamptz updated_at
  }
  profiles {
    uuid id PK "From Module 1: Users & Authentication"
  }
  products {
    uuid id PK "From Module 3: Products & Inventory"
  }
  buyback_requests {
    uuid id PK "From Module 2: Electronics Buyback"
  }
  profiles ||--o| carts : "user_id"
  carts ||--o{ cart_items : "cart_id"
  products ||--o{ cart_items : "product_id"
  profiles ||--o{ orders : "user_id"
  orders ||--o{ order_items : "order_id"
  products ||--o{ order_items : "product_id"
  orders ||--o{ order_status_history : "order_id"
  profiles |o--o{ order_status_history : "changed_by"
  orders |o--o{ payments : "order_id"
  buyback_requests |o--o{ payments : "buyback_request_id"
  profiles |o--o{ payments : "verified_by"
```

**Cross-Module Foreign Keys Involving Module 4:**

| Source Table (Module) | FK Column | Target Table (Module) | On Delete |
| --- | --- | --- | --- |
| `carts` (Mod 4) | `user_id` | `profiles.id` (Mod 1) | `CASCADE` |
| `cart_items` (Mod 4) | `product_id` | `products.id` (Mod 3) | `CASCADE` |
| `orders` (Mod 4) | `user_id` | `profiles.id` (Mod 1) | `RESTRICT` |
| `order_items` (Mod 4) | `product_id` | `products.id` (Mod 3) | `RESTRICT` |
| `payments` (Mod 4) | `buyback_request_id` | `buyback_requests.id` (Mod 2) | `CASCADE` |
| `payments` (Mod 4) | `verified_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `shipments` (Mod 5) | `order_id` | `orders.id` (Mod 4) | `CASCADE` |
| `refunds` (Mod 5) | `order_id` | `orders.id` (Mod 4) | `RESTRICT` |
| `refund_items` (Mod 5) | `order_item_id` | `order_items.id` (Mod 4) | `RESTRICT` |
| `order_status_history` (Mod 4) | `changed_by` | `profiles.id` (Mod 1) | `SET NULL` |

---

## Module 5: Returns & Refunds

Order/buyback courier shipments, refund claims & per-item return allocations.

![Module 5 ER Diagram](./diagrams/05_returns_and_refunds.png)

```mermaid
erDiagram
  shipments {
    uuid id PK
    text shippable_type
    uuid order_id FK "nullable"
    uuid buyback_request_id FK "nullable"
    text courier_name
    text tracking_number
    shipping_responsibility shipping_responsibility
    numeric_12_2 charged_to_customer_bdt
    numeric_12_2 actual_cost_bdt "nullable"
    text status
    timestamptz dispatched_at "nullable"
    timestamptz delivered_at "nullable"
    text notes
    uuid updated_by FK "nullable"
    timestamptz created_at
    timestamptz updated_at
  }
  refunds {
    uuid id PK
    uuid order_id FK
    uuid requested_by FK
    text reason_category
    text customer_notes
    numeric_12_2 eligible_max_bdt
    numeric_12_2 requested_amount_bdt
    numeric_12_2 approved_amount_bdt "nullable"
    shipping_responsibility shipping_responsibility
    numeric_12_2 return_shipping_cost_bdt
    text return_tracking_number "nullable"
    refund_status status
    text admin_decision "nullable"
    text admin_notes
    uuid decided_by FK "nullable"
    timestamptz decided_at "nullable"
    timestamptz refunded_at "nullable"
    timestamptz created_at
    timestamptz updated_at
  }
  refund_items {
    uuid id PK
    uuid refund_id FK
    uuid order_item_id FK
    integer quantity
  }
  orders {
    uuid id PK "From Module 4: Shopping & Orders"
  }
  buyback_requests {
    uuid id PK "From Module 2: Electronics Buyback"
  }
  profiles {
    uuid id PK "From Module 1: Users & Authentication"
  }
  order_items {
    uuid id PK "From Module 4: Shopping & Orders"
  }
  orders |o--o{ shipments : "order_id"
  buyback_requests |o--o{ shipments : "buyback_request_id"
  profiles |o--o{ shipments : "updated_by"
  orders ||--o{ refunds : "order_id"
  profiles ||--o{ refunds : "requested_by"
  profiles |o--o{ refunds : "decided_by"
  refunds ||--o{ refund_items : "refund_id"
  order_items ||--o{ refund_items : "order_item_id"
```

**Cross-Module Foreign Keys Involving Module 5:**

| Source Table (Module) | FK Column | Target Table (Module) | On Delete |
| --- | --- | --- | --- |
| `shipments` (Mod 5) | `order_id` | `orders.id` (Mod 4) | `CASCADE` |
| `shipments` (Mod 5) | `buyback_request_id` | `buyback_requests.id` (Mod 2) | `CASCADE` |
| `shipments` (Mod 5) | `updated_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `refunds` (Mod 5) | `order_id` | `orders.id` (Mod 4) | `RESTRICT` |
| `refunds` (Mod 5) | `requested_by` | `profiles.id` (Mod 1) | `RESTRICT` |
| `refunds` (Mod 5) | `decided_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `refund_items` (Mod 5) | `order_item_id` | `order_items.id` (Mod 4) | `RESTRICT` |

---

## Module 6: Admin & Website Management

Sourcing requests, B2B partner apps, CMS pages, FAQs, support inbox, notifications & audit logs.

![Module 6 ER Diagram](./diagrams/06_admin_and_website_management.png)

```mermaid
erDiagram
  part_requests {
    uuid id PK
    uuid user_id FK "nullable"
    text part_name
    text category_name
    text brand_model
    text specification
    integer quantity
    numeric_12_2 max_budget_bdt "nullable"
    text notes
    text contact_name
    text contact_phone
    text contact_email "nullable"
    text status
    text admin_notes
    timestamptz created_at
    timestamptz updated_at
  }
  partner_applications {
    uuid id PK
    uuid user_id FK "nullable"
    text business_name
    text contact_person
    text phone
    text email "nullable"
    text location
    text_array repair_categories
    text estimated_monthly_demand
    text additional_info
    boolean contact_consent
    text status
    text admin_notes
    uuid reviewed_by FK "nullable"
    timestamptz created_at
    timestamptz updated_at
  }
  contact_messages {
    uuid id PK
    text name
    text email
    text phone "nullable"
    text subject
    text message
    text status
    text admin_notes
    timestamptz created_at
  }
  faqs {
    uuid id PK
    text category
    text question
    text answer
    integer sort_order
    boolean is_published
    timestamptz created_at
    timestamptz updated_at
  }
  site_settings {
    text key PK
    jsonb value
    uuid updated_by FK "nullable"
    timestamptz updated_at
  }
  content_pages {
    text slug PK
    text title
    text subtitle
    text body_markdown
    text seo_title
    text seo_description
    boolean is_published
    uuid updated_by FK "nullable"
    timestamptz updated_at
  }
  notifications {
    uuid id PK
    uuid user_id FK
    text title
    text body
    text event_type
    text entity_type "nullable"
    uuid entity_id "nullable"
    boolean is_read
    timestamptz created_at
  }
  audit_logs {
    uuid id PK
    uuid actor_id FK "nullable"
    text action
    text entity_type
    text entity_id
    jsonb old_values "nullable"
    jsonb new_values "nullable"
    jsonb metadata
    timestamptz created_at
  }
  profiles {
    uuid id PK "From Module 1: Users & Authentication"
  }
  profiles |o--o{ part_requests : "user_id"
  profiles |o--o{ partner_applications : "user_id"
  profiles |o--o{ partner_applications : "reviewed_by"
  profiles |o--o{ site_settings : "updated_by"
  profiles |o--o{ content_pages : "updated_by"
  profiles ||--o{ notifications : "user_id"
  profiles |o--o{ audit_logs : "actor_id"
```

**Cross-Module Foreign Keys Involving Module 6:**

| Source Table (Module) | FK Column | Target Table (Module) | On Delete |
| --- | --- | --- | --- |
| `part_requests` (Mod 6) | `user_id` | `profiles.id` (Mod 1) | `SET NULL` |
| `partner_applications` (Mod 6) | `user_id` | `profiles.id` (Mod 1) | `SET NULL` |
| `partner_applications` (Mod 6) | `reviewed_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `site_settings` (Mod 6) | `updated_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `content_pages` (Mod 6) | `updated_by` | `profiles.id` (Mod 1) | `SET NULL` |
| `notifications` (Mod 6) | `user_id` | `profiles.id` (Mod 1) | `CASCADE` |
| `audit_logs` (Mod 6) | `actor_id` | `profiles.id` (Mod 1) | `SET NULL` |

---

## Complete Cross-Module Foreign Key Reference (34 Cross-Module FKs)

| # | From Module | From Table & Column | To Module | Target Table & Column | Nullable | On Delete |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Mod 2 (Electronics Buyback) | `buyback_requests.user_id` | Mod 1 (Users & Authentication) | `profiles.id` | Yes | `SET NULL` |
| 2 | Mod 2 (Electronics Buyback) | `quotations.created_by` | Mod 1 (Users & Authentication) | `profiles.id` | Yes | `SET NULL` |
| 3 | Mod 2 (Electronics Buyback) | `quotation_decisions.decided_by` | Mod 1 (Users & Authentication) | `profiles.id` | Yes | `SET NULL` |
| 4 | Mod 2 (Electronics Buyback) | `buyback_status_history.changed_by` | Mod 1 (Users & Authentication) | `profiles.id` | Yes | `SET NULL` |
| 5 | Mod 2 (Electronics Buyback) | `device_receipts.received_by` | Mod 1 (Users & Authentication) | `profiles.id` | Yes | `SET NULL` |
| 6 | Mod 2 (Electronics Buyback) | `device_inspections.inspector_id` | Mod 1 (Users & Authentication) | `profiles.id` | Yes | `SET NULL` |
| 7 | Mod 2 (Electronics Buyback) | `recovery_records.inspector_id` | Mod 1 (Users & Authentication) | `profiles.id` | Yes | `SET NULL` |
| 8 | Mod 3 (Products & Inventory) | `products.brand_id` | Mod 2 (Electronics Buyback) | `brands.id` | Yes | `SET NULL` |
| 9 | Mod 3 (Products & Inventory) | `products.source_buyback_id` | Mod 2 (Electronics Buyback) | `buyback_requests.id` | Yes | `SET NULL` |
| 10 | Mod 2 (Electronics Buyback) | `recovered_components.product_id` | Mod 3 (Products & Inventory) | `products.id` | Yes | `SET NULL` |
| 11 | Mod 2 (Electronics Buyback) | `recovered_components.category_id` | Mod 3 (Products & Inventory) | `product_categories.id` | Yes | `SET NULL` |
| 12 | Mod 3 (Products & Inventory) | `inventory_movements.source_buyback_id` | Mod 2 (Electronics Buyback) | `buyback_requests.id` | Yes | `SET NULL` |
| 13 | Mod 3 (Products & Inventory) | `inventory_movements.performed_by` | Mod 1 (Users & Authentication) | `profiles.id` | Yes | `SET NULL` |
| 14 | Mod 6 (Admin & Website Management) | `part_requests.user_id` | Mod 1 (Users & Authentication) | `profiles.id` | Yes | `SET NULL` |
| 15 | Mod 6 (Admin & Website Management) | `partner_applications.user_id` | Mod 1 (Users & Authentication) | `profiles.id` | Yes | `SET NULL` |
| 16 | Mod 6 (Admin & Website Management) | `partner_applications.reviewed_by` | Mod 1 (Users & Authentication) | `profiles.id` | Yes | `SET NULL` |
| 17 | Mod 4 (Shopping & Orders) | `carts.user_id` | Mod 1 (Users & Authentication) | `profiles.id` | No | `CASCADE` |
| 18 | Mod 4 (Shopping & Orders) | `cart_items.product_id` | Mod 3 (Products & Inventory) | `products.id` | No | `CASCADE` |
| 19 | Mod 4 (Shopping & Orders) | `orders.user_id` | Mod 1 (Users & Authentication) | `profiles.id` | No | `RESTRICT` |
| 20 | Mod 4 (Shopping & Orders) | `order_items.product_id` | Mod 3 (Products & Inventory) | `products.id` | No | `RESTRICT` |
| 21 | Mod 4 (Shopping & Orders) | `payments.buyback_request_id` | Mod 2 (Electronics Buyback) | `buyback_requests.id` | Yes | `CASCADE` |
| 22 | Mod 4 (Shopping & Orders) | `payments.verified_by` | Mod 1 (Users & Authentication) | `profiles.id` | Yes | `SET NULL` |
| 23 | Mod 5 (Returns & Refunds) | `shipments.order_id` | Mod 4 (Shopping & Orders) | `orders.id` | Yes | `CASCADE` |
| 24 | Mod 5 (Returns & Refunds) | `shipments.buyback_request_id` | Mod 2 (Electronics Buyback) | `buyback_requests.id` | Yes | `CASCADE` |
| 25 | Mod 5 (Returns & Refunds) | `shipments.updated_by` | Mod 1 (Users & Authentication) | `profiles.id` | Yes | `SET NULL` |
| 26 | Mod 5 (Returns & Refunds) | `refunds.order_id` | Mod 4 (Shopping & Orders) | `orders.id` | No | `RESTRICT` |
| 27 | Mod 5 (Returns & Refunds) | `refunds.requested_by` | Mod 1 (Users & Authentication) | `profiles.id` | No | `RESTRICT` |
| 28 | Mod 5 (Returns & Refunds) | `refunds.decided_by` | Mod 1 (Users & Authentication) | `profiles.id` | Yes | `SET NULL` |
| 29 | Mod 5 (Returns & Refunds) | `refund_items.order_item_id` | Mod 4 (Shopping & Orders) | `order_items.id` | No | `RESTRICT` |
| 30 | Mod 4 (Shopping & Orders) | `order_status_history.changed_by` | Mod 1 (Users & Authentication) | `profiles.id` | Yes | `SET NULL` |
| 31 | Mod 6 (Admin & Website Management) | `site_settings.updated_by` | Mod 1 (Users & Authentication) | `profiles.id` | Yes | `SET NULL` |
| 32 | Mod 6 (Admin & Website Management) | `content_pages.updated_by` | Mod 1 (Users & Authentication) | `profiles.id` | Yes | `SET NULL` |
| 33 | Mod 6 (Admin & Website Management) | `notifications.user_id` | Mod 1 (Users & Authentication) | `profiles.id` | No | `CASCADE` |
| 34 | Mod 6 (Admin & Website Management) | `audit_logs.actor_id` | Mod 1 (Users & Authentication) | `profiles.id` | Yes | `SET NULL` |
