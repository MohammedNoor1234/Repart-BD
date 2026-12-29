# Staging write tests (migration 0008 + 0007)

Adversarial, **write-side** tests for the two hardening migrations, designed to
run on a **Supabase branch** (or any non-production Postgres) and prove that the
security fixes actually hold — without touching production data.

## What is tested

**Migration 0008 — `contact_messages` / `part_requests` RLS + column grants**
- A1 — anon can insert only public columns; DB defaults (`status='new'`,
  `admin_notes=''`) are applied by the server, not the client.
- A2 — anon forging `status='read'` / a private `admin_notes` is **rejected**.
- A3 — anon writing the `admin_notes` column (even `''`) is **rejected**.
- A4 — anon has **no read** access to `contact_messages` or `part_requests`.
- B1 — an authenticated customer inserts a part request for **their** `user_id`.
- B2 — the same customer forging another user's `user_id` or forged `status`/`admin_notes` → rejected (`42501`).
- B3 — a customer cannot read `admin_notes` — neither `SELECT admin_notes`
  nor `SELECT *` (explicit column revocation, not just the RLS policy).
- B4 — a customer's status `UPDATE` affects **0 rows** (staff-only policy).
- B5 — `service_role` can read and write `admin_notes` (the app's staff path).
- B6 — objective grant matrix via `information_schema.column_privileges` (scoped to `public`).

**Migration 0007 — refund trigger + `cancel_order_atomic`**
- C1 — a refund for an order with **no verified paid payment** cannot be marked
  `refunded` (raises `no verified paid payment`).
- C2 — a refund **exceeding the paid total** is rejected.
- C3 — a valid refund (≤ paid total) succeeds and stamps `refunded_at`.
- C4 — **cumulative** refunds across an isolated test order (`ORD-CUM`) are capped at the paid total.
- D0 — `anon` is denied `EXECUTE` on `cancel_order_atomic`.
- D1 — customer cancellation restores product stock **exactly once**, cancels
  only the pending payment, and writes an order-status-history row.
- D2 — a **double** cancel of the same order is rejected.
- D3 — a customer **cannot** cancel an order past `pending_confirmation`.
- D4 — a staff cancel of a confirmed order (executed as `authenticated` with admin JWT claims, matching migration 0007's `GRANT EXECUTE ... TO authenticated`) restores stock and **leaves a paid payment untouched**.
- D5 — a customer **cannot** cancel another user's order.

## Safety

- Runs inside a **single transaction** that ends with `ROLLBACK`: zero fixture rows, stock deltas, or status changes persist.
- Creates **no temporary roles** and uses `SET LOCAL ROLE` so role switches revert automatically even if a statement fails (compatible with real Supabase branches where `postgres` is not `SUPERUSER`).
- Every "expected to fail" case is asserted: if a forbidden write *succeeds*, the
  script raises a `FAIL …` exception and **aborts** (non-zero exit), it does not
  silently pass.
- On a real failure you'll see a `FAIL <id> …` NOTICE followed by a `RAISE
  EXCEPTION` that stops the run — that is the desired behavior.

## How to run

### Option A — Supabase branch (recommended, production-like RLS + `auth.uid()`)
1. `supabase branch create repart-0008-0007-test`
2. Apply migrations through 0008 on the branch (or `supabase db reset` from the
   migrations folder if you have the CLI + a local supabase install).
3. Get the branch DB URL: `supabase branch get-url repart-0008-0007-test`
4. Run the write tests (as the `postgres` role):

   ```bash
   export DATABASE_URL="$(supabase branch get-url repart-0008-0007-test)"
   psql "$DATABASE_URL" \
     -v ON_ERROR_STOP=1 \
     -f supabase/staging_tests/01_migration_0008_0007_write_tests.sql
   ```

5. Expected final output: `ALL 0008 + 0007 WRITE TESTS PASSED`.
6. `supabase branch delete repart-0008-0007-test` when done.

### Option B — plain PostgreSQL / Docker (no Supabase)
```bash
# 1. one-time local Postgres (skip if you already have one)
docker run -d --name repart-pg -e POSTGRES_PASSWORD=pw -p 5432:5432 postgres:16

# 2. apply the Supabase stubs (auth/storage schemas, roles, auth.uid())
psql "postgresql://postgres:pw@localhost/repart" \
  -v ON_ERROR_STOP=1 -f supabase/staging_tests/00_supabase_stubs_for_local_postgres.sql

# 3. apply the real migrations in order
for f in supabase/migrations/000*.sql; do
  psql "postgresql://postgres:pw@localhost/repart" \
    -v ON_ERROR_STOP=1 -f "$f"
done

# 4. run the write tests
psql "postgresql://postgres:pw@localhost/repart" \
  -v ON_ERROR_STOP=1 -f supabase/staging_tests/01_migration_0008_0007_write_tests.sql
```

## Files

- `00_supabase_stubs_for_local_postgres.sql` — Option B bootstrap only. Skip on a branch.
- `01_migration_0008_0007_write_tests.sql` — the actual write tests (run this).
