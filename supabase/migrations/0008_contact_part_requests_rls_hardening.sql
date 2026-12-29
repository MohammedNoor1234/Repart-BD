-- RePart BD — Contact Messages & Part Requests RLS and Column-Level Privilege Hardening
-- Closes the three direct-PostgREST security findings identified during Phase 11 QA
-- without modifying existing migrations 0001–0007 or breaking legitimate form submissions.
--
-- Findings closed:
--   1. Anonymous / client direct INSERT into public.contact_messages with forged status/admin_notes.
--   2. Anonymous / client direct INSERT into public.part_requests with forged status/admin_notes.
--   3. Owning customer direct SELECT of admin_notes on public.part_requests (explicit or SELECT *).
--
-- Design follows supabase/migrations/0005_partner_rls_hardening.sql:
--   * Table-level grants in PostgreSQL combine additively with column-level grants, so we
--     REVOKE ALL table-level privileges from PUBLIC, anon, and authenticated FIRST.
--   * Public form submissions (anon & authenticated) receive INSERT ONLY on non-internal columns,
--     so PostgreSQL applies DEFAULT 'new' / DEFAULT 'submitted' and DEFAULT '' automatically.
--   * Internal `admin_notes` is excluded from INSERT, SELECT, and UPDATE grants for PUBLIC, anon,
--     and authenticated. Verified staff Server Actions/queries access `admin_notes` via service_role.
--   * Hardened INSERT RLS policies enforce default values as defense-in-depth.

-- ============================================================================
-- 1. PUBLIC.CONTACT_MESSAGES — HARDEN INSERT RLS POLICY & COLUMN PRIVILEGES
-- ============================================================================
-- Exact columns from 0001_initial_schema.sql:
--   id, name, email, phone, subject, message, status (DEFAULT 'new'),
--   admin_notes (DEFAULT ''), created_at (DEFAULT NOW())

DROP POLICY IF EXISTS "Public submit contact messages" ON public.contact_messages;
CREATE POLICY "Public submit contact messages"
  ON public.contact_messages FOR INSERT
  WITH CHECK (
    status = 'new'
    AND (admin_notes IS NULL OR admin_notes = '')
  );

-- Remove table-level privileges inherited from PUBLIC or Supabase default schema grants.
REVOKE ALL PRIVILEGES ON TABLE public.contact_messages FROM PUBLIC, anon, authenticated;

-- Allow guests and signed-in users to submit ONLY public inquiry fields.
-- `id`, `status`, `admin_notes`, and `created_at` are omitted so DB defaults apply.
GRANT INSERT (
  name,
  email,
  phone,
  subject,
  message
) ON TABLE public.contact_messages TO anon, authenticated;

-- Keep anon completely blocked from reading, updating, or deleting contact_messages.
-- For authenticated sessions (still gated by RLS `public.is_staff()`), allow SELECT on
-- non-internal columns only and UPDATE on `status` only.
-- Staff Server Actions/queries read and update `admin_notes` strictly via service_role.
GRANT SELECT (
  id,
  name,
  email,
  phone,
  subject,
  message,
  status,
  created_at
) ON TABLE public.contact_messages TO authenticated;

GRANT UPDATE (
  status
) ON TABLE public.contact_messages TO authenticated;

-- Existing staff RLS policies remain enforced:
--   SELECT: "Staff view and manage contact messages" (USING public.is_staff())
--   UPDATE: "Staff update contact messages" (USING/WITH CHECK public.is_staff())
--   INSERT: hardened policy above

-- ============================================================================
-- 2. PUBLIC.PART_REQUESTS — HARDEN INSERT RLS POLICY & COLUMN PRIVILEGES
-- ============================================================================
-- Exact columns from 0001_initial_schema.sql:
--   id, user_id, part_name, category_name, brand_model, specification (DEFAULT ''),
--   quantity (DEFAULT 1), max_budget_bdt, notes (DEFAULT ''), contact_name,
--   contact_phone, contact_email, status (DEFAULT 'submitted'),
--   admin_notes (DEFAULT ''), created_at (DEFAULT NOW()), updated_at (DEFAULT NOW())

DROP POLICY IF EXISTS "Anyone authenticated or public route creates part requests" ON public.part_requests;
CREATE POLICY "Anyone authenticated or public route creates part requests"
  ON public.part_requests FOR INSERT
  WITH CHECK (
    (user_id IS NULL OR user_id = auth.uid())
    AND status = 'submitted'
    AND (admin_notes IS NULL OR admin_notes = '')
  );

-- Remove table-level privileges inherited from PUBLIC or Supabase default schema grants.
REVOKE ALL PRIVILEGES ON TABLE public.part_requests FROM PUBLIC, anon, authenticated;

-- Allow guests (user_id IS NULL) and signed-in customers (user_id = auth.uid()) to submit
-- ONLY customer-supplied request columns. `status` and `admin_notes` use DB defaults.
GRANT INSERT (
  user_id,
  part_name,
  category_name,
  brand_model,
  specification,
  quantity,
  max_budget_bdt,
  notes,
  contact_name,
  contact_phone,
  contact_email
) ON TABLE public.part_requests TO anon, authenticated;

-- Keep anon completely blocked from reading, updating, or deleting part_requests.
-- Owning customers (and staff JWTs under RLS) may SELECT customer-safe columns ONLY.
-- `admin_notes` is strictly revoked from PUBLIC, anon, and authenticated (blocks both
-- explicit `SELECT admin_notes` and `SELECT *`).
GRANT SELECT (
  id,
  user_id,
  part_name,
  category_name,
  brand_model,
  specification,
  quantity,
  max_budget_bdt,
  notes,
  contact_name,
  contact_phone,
  contact_email,
  status,
  created_at,
  updated_at
) ON TABLE public.part_requests TO authenticated;

-- Direct staff JWTs (gated by RLS `public.is_staff()`) may update `status` only.
-- Private `admin_notes` updates flow exclusively through verified staff Server Actions (service_role).
GRANT UPDATE (
  status
) ON TABLE public.part_requests TO authenticated;

-- Existing RLS policies remain enforced:
--   SELECT: "Users view own part requests; staff views all" (USING user_id = auth.uid() OR public.is_staff())
--   UPDATE: "Staff manage part requests" (USING/WITH CHECK public.is_staff())
--   INSERT: hardened policy above
--
-- Note: `service_role` retains full table privileges and BYPASSRLS (unchanged).
