# RePart BD — Entity Relationship Diagram (ERD)

This document presents the complete Entity Relationship Diagram for the **RePart BD** PostgreSQL database, derived strictly from [`supabase/migrations/0001_initial_schema.sql`](../supabase/migrations/0001_initial_schema.sql).

- **Total Application Tables (`public` schema):** 37
- **External Auth Table Referenced:** `auth.users` (Supabase managed authentication table, shown as `auth_users` in Mermaid syntax)
- **Explicit SQL Foreign Keys (`REFERENCES`):** 60
- **Standalone Tables (No Explicit Foreign Keys):** `contact_messages`, `faqs`

---

## 1. Complete Master ER Diagram (All 37 Tables + `auth.users`)

This master diagram displays every table, its primary key (`PK`), foreign keys (`FK`), unique keys (`UK`), and all 60 foreign-key relationships across the 8 logical groups.

```mermaid
erDiagram
  %% -------------------------------------------------------------------------
  %% 1. User and Authentication Management
  %% -------------------------------------------------------------------------
  auth_users {
    uuid id PK
  }

  profiles {
    uuid id PK,FK
    text preferred_locale
    text account_status
  }

  user_roles {
    uuid id PK
    uuid user_id FK,UK
    app_role role UK
    uuid assigned_by FK
  }

  addresses {
    uuid id PK
    uuid user_id FK
  }

  %% -------------------------------------------------------------------------
  %% 2. Device Buyback and Quotations
  %% -------------------------------------------------------------------------
  device_categories {
    uuid id PK
    text name UK
    text slug UK
  }

  brands {
    uuid id PK
    text name UK
    text slug UK
  }

  device_models {
    uuid id PK
    uuid brand_id FK,UK
    uuid category_id FK
    text name UK
  }

  buyback_requests {
    uuid id PK
    text reference_code UK
    uuid user_id FK
    uuid category_id FK
    uuid brand_id FK
    buyback_status status
  }

  buyback_request_images {
    uuid id PK
    uuid buyback_request_id FK
  }

  quotations {
    uuid id PK
    uuid buyback_request_id FK
    uuid created_by FK
  }

  quotation_decisions {
    uuid id PK
    uuid quotation_id FK,UK
    uuid buyback_request_id FK
    uuid decided_by FK
  }

  buyback_status_history {
    uuid id PK
    uuid buyback_request_id FK
    uuid changed_by FK
  }

  %% -------------------------------------------------------------------------
  %% 3. Inspection and Component Recovery
  %% -------------------------------------------------------------------------
  device_receipts {
    uuid id PK
    uuid buyback_request_id FK,UK
    uuid received_by FK
  }

  device_inspections {
    uuid id PK
    uuid buyback_request_id FK,UK
    uuid inspector_id FK
  }

  recovery_records {
    uuid id PK
    uuid buyback_request_id FK,UK
    uuid inspector_id FK
  }

  recovered_components {
    uuid id PK
    uuid recovery_record_id FK
    uuid product_id FK
    uuid category_id FK
  }

  %% -------------------------------------------------------------------------
  %% 4. Products and Inventory
  %% -------------------------------------------------------------------------
  product_categories {
    uuid id PK
    text name UK
    text slug UK
  }

  products {
    uuid id PK
    text sku UK
    text slug UK
    uuid category_id FK
    uuid brand_id FK
    uuid source_buyback_id FK
  }

  product_images {
    uuid id PK
    uuid product_id FK
  }

  product_compatibility {
    uuid id PK
    uuid product_id FK
  }

  inventory_movements {
    uuid id PK
    uuid product_id FK
    uuid source_buyback_id FK
    uuid performed_by FK
  }

  %% -------------------------------------------------------------------------
  %% 5. Cart, Orders and Payments
  %% -------------------------------------------------------------------------
  carts {
    uuid id PK
    uuid user_id FK,UK
  }

  cart_items {
    uuid id PK
    uuid cart_id FK,UK
    uuid product_id FK,UK
  }

  orders {
    uuid id PK
    text order_number UK
    uuid user_id FK
  }

  order_items {
    uuid id PK
    uuid order_id FK
    uuid product_id FK
  }

  order_status_history {
    uuid id PK
    uuid order_id FK
    uuid changed_by FK
  }

  payments {
    uuid id PK
    uuid order_id FK
    uuid buyback_request_id FK
    uuid verified_by FK
  }

  %% -------------------------------------------------------------------------
  %% 6. Shipping and Refunds
  %% -------------------------------------------------------------------------
  shipments {
    uuid id PK
    uuid order_id FK
    uuid buyback_request_id FK
    uuid updated_by FK
  }

  refunds {
    uuid id PK
    uuid order_id FK
    uuid requested_by FK
    uuid decided_by FK
  }

  refund_items {
    uuid id PK
    uuid refund_id FK
    uuid order_item_id FK
  }

  %% -------------------------------------------------------------------------
  %% 7. Customer Requests and Partnerships
  %% -------------------------------------------------------------------------
  part_requests {
    uuid id PK
    uuid user_id FK
  }

  partner_applications {
    uuid id PK
    uuid user_id FK
    uuid reviewed_by FK
  }

  %% -------------------------------------------------------------------------
  %% 8. CMS, Notifications and Audit Logs
  %% -------------------------------------------------------------------------
  contact_messages {
    uuid id PK
  }

  faqs {
    uuid id PK
  }

  site_settings {
    text key PK
    uuid updated_by FK
  }

  content_pages {
    text slug PK
    uuid updated_by FK
  }

  notifications {
    uuid id PK
    uuid user_id FK
  }

  audit_logs {
    uuid id PK
    uuid actor_id FK
  }

  %% -------------------------------------------------------------------------
  %% Relationships (All 60 Foreign Keys)
  %% -------------------------------------------------------------------------

  %% Group 1: User and Authentication
  auth_users ||--o| profiles : "1:1 profile (id)"
  profiles ||--o{ user_roles : "has roles (user_id)"
  profiles |o--o{ user_roles : "assigns role (assigned_by)"
  profiles ||--o{ addresses : "saves (user_id)"

  %% Group 2: Device Buyback & Quotations
  brands ||--o{ device_models : "manufactures (brand_id)"
  device_categories ||--o{ device_models : "classifies (category_id)"
  profiles |o--o{ buyback_requests : "submits (user_id)"
  device_categories ||--o{ buyback_requests : "categorizes (category_id)"
  brands |o--o{ buyback_requests : "brands (brand_id)"
  buyback_requests ||--o{ buyback_request_images : "includes (buyback_request_id)"
  buyback_requests ||--o{ quotations : "receives (buyback_request_id)"
  profiles |o--o{ quotations : "creates (created_by)"
  quotations ||--o| quotation_decisions : "resolved by (quotation_id)"
  buyback_requests ||--o{ quotation_decisions : "tracks decision (buyback_request_id)"
  profiles |o--o{ quotation_decisions : "decides (decided_by)"
  buyback_requests ||--o{ buyback_status_history : "logs status (buyback_request_id)"
  profiles |o--o{ buyback_status_history : "changes status (changed_by)"

  %% Group 3: Inspection & Component Recovery
  buyback_requests ||--o| device_receipts : "logged in (buyback_request_id)"
  profiles |o--o{ device_receipts : "receives (received_by)"
  buyback_requests ||--o| device_inspections : "inspected via (buyback_request_id)"
  profiles |o--o{ device_inspections : "inspects (inspector_id)"
  buyback_requests ||--o| recovery_records : "feeds (buyback_request_id)"
  profiles |o--o{ recovery_records : "recovers (inspector_id)"
  recovery_records ||--o{ recovered_components : "yields (recovery_record_id)"
  products |o--o{ recovered_components : "stocks product (product_id)"
  product_categories |o--o{ recovered_components : "classifies (category_id)"

  %% Group 4: Products & Inventory
  product_categories ||--o{ products : "categorizes (category_id)"
  brands |o--o{ products : "brands (brand_id)"
  buyback_requests |o--o{ products : "sourced from (source_buyback_id)"
  products ||--o{ product_images : "displays (product_id)"
  products ||--o{ product_compatibility : "fits (product_id)"
  products ||--o{ inventory_movements : "tracks stock (product_id)"
  buyback_requests |o--o{ inventory_movements : "origin buyback (source_buyback_id)"
  profiles |o--o{ inventory_movements : "performed by (performed_by)"

  %% Group 5: Cart, Orders & Payments
  profiles ||--o| carts : "owns cart (user_id)"
  carts ||--o{ cart_items : "contains (cart_id)"
  products ||--o{ cart_items : "cart item (product_id)"
  profiles ||--o{ orders : "places (user_id)"
  orders ||--o{ order_items : "contains (order_id)"
  products ||--o{ order_items : "ordered in (product_id)"
  orders ||--o{ order_status_history : "logs status (order_id)"
  profiles |o--o{ order_status_history : "changes status (changed_by)"
  orders |o--o{ payments : "paid via (order_id)"
  buyback_requests |o--o{ payments : "payout via (buyback_request_id)"
  profiles |o--o{ payments : "verifies (verified_by)"

  %% Group 6: Shipping & Refunds
  orders |o--o{ shipments : "shipped via (order_id)"
  buyback_requests |o--o{ shipments : "shipped via (buyback_request_id)"
  profiles |o--o{ shipments : "updates (updated_by)"
  orders ||--o{ refunds : "may have (order_id)"
  profiles ||--o{ refunds : "requests (requested_by)"
  profiles |o--o{ refunds : "decides (decided_by)"
  refunds ||--o{ refund_items : "covers (refund_id)"
  order_items ||--o{ refund_items : "refunded item (order_item_id)"

  %% Group 7: Customer Requests & Partnerships
  profiles |o--o{ part_requests : "requests (user_id)"
  profiles |o--o{ partner_applications : "applies (user_id)"
  profiles |o--o{ partner_applications : "reviews (reviewed_by)"

  %% Group 8: CMS, Notifications & Audit Logs
  profiles |o--o{ site_settings : "updates (updated_by)"
  profiles |o--o{ content_pages : "updates (updated_by)"
  profiles ||--o{ notifications : "receives (user_id)"
  profiles |o--o{ audit_logs : "acts (actor_id)"
```

---

## 2. Detailed Group Diagrams (With Full Attributes)

For easier academic presentation and inspection, the schema is divided below into its 8 functional modules with full column definitions.

### Group 1: User and Authentication Management

```mermaid
erDiagram
  auth_users {
    uuid id PK "Supabase Auth user"
  }

  profiles {
    uuid id PK,FK "References auth.users(id)"
    text full_name
    text phone
    text email
    text preferred_locale "en or bn"
    text account_status "active or suspended"
    timestamptz created_at
    timestamptz updated_at
  }

  user_roles {
    uuid id PK
    uuid user_id FK,UK "Unique with role"
    app_role role UK "customer, technician, admin"
    uuid assigned_by FK "Nullable admin profile"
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
    text postal_code
    boolean is_default
    timestamptz created_at
    timestamptz updated_at
  }

  auth_users ||--o| profiles : "1:1 identity"
  profiles ||--o{ user_roles : "holds role"
  profiles |o--o{ user_roles : "assigns role"
  profiles ||--o{ addresses : "owns address"
```

### Group 2: Device Buyback and Quotations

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
    uuid brand_id FK,UK "Unique with name"
    uuid category_id FK
    text name UK
    text model_code
    integer release_year
    timestamptz created_at
  }

  buyback_requests {
    uuid id PK
    text reference_code UK
    uuid user_id FK "Nullable"
    uuid category_id FK
    uuid brand_id FK "Nullable"
    text brand_name
    text model_name
    text approximate_age
    text condition_summary
    text fault_description
    boolean powers_on
    text missing_parts
    numeric expected_price_bdt
    pickup_preference pickup_preference
    text contact_name
    text contact_phone
    text contact_email
    text collection_address
    boolean ownership_confirmed "Must be TRUE"
    boolean policy_accepted "Must be TRUE"
    boolean data_wipe_acknowledged
    text tracking_token_hash
    buyback_status status
    timestamptz created_at
    timestamptz updated_at
  }

  buyback_request_images {
    uuid id PK
    uuid buyback_request_id FK
    text storage_path
    text caption
    integer sort_order
    timestamptz created_at
  }

  quotations {
    uuid id PK
    uuid buyback_request_id FK
    quotation_stage stage "initial or final"
    numeric offered_amount_bdt
    char_3 currency
    text quotation_notes
    text change_explanation
    text inspection_summary
    shipping_responsibility shipping_responsibility
    timestamptz valid_until
    quotation_status status
    uuid created_by FK
    timestamptz created_at
    timestamptz updated_at
  }

  quotation_decisions {
    uuid id PK
    uuid quotation_id FK,UK "1:0..1 per quotation"
    uuid buyback_request_id FK
    text decision "accepted or rejected"
    uuid decided_by FK
    text rejection_reason
    timestamptz decided_at
  }

  buyback_status_history {
    uuid id PK
    uuid buyback_request_id FK
    buyback_status from_status
    buyback_status to_status
    text note
    uuid changed_by FK
    timestamptz created_at
  }

  brands ||--o{ device_models : "has model"
  device_categories ||--o{ device_models : "classifies model"
  device_categories ||--o{ buyback_requests : "categorizes"
  brands |o--o{ buyback_requests : "brands"
  buyback_requests ||--o{ buyback_request_images : "attaches photo"
  buyback_requests ||--o{ quotations : "receives offer"
  quotations ||--o| quotation_decisions : "has decision"
  buyback_requests ||--o{ quotation_decisions : "tracks decision"
  buyback_requests ||--o{ buyback_status_history : "logs transition"
```

*(Note: `buyback_requests.user_id`, `quotations.created_by`, `quotation_decisions.decided_by`, and `buyback_status_history.changed_by` also reference `profiles.id`, shown in the Master ERD.)*

### Group 3: Inspection and Component Recovery

```mermaid
erDiagram
  buyback_requests {
    uuid id PK
    text reference_code UK
    buyback_status status
  }

  device_receipts {
    uuid id PK
    uuid buyback_request_id FK,UK "1:0..1 receipt"
    timestamptz received_at
    pickup_preference receipt_method
    text courier_or_collector
    text tracking_reference
    text package_condition
    uuid received_by FK
    text notes
    timestamptz created_at
  }

  device_inspections {
    uuid id PK
    uuid buyback_request_id FK,UK "1:0..1 inspection"
    uuid inspector_id FK
    timestamptz inspected_at
    text received_condition
    text physical_damage
    text power_status
    text functional_test_results
    text missing_components
    text restricted_device_identifier "Staff-only via RLS"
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
    uuid buyback_request_id FK,UK "1:0..1 recovery"
    uuid inspector_id FK
    timestamptz recovery_date
    numeric acquisition_cost_bdt
    numeric recovery_labor_cost_bdt
    boolean purchase_verified "Must be TRUE"
    text notes
    timestamptz created_at
  }

  recovered_components {
    uuid id PK
    uuid recovery_record_id FK
    uuid product_id FK "Nullable target product"
    text component_name
    uuid category_id FK "Nullable product category"
    integer quantity
    condition_grade condition_grade
    test_status test_status
    text test_notes
    numeric allocated_cost_bdt
    boolean added_to_inventory
    timestamptz created_at
  }

  buyback_requests ||--o| device_receipts : "logged in"
  buyback_requests ||--o| device_inspections : "inspected via"
  buyback_requests ||--o| recovery_records : "feeds recovery"
  recovery_records ||--o{ recovered_components : "yields part"
```

*(Note: `device_receipts.received_by`, `device_inspections.inspector_id`, and `recovery_records.inspector_id` reference `profiles.id`; `recovered_components.product_id` references `products.id`; `recovered_components.category_id` references `product_categories.id`.)*

### Group 4: Products and Inventory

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

  brands {
    uuid id PK
    text name UK
    text slug UK
  }

  products {
    uuid id PK
    text sku UK
    text slug UK
    text name
    uuid category_id FK
    uuid brand_id FK
    numeric price_bdt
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
    uuid source_buyback_id FK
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
    numeric unit_cost_bdt
    uuid source_buyback_id FK
    uuid reference_id "Polymorphic ref without FK"
    text reason
    uuid performed_by FK
    timestamptz created_at
  }

  product_categories ||--o{ products : "categorizes"
  brands |o--o{ products : "brands"
  products ||--o{ product_images : "has image"
  products ||--o{ product_compatibility : "compatible with"
  products ||--o{ inventory_movements : "logs movement"
```

### Group 5: Cart, Orders and Payments

```mermaid
erDiagram
  profiles {
    uuid id PK,FK
    text full_name
    text phone
  }

  products {
    uuid id PK
    text sku UK
    numeric price_bdt
    integer stock_qty
  }

  carts {
    uuid id PK
    uuid user_id FK,UK "1:0..1 cart per user"
    timestamptz created_at
    timestamptz updated_at
  }

  cart_items {
    uuid id PK
    uuid cart_id FK,UK "Unique with product_id"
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
    text customer_email
    jsonb shipping_address_snapshot
    text delivery_method
    text delivery_instructions
    numeric subtotal_bdt
    numeric delivery_fee_bdt
    numeric total_bdt
    numeric actual_shipping_cost_bdt
    order_status status
    boolean policy_accepted "Must be TRUE"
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
    numeric unit_price_bdt
    integer quantity
    numeric line_total_bdt
  }

  order_status_history {
    uuid id PK
    uuid order_id FK
    order_status from_status
    order_status to_status
    text note
    uuid changed_by FK
    timestamptz created_at
  }

  payments {
    uuid id PK
    text payable_type "order or buyback"
    uuid order_id FK "XOR with buyback_request_id"
    uuid buyback_request_id FK "XOR with order_id"
    payment_method payment_method
    numeric amount_bdt
    payment_status status
    text manual_reference
    uuid verified_by FK
    timestamptz paid_at
    text notes
    timestamptz created_at
    timestamptz updated_at
  }

  profiles ||--o| carts : "owns"
  carts ||--o{ cart_items : "contains"
  products ||--o{ cart_items : "referenced in"
  profiles ||--o{ orders : "places"
  orders ||--o{ order_items : "contains"
  products ||--o{ order_items : "ordered in"
  orders ||--o{ order_status_history : "logs status"
  profiles |o--o{ order_status_history : "updates status"
  orders |o--o{ payments : "paid via"
  profiles |o--o{ payments : "verifies"
```

### Group 6: Shipping and Refunds

```mermaid
erDiagram
  orders {
    uuid id PK
    text order_number UK
    order_status status
  }

  order_items {
    uuid id PK
    uuid order_id FK
    uuid product_id FK
    integer quantity
  }

  buyback_requests {
    uuid id PK
    text reference_code UK
    buyback_status status
  }

  shipments {
    uuid id PK
    text shippable_type "order, buyback_inbound, buyback_return"
    uuid order_id FK
    uuid buyback_request_id FK
    text courier_name
    text tracking_number
    shipping_responsibility shipping_responsibility
    numeric charged_to_customer_bdt
    numeric actual_cost_bdt
    text status
    timestamptz dispatched_at
    timestamptz delivered_at
    text notes
    uuid updated_by FK
    timestamptz created_at
    timestamptz updated_at
  }

  refunds {
    uuid id PK
    uuid order_id FK
    uuid requested_by FK
    text reason_category
    text customer_notes
    numeric eligible_max_bdt
    numeric requested_amount_bdt
    numeric approved_amount_bdt
    shipping_responsibility shipping_responsibility
    numeric return_shipping_cost_bdt
    text return_tracking_number
    refund_status status
    text admin_decision
    text admin_notes
    uuid decided_by FK
    timestamptz decided_at
    timestamptz refunded_at
    timestamptz created_at
    timestamptz updated_at
  }

  refund_items {
    uuid id PK
    uuid refund_id FK
    uuid order_item_id FK
    integer quantity
  }

  orders |o--o{ shipments : "dispatched via"
  buyback_requests |o--o{ shipments : "moved via"
  orders ||--o{ refunds : "has refund"
  refunds ||--o{ refund_items : "includes item"
  order_items ||--o{ refund_items : "referenced in"
```

*(Note: `shipments.updated_by`, `refunds.requested_by`, and `refunds.decided_by` reference `profiles.id`.)*

### Group 7: Customer Requests and Partnerships

```mermaid
erDiagram
  profiles {
    uuid id PK,FK
    text full_name
  }

  part_requests {
    uuid id PK
    uuid user_id FK "Nullable"
    text part_name
    text category_name
    text brand_model
    text specification
    integer quantity
    numeric max_budget_bdt
    text notes
    text contact_name
    text contact_phone
    text contact_email
    text status
    text admin_notes
    timestamptz created_at
    timestamptz updated_at
  }

  partner_applications {
    uuid id PK
    uuid user_id FK "Nullable"
    text business_name
    text contact_person
    text phone
    text email
    text location
    text_array repair_categories
    text estimated_monthly_demand
    text additional_info
    boolean contact_consent "Must be TRUE"
    text status
    text admin_notes
    uuid reviewed_by FK "Nullable"
    timestamptz created_at
    timestamptz updated_at
  }

  profiles |o--o{ part_requests : "submits"
  profiles |o--o{ partner_applications : "applies"
  profiles |o--o{ partner_applications : "reviews"
```

### Group 8: CMS, Notifications and Audit Logs

```mermaid
erDiagram
  profiles {
    uuid id PK,FK
    text full_name
  }

  site_settings {
    text key PK
    jsonb value
    uuid updated_by FK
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
    uuid updated_by FK
    timestamptz updated_at
  }

  notifications {
    uuid id PK
    uuid user_id FK
    text title
    text body
    text event_type
    text entity_type
    uuid entity_id "Polymorphic ref without FK"
    boolean is_read
    timestamptz created_at
  }

  audit_logs {
    uuid id PK
    uuid actor_id FK
    text action
    text entity_type
    text entity_id "Polymorphic ref without FK"
    jsonb old_values
    jsonb new_values
    jsonb metadata
    timestamptz created_at
  }

  contact_messages {
    uuid id PK "Standalone - no FK"
    text name
    text email
    text phone
    text subject
    text message
    text status
    text admin_notes
    timestamptz created_at
  }

  faqs {
    uuid id PK "Standalone - no FK"
    text category
    text question
    text answer
    integer sort_order
    boolean is_published
    timestamptz created_at
    timestamptz updated_at
  }

  profiles |o--o{ site_settings : "updates"
  profiles |o--o{ content_pages : "edits"
  profiles ||--o{ notifications : "receives"
  profiles |o--o{ audit_logs : "triggers"
```

---

## 3. Structural Summary (Cardinalities, Junctions & Standalone Tables)

### One-to-One (`1:1` / `1:0..1`) Relationships
1. `auth.users` — `profiles` (`profiles.id` is both PK and FK to `auth.users.id`)
2. `profiles` — `carts` (`carts.user_id` has a `UNIQUE` constraint)
3. `buyback_requests` — `device_receipts` (`device_receipts.buyback_request_id` is `UNIQUE`)
4. `buyback_requests` — `device_inspections` (`device_inspections.buyback_request_id` is `UNIQUE`)
5. `buyback_requests` — `recovery_records` (`recovery_records.buyback_request_id` is `UNIQUE`)
6. `quotations` — `quotation_decisions` (`quotation_decisions.quotation_id` is `UNIQUE`)

### Many-to-Many Junction / Associative Tables
1. `cart_items`: Connects `carts` and `products` (`UNIQUE (cart_id, product_id)`), storing `quantity`.
2. `order_items`: Connects `orders` and `products`, storing immutable purchase-time snapshots (`sku_snapshot`, `name_snapshot`, `condition_grade_snapshot`, `test_status_snapshot`, `unit_price_bdt`, `quantity`, `line_total_bdt`).
3. `refund_items`: Connects `refunds` and `order_items`, storing returned `quantity` per order line item.
4. `device_models`: Connects `brands` and `device_categories` (`UNIQUE (brand_id, name)`), classifying hardware models.

### Tables Without Explicit Foreign-Key Relationships
1. **`contact_messages`**: Completely standalone public inquiry inbox (0 outbound FKs, 0 inbound FKs).
2. **`faqs`**: Completely standalone CMS knowledge-base table (0 outbound FKs, 0 inbound FKs).

### Polymorphic Columns Without Formal Foreign Keys
- `inventory_movements.reference_id` (`UUID`): Stores a contextual reference ID (e.g., `order_id`) without an SQL `REFERENCES` constraint.
- `notifications.entity_id` (`UUID`): Paired with `entity_type` to point to orders, buybacks, or refunds without a rigid FK.
- `audit_logs.entity_id` (`TEXT`): Paired with `entity_type` to log changes across tables with either `UUID` or `TEXT` primary keys.
