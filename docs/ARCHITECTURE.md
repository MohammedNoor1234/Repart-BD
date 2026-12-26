# RePart BD — System Architecture & SD3 Technical Diagrams

## 1. System Architecture Overview

RePart BD uses a three-tier serverless web architecture designed for Vercel (Next.js App Router) and Supabase (PostgreSQL + Auth + Storage + Row Level Security).

```mermaid
flowchart LR
  subgraph Client["Client Browser (Responsive Web UI)"]
    PublicUI["Public Pages & Marketplace\n(/, /parts, /sell-electronics)"]
    CustUI["Customer Portal\n(/dashboard, /cart, /checkout, /track-request)"]
    AdminUI["Admin & Technician Console\n(/admin/*)"]
  end

  subgraph NextServer["Next.js App Router Server Layer"]
    RSC["Server Components (SSR)"]
    Actions["Server Actions & Route Handlers\n(Zod Validation, Price Re-calculation)"]
    AuthGuard["Server Role & Session Guard"]
  end

  subgraph Supabase["Supabase Backend"]
    Auth["Supabase Auth (JWT + Cookies)"]
    PG["PostgreSQL Database\n(37 Normalized Tables + Atomic RPCs + RLS)"]
    Storage["Supabase Storage\n(product-images, buyback-photos, inspection-evidence)"]
  end

  PublicUI --> RSC
  CustUI --> Actions
  AdminUI --> AuthGuard
  AuthGuard --> Actions
  RSC --> PG
  Actions --> PG
  Actions --> Auth
  Actions --> Storage
```

### Key Architectural Decisions (Simple Explanation for SD3 Defense)
1. **Why Next.js App Router + Server Components?** Product listings and CMS pages render directly on the server for fast load times and real SEO metadata, while sensitive operations (checkout totals, admin role verification, stock deductions) run strictly on the server so users cannot tamper with prices or roles in browser DevTools.
2. **Why `NUMERIC(12, 2)` instead of `FLOAT`?** Floating-point math causes rounding errors (`0.1 + 0.2 !== 0.3`). Financial columns in BDT use exact PostgreSQL `NUMERIC(12, 2)`.
3. **Why Separate `condition_grade` (A–E) and `test_status`?** A part can be Grade B (cosmetic defect) while `tested_working`, or Grade C while `untested`. Keeping them separate prevents misleading claims.
4. **Why Row Level Security (RLS) + Server Guards?** Even if someone guesses an API route or queries Supabase directly, PostgreSQL RLS ensures customers only read their own requests, orders, and addresses, and only staff (`admin` / `technician`) can view internal inspection records (like IMEI/serial verification).

---

## 2. Use-Case Diagram

```mermaid
flowchart LR
  Seller["Seller / General Customer"]
  Buyer["Buyer / Technician"]
  Partner["Repair Shop Partner"]
  Admin["Admin / Technician"]

  subgraph System["RePart BD Platform"]
    UC1(("Register / Login"))
    UC2(("Submit Damaged Device"))
    UC3(("Track Buyback & Accept/Reject Offer"))
    UC4(("Browse & Filter Spare Parts"))
    UC5(("Cart, Checkout & Manual Payment"))
    UC6(("Request Unavailable Part"))
    UC7(("Apply for Repair Shop Partnership"))
    UC8(("Submit Return / Refund Request"))
    UC9(("Inspect Device & Issue Quotations"))
    UC10(("Recover Components into Inventory"))
    UC11(("Manage Orders, Refunds & Shipments"))
    UC12(("Edit CMS Pages, FAQs & Site Settings"))
  end

  Seller --> UC1
  Seller --> UC2
  Seller --> UC3
  Buyer --> UC1
  Buyer --> UC4
  Buyer --> UC5
  Buyer --> UC6
  Buyer --> UC8
  Partner --> UC7
  Partner --> UC4
  Admin --> UC9
  Admin --> UC10
  Admin --> UC11
  Admin --> UC12
```

---

## 3. Entity Relationship Diagram (Core Domain)

```mermaid
erDiagram
  PROFILES ||--o{ USER_ROLES : has
  PROFILES ||--o{ ADDRESSES : saves
  PROFILES ||--o{ BUYBACK_REQUESTS : submits
  PROFILES ||--o{ ORDERS : places

  DEVICE_CATEGORIES ||--o{ BUYBACK_REQUESTS : classifies
  BUYBACK_REQUESTS ||--o{ BUYBACK_REQUEST_IMAGES : includes
  BUYBACK_REQUESTS ||--o{ QUOTATIONS : receives
  QUOTATIONS ||--o| QUOTATION_DECISIONS : resolved_by
  BUYBACK_REQUESTS ||--o| DEVICE_RECEIPTS : logged_in
  BUYBACK_REQUESTS ||--o| DEVICE_INSPECTIONS : inspected_by
  BUYBACK_REQUESTS ||--o| RECOVERY_RECORDS : feeds
  RECOVERY_RECORDS ||--o{ RECOVERED_COMPONENTS : yields
  RECOVERED_COMPONENTS }o--o| PRODUCTS : stocks

  PRODUCT_CATEGORIES ||--o{ PRODUCTS : categorizes
  BRANDS ||--o{ PRODUCTS : manufactures
  PRODUCTS ||--o{ PRODUCT_IMAGES : displays
  PRODUCTS ||--o{ PRODUCT_COMPATIBILITY : fits
  PRODUCTS ||--o{ INVENTORY_MOVEMENTS : tracks

  ORDERS ||--|{ ORDER_ITEMS : contains
  PRODUCTS ||--o{ ORDER_ITEMS : referenced_in
  ORDERS ||--o{ PAYMENTS : paid_via
  ORDERS ||--o{ SHIPMENTS : shipped_via
  ORDERS ||--o{ REFUNDS : may_have
  REFUNDS ||--|{ REFUND_ITEMS : covers
```

---

## 4. Low-Fidelity Wireframes (Week 1 Blueprint)

### A. Homepage (`/`) — Attio-Inspired Architectural Grid
```text
+-----------------------------------------------------------------------+
| [Logo] RePart BD   Marketplace  Sell Device  Track  Partners  [Cart][In]|
+-----------------------------------------------------------------------+
| Eyebrow: BANGLADESH ELECTRONICS RECOVERY & SPARE PARTS                |
| H1: Old Electronics. Useful Parts. Less Waste.                        |
| Supporting copy...                                                    |
| [Sell Your Electronics (#309D4B)]   [Browse Spare Parts]              |
+-----------------------+-----------------------+-----------------------+
| KPI / Transparency 01 | KPI / Transparency 02 | KPI / Transparency 03 |
+-----------------------+-----------------------+-----------------------+
| Featured Categories (6-cell 1px hairline bento grid)                  |
+-----------------------------------------------------------------------+
| Featured Parts from Database (Grade Badge + Test Status + BDT Price)  |
+-----------------------------------------------------------------------+
| How It Works: Selling Devices  |  How It Works: Buying Graded Parts   |
+-----------------------------------------------------------------------+
| Condition Grading Matrix (A / B / C / D / E transparent specs)        |
+-----------------------------------------------------------------------+
| Repair-Shop Partnership Banner (#171719) + Crimson Highlight (#A8323B)|
+-----------------------------------------------------------------------+
| FAQ Accordion (CMS-managed) & Trust/Safety Links                      |
+-----------------------------------------------------------------------+
| Footer (Nav, Support Hub Address in Dhaka, Legal & Policies)          |
+-----------------------------------------------------------------------+
```

### B. Marketplace (`/parts`)
```text
+-------------------+---------------------------------------------------+
| Filters Sidebar   | Search Bar + Sort (Newest, Price Asc/Desc)        |
| - Category        | +-------------------+ +-------------------+       |
| - Brand           | | [Img] Grade A     | | [Img] Grade B     |       |
| - Condition A-E   | | Tested Working    | | Disclosed Defect  |       |
| - Test Status     | | Title / SKU       | | Title / SKU       |       |
| - Price Range BDT | | BDT 1,650   [Add] | | BDT 3,400   [Add] |       |
| - In Stock Only   | +-------------------+ +-------------------+       |
+-------------------+---------------------------------------------------+
```

### C. Sell Electronics (`/sell-electronics`) & Admin Console (`/admin`)
- Multi-step wizard: Device Info -> Faults & Power -> Photos & Wipe Checklist -> Pickup/Policy Confirmation -> Unique Reference (`RPB-YYMMDD-XXXX`).
- Admin Console: Left fixed sidebar (`Overview`, `Buybacks`, `Inspections & Recovery`, `Products`, `Inventory`, `Orders`, `Refunds`, `Requests & Partners`, `CMS & Settings`, `Reports`).
