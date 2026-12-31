# RePart BD — Final Release & Handover Guide (Batches 16–20)

**Last Updated:** 2026-12-31  
**Production URL:** `https://repart-bd.vercel.app`  
**Staging Supabase Project:** `mgpzvnqutyhgoqpphwig`  
**Database Migrations Live (Staging + Production):** `0001–0014`

---

## 1. Batch 16 — Production Readiness Summary

- **Database:** Migrations `0001–0014` are applied and verified in **both** Staging (`mgpzvnqutyhgoqpphwig`) and Production. `0014` SHA-256: `7D507DC4AAE3C59AC064ABCB9277CB77C8E79454185069ACFF5D1F4DC22DCC0B`.
- **Readiness CLI:** Run `node scripts/check-readiness.mjs` (read-only; prints `SET`/`MISSING` only, never secret values). Add `--strict` in CI to fail if core Supabase vars are missing.
- **Health Endpoint:** `GET /api/health` returns `{ status, service, checks: { database }, timestamp }` with `no-store` caching and zero secret/version exposure.
- **Backup & Rollback:** Documented in [BACKUP_AND_RECOVERY.md](./BACKUP_AND_RECOVERY.md).
- **Payments & Couriers:** Cash on Delivery, Hub Pickup, manual MFS/bank verification, and manual courier tracking are **active**. Automated bKash, Nagad, SSLCommerz, Card, Steadfast, and Pathao adapters fail closed honestly until real merchant credentials are configured.

## 2. Batch 17 — Security & Reliability

- HTTP security headers in `next.config.ts`: CSP, HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.
- Rate limiting (`src/lib/server/rate-limit.ts`) covers contact, part requests, repairs, seller/partner applications, login/signup/resend, payment initiation, AI support, reviews, coupon preview, disputes, wishlist sync, and preferences (trusted Vercel edge IP precedence + 4s timeouts + Upstash Redis when configured).
- `product_reviews` column grants exclude `admin_notes`, `moderated_by`, `user_id`, and `order_id` from both `anon` and `authenticated`.
- `coupons` and `notification_outbox` revoke all privileges from `PUBLIC, anon, authenticated`.
- `operational_disputes` excludes internal `admin_notes`, `assigned_to`, and `resolved_by` from `authenticated`, enforces one open dispute per `(opened_by, entity_type, entity_id)`, and validates category per entity type.
- Partial refunds never reverse full-order coupons/loyalty points; full refunds & cancellations reverse idempotently.
- Payment webhook replay ledger claims as `'failed'` first, checks `payload_hash`, enforces 30s lease CAS reclaim, and triggers best-effort loyalty earning on `'verified'`.
- Admin notes are redacted to `has_admin_notes` booleans inside `audit_logs`.
- **Known Advisory:** `zod@3.25.76` (`<4.6.6`, major upgrade to `zod@4.x`) affects 26 validation files. Upgrade in a dedicated PR (`npm audit fix --force` must NOT be run blindly).

## 3. Batch 18 — Performance & SEO

- Image optimization enabled with `formats: ['image/avif', 'image/webp']` in `next.config.ts`.
- Canonical origin resolver (`src/lib/seo/site-url.ts`) prevents `localhost:3000` leaks in production sitemaps, `robots.txt`, and metadata.
- Dynamic `src/app/sitemap.ts` now emits live published `/parts/[slug]` and `/categories/[category]` URLs alongside core public routes (falls back cleanly if DB is unavailable).
- XSS-safe JSON-LD (`src/lib/seo/json-ld.ts`, escapes `<` to `\u003c`):
  - `Organization` + `WebSite` (`SearchAction`) in `src/app/layout.tsx`.
  - `Product` schema on `/parts/[slug]` (emits `aggregateRating` **only** when verified `reviewCount > 0`).
- `metadataBase`, Open Graph product image metadata, and Twitter Card metadata added.
- Route-level `loading.tsx` skeletons and `src/app/error.tsx` boundary added across key customer/catalog routes.

## 4. Batch 19 — Landing Page & UX Polish

- Preserved the RePart BD Editorial Warm Paper visual identity (`#F8F6F2`, Instrument Serif, `#171717`, `#A83D42`, `#849B83`).
- Added a responsive hero **quick search bar** submitting directly to `/parts?q=...`.
- Added honest service trust cues (`Graded A–E with test notes`, `Dhaka & BD courier`) and direct hero links to `/repairs` and `/seller/apply`.
- Added a **4-door Services & Journeys Hub** right after Featured Spare Parts highlighting **Book a Repair**, **Request a Part**, **Become a Seller**, and **Repair Shop Partners**.
- Added **Become a Seller** to the mobile navigation drawer and confirmed all footer links expose `/repairs`, `/seller/apply`, `/categories`, and `/partners`.

## 5. Batch 20 — QA Matrix & Post-Deployment Smoke Tests

### Verified Local 8-Viewport Responsive Audit (`next start` on `127.0.0.1:3000`)
- Viewports: `320`, `360`, `375`, `390`, `430`, `768`, `1024`, `1280` × 14 core public routes (`112` combinations).
- Result: **`0` horizontal overflows**, **`0` JSON-LD parse issues**, **`0` console errors**, **`0` page errors**.
- Endpoint checks: `/api/health` (`200`, CSP/HSTS/`nosniff`), `/sitemap.xml` (`200`, `28` live routes), `/robots.txt` (`200`), `/manifest.webmanifest` (`200`).
- *Reminder for Vercel:* Confirm `NEXT_PUBLIC_SITE_URL=https://repart-bd.vercel.app` is set in Vercel Production env vars so `sitemap.xml`, `robots.txt`, and canonicals always emit the live HTTPS origin.

### Post-Deployment Smoke-Test Checklist (Run on `https://repart-bd.vercel.app` after Vercel deploys)
1. `GET /api/health` → HTTP `200`, `status: "ok"`, `checks.database: "ok"`.
2. `GET /sitemap.xml` & `GET /robots.txt` → origin is `https://repart-bd.vercel.app` (never `localhost`).
3. Homepage (`/`) → hero search submits to `/parts?q=dell`; Featured Parts, 4-door Services Hub, FAQ, and 6-step How It Works render cleanly on desktop and `320–430px` mobile.
4. Product detail (`/parts/[slug]`) → Verified Reviews section shows real empty/approved state (no placeholder ratings), Wishlist heart toggles cleanly, `application/ld+json` `Product` block parses validly.
5. Guest route guards → `/dashboard`, `/admin`, `/admin/reviews`, `/admin/coupons`, `/admin/disputes`, `/seller` redirect guests to `/auth/login`.
6. Floating AI support widget → opens on public pages without clipping at `320px`, hides on `/auth/login`.
7. Signed-in smoke check (Staging accounts on Staging **only**): customer `/dashboard?tab=preferences`, wishlist sync, order discount preview, dispute form on `/orders/[id]`; admin `/admin/reviews`, `/admin/coupons`, `/admin/disputes`.

### Remaining Owner Follow-Ups (Post-Launch)
- Configure optional production credentials (`UPSTASH_REDIS_REST_*`, `TURNSTILE_SECRET_KEY`, `RESEND_API_KEY`/`EMAIL_FROM_ADDRESS`, `BD_SMS_*`, `WHATSAPP_*`, live payment/courier keys, `ERROR_MONITORING_WEBHOOK_URL`) when ready to activate external providers.
- Schedule a dedicated branch for `zod@4.x` migration and test `@hookform/resolvers` compatibility.
- Keep `00_supabase_stubs_for_local_postgres.sql` strictly for local Docker/plain Postgres — never run it on Supabase Staging or Production.
