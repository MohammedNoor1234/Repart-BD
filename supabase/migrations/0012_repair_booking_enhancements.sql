-- RePart BD — Additive Extension Migration 0012 (Batch 5.1 Hardened Draft)
-- DRAFT ONLY — DO NOT APPLY TO STAGING OR PRODUCTION WITHOUT EXPLICIT APPROVAL.
-- Does NOT modify already-applied migrations 0001–0011.
--
-- Addresses all findings from the Batch 5 pre-application safety review:
--   1. Drops stale 0003 (client delivery fee) and 0004/0007 (11-arg) create_order_atomic()
--      overloads before installing the single authoritative 12-arg function.
--   2. Binds repair_photos & storage.objects policies to <rj.user_id>/<rj.id>/ path prefix,
--      active account status, and role-scoped SECURITY DEFINER helpers (no cross-user IDOR,
--      no 42501 policy-subquery failure on restricted repair_jobs columns).
--   3. Removes direct authenticated INSERT on repair_status_history (strictly server/RPC written)
--      and adds status CHECK constraints.
--   4. Hardens enforce_repair_job_update_scope() trigger (uses auth.role() = 'service_role'
--      or is_admin(), never SECURITY DEFINER current_user; locks all metadata/contact/assignment/
--      pricing columns and privileged/terminal statuses for technicians).
--   5. Adds strict DB-side validation to submit_repair_booking().
--   6. Implements concurrent-safe atomic idempotency (ON CONFLICT DO NOTHING) and strict
--      per-element JSONB quantity/UUID validation before sorted FOR UPDATE locking.
--   7. Wraps all statements inside BEGIN; ... COMMIT; and issues NOTIFY pgrst, 'reload schema';.

BEGIN;

-- ============================================================================
-- 1. EXTEND public.repair_jobs (ADDITIVE, BACKWARD-COMPATIBLE WITH 0009)
-- ============================================================================

ALTER TABLE public.repair_jobs
  ADD COLUMN IF NOT EXISTS device_category TEXT NOT NULL DEFAULT 'Other Electronics',
  ADD COLUMN IF NOT EXISTS brand_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS model_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS contact_whatsapp TEXT,
  ADD COLUMN IF NOT EXISTS service_method TEXT NOT NULL DEFAULT 'dropoff',
  ADD COLUMN IF NOT EXISTS preferred_date DATE,
  ADD COLUMN IF NOT EXISTS work_performed TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS parts_used TEXT NOT NULL DEFAULT '';

ALTER TABLE public.repair_jobs
  DROP CONSTRAINT IF EXISTS chk_repair_jobs_service_method;
ALTER TABLE public.repair_jobs
  ADD CONSTRAINT chk_repair_jobs_service_method CHECK (
    service_method IN ('dropoff', 'pickup', 'courier')
  );

ALTER TABLE public.repair_jobs
  DROP CONSTRAINT IF EXISTS chk_repair_jobs_contact_whatsapp;
ALTER TABLE public.repair_jobs
  ADD CONSTRAINT chk_repair_jobs_contact_whatsapp CHECK (
    contact_whatsapp IS NULL
    OR contact_whatsapp ~ '^(?:\+?88)?01[3-9][0-9]{8}$'
  );

ALTER TABLE public.repair_jobs
  DROP CONSTRAINT IF EXISTS repair_jobs_status_check;
ALTER TABLE public.repair_jobs
  ADD CONSTRAINT repair_jobs_status_check CHECK (
    status IN (
      'submitted',
      'under_review',
      'accepted',
      'rejected',
      'scheduled',
      'assigned_technician',
      'intake',
      'diagnosing',
      'awaiting_parts',
      'awaiting_customer_approval',
      'assigned_partner',
      'in_repair',
      'qa_testing',
      'ready',
      'completed',
      'cancelled'
    )
  );

-- ============================================================================
-- 2. IMMUTABLE REPAIR STATUS HISTORY TABLE (NO DIRECT AUTHENTICATED WRITES)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.repair_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  repair_job_id UUID NOT NULL REFERENCES public.repair_jobs(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  is_customer_visible BOOLEAN NOT NULL DEFAULT TRUE,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_repair_history_from_status CHECK (
    from_status IS NULL OR from_status IN (
      'submitted', 'under_review', 'accepted', 'rejected', 'scheduled',
      'assigned_technician', 'intake', 'diagnosing', 'awaiting_parts',
      'awaiting_customer_approval', 'assigned_partner', 'in_repair',
      'qa_testing', 'ready', 'completed', 'cancelled'
    )
  ),
  CONSTRAINT chk_repair_history_to_status CHECK (
    to_status IN (
      'submitted', 'under_review', 'accepted', 'rejected', 'scheduled',
      'assigned_technician', 'intake', 'diagnosing', 'awaiting_parts',
      'awaiting_customer_approval', 'assigned_partner', 'in_repair',
      'qa_testing', 'ready', 'completed', 'cancelled'
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_repair_status_history_job
  ON public.repair_status_history (repair_job_id, created_at ASC);

ALTER TABLE public.repair_status_history ENABLE ROW LEVEL SECURITY;

-- Strictly read-only for authenticated users; writes occur solely via
-- submit_repair_booking() SECURITY DEFINER RPC or verified service_role Server Actions.
REVOKE ALL PRIVILEGES ON TABLE public.repair_status_history FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.repair_status_history TO authenticated;

-- ============================================================================
-- 3. REPAIR PHOTOS BUCKET & METADATA TABLE
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'repair-photos',
  'repair-photos',
  FALSE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.repair_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  repair_job_id UUID NOT NULL REFERENCES public.repair_jobs(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL UNIQUE,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_repair_photos_storage_path CHECK (
    storage_path !~ '\.\.'
    AND storage_path ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-z._-]+\.(jpg|jpeg|png|webp)$'
  )
);

CREATE INDEX IF NOT EXISTS idx_repair_photos_job
  ON public.repair_photos (repair_job_id, created_at ASC);

ALTER TABLE public.repair_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.repair_photos FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.repair_photos TO authenticated;

-- ============================================================================
-- 4. SECURITY DEFINER ACCESS HELPERS & CROSS-TABLE POLICIES
-- ============================================================================
-- Created AFTER public.repair_status_history and public.repair_photos so LANGUAGE sql
-- bodies resolve every relation at creation time. Because repair_jobs.assigned_technician_id
-- is intentionally revoked from authenticated column SELECT, cross-table policies delegate
-- ownership checks to these narrowly scoped boolean helpers (avoiding 42501).

CREATE OR REPLACE FUNCTION public.can_access_repair_job(
  target_job_id UUID,
  include_owner BOOLEAN DEFAULT TRUE
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.repair_jobs rj
    WHERE rj.id = target_job_id
      AND (
        public.is_admin()
        OR (include_owner AND rj.user_id = auth.uid())
        OR (public.has_role('technician') AND rj.assigned_technician_id = auth.uid())
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.can_use_repair_photo_path(
  target_job_id UUID,
  target_path TEXT,
  require_active_profile BOOLEAN DEFAULT FALSE
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT target_path IS NOT NULL
    AND target_path !~ '\.\.'
    AND target_path ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-z._-]+\.(jpg|jpeg|png|webp)$'
    AND (
      NOT require_active_profile
      OR EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid() AND p.account_status = 'active'
      )
    )
    AND EXISTS (
      SELECT 1
      FROM public.repair_jobs rj
      WHERE rj.id = target_job_id
        AND rj.user_id IS NOT NULL
        AND (storage.foldername(target_path))[1] = rj.user_id::TEXT
        AND (storage.foldername(target_path))[2] = rj.id::TEXT
        AND (
          public.is_admin()
          OR rj.user_id = auth.uid()
          OR (public.has_role('technician') AND rj.assigned_technician_id = auth.uid())
        )
    );
$$;

CREATE OR REPLACE FUNCTION public.can_read_repair_storage_object(object_name TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.repair_photos rp
    JOIN public.repair_jobs rj ON rj.id = rp.repair_job_id
    WHERE rp.storage_path = object_name
      AND rj.user_id IS NOT NULL
      AND (storage.foldername(object_name))[1] = rj.user_id::TEXT
      AND (storage.foldername(object_name))[2] = rj.id::TEXT
      AND (
        public.is_admin()
        OR rj.user_id = auth.uid()
        OR (public.has_role('technician') AND rj.assigned_technician_id = auth.uid())
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.can_upload_repair_storage_object(object_name TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND object_name IS NOT NULL
    AND object_name !~ '\.\.'
    AND object_name ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-z._-]+\.(jpg|jpeg|png|webp)$'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.account_status = 'active'
    )
    AND EXISTS (
      SELECT 1
      FROM public.repair_jobs rj
      WHERE rj.user_id IS NOT NULL
        AND (storage.foldername(object_name))[1] = rj.user_id::TEXT
        AND (storage.foldername(object_name))[2] = rj.id::TEXT
        AND (
          public.is_admin()
          OR rj.user_id = auth.uid()
          OR (public.has_role('technician') AND rj.assigned_technician_id = auth.uid())
        )
    );
$$;

REVOKE ALL ON FUNCTION public.can_access_repair_job(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_repair_job(UUID, BOOLEAN) TO authenticated;

REVOKE ALL ON FUNCTION public.can_use_repair_photo_path(UUID, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_use_repair_photo_path(UUID, TEXT, BOOLEAN) TO authenticated;

REVOKE ALL ON FUNCTION public.can_read_repair_storage_object(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_read_repair_storage_object(TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.can_upload_repair_storage_object(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_upload_repair_storage_object(TEXT) TO authenticated;

DROP POLICY IF EXISTS "Repair history insert staff only" ON public.repair_status_history;
DROP POLICY IF EXISTS "Repair history select scoped by role" ON public.repair_status_history;
CREATE POLICY "Repair history select scoped by role"
  ON public.repair_status_history FOR SELECT
  USING (
    public.can_access_repair_job(repair_job_id, is_customer_visible)
  );

DROP POLICY IF EXISTS "Repair photos select scoped by role" ON public.repair_photos;
CREATE POLICY "Repair photos select scoped by role"
  ON public.repair_photos FOR SELECT
  USING (public.can_access_repair_job(repair_job_id, TRUE));

DROP POLICY IF EXISTS "Repair photos insert owner or staff" ON public.repair_photos;
CREATE POLICY "Repair photos insert owner or staff"
  ON public.repair_photos FOR INSERT
  WITH CHECK (
    uploaded_by = auth.uid()
    AND public.can_use_repair_photo_path(repair_job_id, storage_path, TRUE)
  );

DROP POLICY IF EXISTS "Repair photos storage read scoped" ON storage.objects;
CREATE POLICY "Repair photos storage read scoped"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'repair-photos'
    AND public.can_read_repair_storage_object(storage.objects.name)
  );

DROP POLICY IF EXISTS "Repair photos storage insert owner or staff" ON storage.objects;
CREATE POLICY "Repair photos storage insert owner or staff"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'repair-photos'
    AND public.can_upload_repair_storage_object(storage.objects.name)
  );

-- ============================================================================
-- 5. TIGHTEN public.repair_jobs GRANTS, RLS & ROLE-SCOPED UPDATE TRIGGER
-- ============================================================================
-- NOTE: Column-level SELECT applies to the entire `authenticated` role (including
-- staff JWT clients). Therefore diagnosis_notes, assigned_technician_id,
-- partner_application_id, and buyback_request_id remain ungranted to `authenticated`,
-- guaranteeing customers can never retrieve diagnosis_notes via PostgREST `SELECT *`
-- or direct column queries. All staff operational reads/writes run through verified
-- Server Actions using service_role (never leaking internal notes to customers).

REVOKE ALL PRIVILEGES ON TABLE public.repair_jobs FROM PUBLIC, anon, authenticated;

GRANT SELECT (
  id,
  reference_code,
  user_id,
  device_category,
  brand_name,
  model_name,
  device_summary,
  issue_description,
  contact_name,
  contact_phone,
  contact_whatsapp,
  service_method,
  preferred_date,
  estimated_cost_bdt,
  final_cost_bdt,
  status,
  customer_notes,
  work_performed,
  parts_used,
  created_at,
  updated_at
) ON TABLE public.repair_jobs TO authenticated;

GRANT INSERT, UPDATE ON TABLE public.repair_jobs TO authenticated;

DROP POLICY IF EXISTS "Customers view own repair jobs; staff view all" ON public.repair_jobs;
DROP POLICY IF EXISTS "Repair jobs select scoped by role" ON public.repair_jobs;
CREATE POLICY "Repair jobs select scoped by role"
  ON public.repair_jobs FOR SELECT
  USING (
    user_id = auth.uid()
    OR public.is_admin()
    OR (public.has_role('technician') AND assigned_technician_id = auth.uid())
  );

DROP POLICY IF EXISTS "Staff insert repair jobs" ON public.repair_jobs;
DROP POLICY IF EXISTS "Admins insert repair jobs" ON public.repair_jobs;
CREATE POLICY "Admins insert repair jobs"
  ON public.repair_jobs FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Staff update repair jobs" ON public.repair_jobs;
DROP POLICY IF EXISTS "Repair jobs update admin or assigned tech" ON public.repair_jobs;
CREATE POLICY "Repair jobs update admin or assigned tech"
  ON public.repair_jobs FOR UPDATE
  USING (
    public.is_admin()
    OR (public.has_role('technician') AND assigned_technician_id = auth.uid())
  )
  WITH CHECK (
    public.is_admin()
    OR (public.has_role('technician') AND assigned_technician_id = auth.uid())
  );

CREATE OR REPLACE FUNCTION public.enforce_repair_job_update_scope()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Explicit service_role / admin check. Never use `current_user` inside SECURITY DEFINER.
  IF COALESCE(auth.role(), '') = 'service_role' OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  -- Non-admin callers (assigned technicians only, gated by RLS):
  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.reference_code IS DISTINCT FROM OLD.reference_code
     OR NEW.buyback_request_id IS DISTINCT FROM OLD.buyback_request_id
     OR NEW.assigned_technician_id IS DISTINCT FROM OLD.assigned_technician_id
     OR NEW.partner_application_id IS DISTINCT FROM OLD.partner_application_id
     OR NEW.estimated_cost_bdt IS DISTINCT FROM OLD.estimated_cost_bdt
     OR NEW.final_cost_bdt IS DISTINCT FROM OLD.final_cost_bdt
     OR NEW.device_category IS DISTINCT FROM OLD.device_category
     OR NEW.brand_name IS DISTINCT FROM OLD.brand_name
     OR NEW.model_name IS DISTINCT FROM OLD.model_name
     OR NEW.device_summary IS DISTINCT FROM OLD.device_summary
     OR NEW.issue_description IS DISTINCT FROM OLD.issue_description
     OR NEW.contact_name IS DISTINCT FROM OLD.contact_name
     OR NEW.contact_phone IS DISTINCT FROM OLD.contact_phone
     OR NEW.contact_whatsapp IS DISTINCT FROM OLD.contact_whatsapp
     OR NEW.service_method IS DISTINCT FROM OLD.service_method
     OR NEW.preferred_date IS DISTINCT FROM OLD.preferred_date
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Unauthorized: only administrators can modify booking details, assignments, or pricing fields';
  END IF;

  IF OLD.status IN ('completed', 'cancelled', 'rejected')
     AND NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Bookings in "%" status cannot be reopened', OLD.status;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status NOT IN (
       'diagnosing',
       'awaiting_parts',
       'awaiting_customer_approval',
       'in_repair',
       'qa_testing',
       'ready',
       'completed'
     ) THEN
    RAISE EXCEPTION 'Unauthorized: technicians cannot set repair status to "%"', NEW.status;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_repair_job_update_scope ON public.repair_jobs;
CREATE TRIGGER trg_repair_job_update_scope
  BEFORE UPDATE ON public.repair_jobs
  FOR EACH ROW EXECUTE FUNCTION public.enforce_repair_job_update_scope();

-- Customer-safe SECURITY DEFINER RPC for submitting repair bookings with DB validation.
CREATE OR REPLACE FUNCTION public.submit_repair_booking(
  p_reference_code TEXT,
  p_device_category TEXT,
  p_brand_name TEXT,
  p_model_name TEXT,
  p_device_summary TEXT,
  p_issue_description TEXT,
  p_contact_name TEXT,
  p_contact_phone TEXT,
  p_contact_whatsapp TEXT DEFAULT NULL,
  p_service_method TEXT DEFAULT 'dropoff',
  p_preferred_date DATE DEFAULT NULL,
  p_customer_notes TEXT DEFAULT ''
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_account_status TEXT;
  v_job_id UUID;
  v_ref TEXT := trim(COALESCE(p_reference_code, ''));
  v_cat TEXT := trim(COALESCE(p_device_category, ''));
  v_brand TEXT := trim(COALESCE(p_brand_name, ''));
  v_model TEXT := trim(COALESCE(p_model_name, ''));
  v_summary TEXT := trim(COALESCE(p_device_summary, ''));
  v_issue TEXT := trim(COALESCE(p_issue_description, ''));
  v_name TEXT := trim(COALESCE(p_contact_name, ''));
  v_phone TEXT := trim(COALESCE(p_contact_phone, ''));
  v_wa TEXT := NULLIF(trim(COALESCE(p_contact_whatsapp, '')), '');
  v_method TEXT := trim(COALESCE(p_service_method, 'dropoff'));
  v_notes TEXT := trim(COALESCE(p_customer_notes, ''));
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to submit a repair booking';
  END IF;

  SELECT account_status INTO v_account_status
  FROM public.profiles
  WHERE id = v_user_id;

  IF v_account_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'Account is not active';
  END IF;

  IF v_ref !~ '^RPR-[0-9]{6}-[A-F0-9]{4}$' THEN
    RAISE EXCEPTION 'Invalid repair reference format';
  END IF;
  IF length(v_cat) < 2 OR length(v_cat) > 60 THEN
    RAISE EXCEPTION 'Device category must be between 2 and 60 characters';
  END IF;
  IF length(v_brand) < 2 OR length(v_brand) > 60 THEN
    RAISE EXCEPTION 'Brand name must be between 2 and 60 characters';
  END IF;
  IF length(v_model) < 1 OR length(v_model) > 100 THEN
    RAISE EXCEPTION 'Model name must be between 1 and 100 characters';
  END IF;
  IF length(v_summary) < 3 OR length(v_summary) > 160 THEN
    RAISE EXCEPTION 'Device summary must be between 3 and 160 characters';
  END IF;
  IF length(v_issue) < 10 OR length(v_issue) > 1500 THEN
    RAISE EXCEPTION 'Issue description must be between 10 and 1500 characters';
  END IF;
  IF length(v_name) < 2 OR length(v_name) > 80 THEN
    RAISE EXCEPTION 'Contact name must be between 2 and 80 characters';
  END IF;
  IF v_phone !~ '^(?:\+?88)?01[3-9][0-9]{8}$' THEN
    RAISE EXCEPTION 'Valid Bangladeshi phone number (013-019) is required';
  END IF;
  IF v_wa IS NOT NULL AND v_wa !~ '^(?:\+?88)?01[3-9][0-9]{8}$' THEN
    RAISE EXCEPTION 'Valid Bangladeshi WhatsApp number (013-019) is required';
  END IF;
  IF v_method NOT IN ('dropoff', 'pickup', 'courier') THEN
    RAISE EXCEPTION 'Invalid service method';
  END IF;
  IF length(v_notes) > 800 THEN
    RAISE EXCEPTION 'Customer notes must be 800 characters or fewer';
  END IF;

  INSERT INTO public.repair_jobs (
    reference_code,
    user_id,
    device_category,
    brand_name,
    model_name,
    device_summary,
    issue_description,
    contact_name,
    contact_phone,
    contact_whatsapp,
    service_method,
    preferred_date,
    customer_notes,
    diagnosis_notes,
    work_performed,
    parts_used,
    estimated_cost_bdt,
    final_cost_bdt,
    assigned_technician_id,
    partner_application_id,
    status
  ) VALUES (
    v_ref,
    v_user_id,
    v_cat,
    v_brand,
    v_model,
    v_summary,
    v_issue,
    v_name,
    v_phone,
    v_wa,
    v_method,
    p_preferred_date,
    v_notes,
    '',
    '',
    '',
    NULL,
    NULL,
    NULL,
    NULL,
    'submitted'
  )
  RETURNING id INTO v_job_id;

  INSERT INTO public.repair_status_history (
    repair_job_id,
    from_status,
    to_status,
    note,
    is_customer_visible,
    changed_by
  ) VALUES (
    v_job_id,
    NULL,
    'submitted',
    'Repair booking submitted by customer.',
    TRUE,
    v_user_id
  );

  RETURN v_job_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_repair_booking(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, DATE, TEXT
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_repair_booking(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, DATE, TEXT
) TO authenticated;

-- ============================================================================
-- 6. ORDER IDEMPOTENCY, DROP STALE OVERLOADS & DEADLOCK-FREE LOCKING
-- ============================================================================

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_user_idempotency_key
  ON public.orders (user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- Drop stale 0003 overload (accepted client-supplied p_delivery_fee_bdt, lacked REVOKE)
DROP FUNCTION IF EXISTS public.create_order_atomic(
  TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, NUMERIC, public.payment_method, JSONB, JSONB
);

-- Drop 0004/0007 11-arg overload so 12-arg function with defaults resolves unambiguously
DROP FUNCTION IF EXISTS public.create_order_atomic(
  TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, public.payment_method, JSONB, JSONB, TEXT
);

CREATE OR REPLACE FUNCTION public.create_order_atomic(
  p_order_number TEXT,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_customer_email TEXT,
  p_shipping_address JSONB,
  p_delivery_method TEXT,
  p_delivery_instructions TEXT,
  p_payment_method public.payment_method,
  p_policy_snapshot JSONB,
  p_items JSONB,
  p_manual_reference TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_account_status TEXT;
  v_existing_id UUID;
  v_order_id UUID;
  v_subtotal NUMERIC(12, 2) := 0;
  v_delivery_fee NUMERIC(12, 2) := 0;
  v_total NUMERIC(12, 2) := 0;
  v_rules JSONB;
  v_dhaka_fee NUMERIC(12, 2);
  v_outside_fee NUMERIC(12, 2);
  v_free_threshold NUMERIC(12, 2);
  v_district TEXT;
  v_item RECORD;
  v_product RECORD;
  v_line_total NUMERIC(12, 2);
  v_clean_idem TEXT := NULLIF(trim(COALESCE(p_idempotency_key, '')), '');
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to place an order';
  END IF;

  IF v_clean_idem IS NOT NULL THEN
    SELECT id INTO v_existing_id
    FROM public.orders
    WHERE user_id = v_user_id
      AND idempotency_key = v_clean_idem;
    IF v_existing_id IS NOT NULL THEN
      RETURN v_existing_id;
    END IF;
  END IF;

  SELECT account_status INTO v_account_status
  FROM public.profiles
  WHERE id = v_user_id;

  IF v_account_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'Account is not active';
  END IF;

  IF length(trim(COALESCE(p_order_number, ''))) < 4
     OR length(trim(COALESCE(p_order_number, ''))) > 40 THEN
    RAISE EXCEPTION 'Invalid order number';
  END IF;

  IF length(trim(COALESCE(p_customer_phone, ''))) < 8
     OR length(trim(COALESCE(p_customer_phone, ''))) > 20 THEN
    RAISE EXCEPTION 'Valid customer phone number is required';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item';
  END IF;

  -- Reject negative, zero, float, non-numeric, or malformed product_id entries BEFORE aggregation.
  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_items) AS e
    WHERE jsonb_typeof(e) <> 'object'
       OR NULLIF(trim(e->>'product_id'), '') IS NULL
       OR (e->>'product_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       OR jsonb_typeof(e->'quantity') <> 'number'
       OR (e->>'quantity') !~ '^[1-9][0-9]{0,5}$'
  ) THEN
    RAISE EXCEPTION 'Each order item must have a valid product_id UUID and positive integer quantity';
  END IF;

  IF p_payment_method IN ('manual_bkash', 'manual_nagad', 'manual_bank_transfer')
     AND (p_manual_reference IS NULL OR length(trim(p_manual_reference)) < 4) THEN
    RAISE EXCEPTION 'Transaction reference is required for manual MFS or bank transfer payments';
  END IF;

  -- Concurrent-safe idempotent insert: if another transaction committed the same
  -- (user_id, idempotency_key) simultaneously, DO NOTHING and return the winning order ID.
  INSERT INTO public.orders (
    order_number,
    user_id,
    customer_name,
    customer_phone,
    customer_email,
    shipping_address_snapshot,
    delivery_method,
    delivery_instructions,
    subtotal_bdt,
    delivery_fee_bdt,
    total_bdt,
    status,
    policy_accepted,
    policy_snapshot,
    idempotency_key
  ) VALUES (
    trim(p_order_number),
    v_user_id,
    trim(p_customer_name),
    trim(p_customer_phone),
    p_customer_email,
    p_shipping_address,
    p_delivery_method,
    COALESCE(p_delivery_instructions, ''),
    0,
    0,
    0,
    'pending_confirmation',
    TRUE,
    p_policy_snapshot,
    v_clean_idem
  )
  ON CONFLICT (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL
  DO NOTHING
  RETURNING id INTO v_order_id;

  IF v_order_id IS NULL AND v_clean_idem IS NOT NULL THEN
    SELECT id INTO v_existing_id
    FROM public.orders
    WHERE user_id = v_user_id
      AND idempotency_key = v_clean_idem;
    IF v_existing_id IS NOT NULL THEN
      RETURN v_existing_id;
    END IF;
  END IF;

  IF v_order_id IS NULL THEN
    RAISE EXCEPTION 'Order could not be created';
  END IF;

  -- Aggregate duplicate product_id entries and lock rows in deterministic UUID order (deadlock-free).
  FOR v_item IN
    SELECT
      (elem->>'product_id')::UUID AS product_id,
      SUM((elem->>'quantity')::INTEGER) AS quantity
    FROM jsonb_array_elements(p_items) AS elem
    GROUP BY (elem->>'product_id')::UUID
    ORDER BY (elem->>'product_id')::UUID ASC
  LOOP
    SELECT id, sku, name, price_bdt, stock_qty, condition_grade, test_status, status
    INTO v_product
    FROM public.products
    WHERE id = v_item.product_id
    FOR UPDATE;

    IF NOT FOUND OR v_product.status <> 'published' THEN
      RAISE EXCEPTION 'Product % is unavailable', v_item.product_id;
    END IF;

    IF v_product.stock_qty < v_item.quantity THEN
      RAISE EXCEPTION 'Insufficient stock for % (available: %, requested: %)',
        v_product.name, v_product.stock_qty, v_item.quantity;
    END IF;

    v_line_total := ROUND(v_product.price_bdt * v_item.quantity, 2);
    v_subtotal := v_subtotal + v_line_total;

    INSERT INTO public.order_items (
      order_id, product_id, sku_snapshot, name_snapshot,
      condition_grade_snapshot, test_status_snapshot,
      unit_price_bdt, quantity, line_total_bdt
    ) VALUES (
      v_order_id, v_product.id, v_product.sku, v_product.name,
      v_product.condition_grade, v_product.test_status,
      v_product.price_bdt, v_item.quantity, v_line_total
    );

    UPDATE public.products
    SET stock_qty = stock_qty - v_item.quantity
    WHERE id = v_product.id;

    INSERT INTO public.inventory_movements (
      product_id, movement_type, quantity_delta, balance_after,
      reference_id, reason, performed_by
    ) VALUES (
      v_product.id, 'order_deduction', -v_item.quantity, v_product.stock_qty - v_item.quantity,
      v_order_id, 'Order placed: ' || trim(p_order_number), v_user_id
    );
  END LOOP;

  SELECT value INTO v_rules FROM public.site_settings WHERE key = 'shipping_rules';
  v_dhaka_fee := COALESCE((v_rules->>'dhaka_flat_bdt')::NUMERIC, 70);
  v_outside_fee := COALESCE((v_rules->>'outside_dhaka_flat_bdt')::NUMERIC, 130);
  v_free_threshold := COALESCE((v_rules->>'free_shipping_threshold_bdt')::NUMERIC, 5000);
  v_district := lower(trim(COALESCE(p_shipping_address->>'district', '')));

  IF v_subtotal >= v_free_threshold THEN
    v_delivery_fee := 0;
  ELSIF v_district IN ('dhaka', 'dhaka metro') THEN
    v_delivery_fee := v_dhaka_fee;
  ELSE
    v_delivery_fee := v_outside_fee;
  END IF;

  v_total := ROUND(v_subtotal + v_delivery_fee, 2);

  UPDATE public.orders
  SET subtotal_bdt = v_subtotal,
      delivery_fee_bdt = v_delivery_fee,
      total_bdt = v_total
  WHERE id = v_order_id;

  INSERT INTO public.payments (
    payable_type, order_id, payment_method, amount_bdt, status, manual_reference
  ) VALUES (
    'order', v_order_id, p_payment_method, v_total, 'pending', NULLIF(trim(p_manual_reference), '')
  );

  INSERT INTO public.shipments (
    shippable_type, order_id, shipping_responsibility, charged_to_customer_bdt, status
  ) VALUES (
    'order', v_order_id, 'customer', v_delivery_fee, 'pending'
  );

  INSERT INTO public.order_status_history (
    order_id, from_status, to_status, note, changed_by
  ) VALUES (
    v_order_id, NULL, 'pending_confirmation', 'Order submitted by customer', v_user_id
  );

  DELETE FROM public.cart_items
  WHERE cart_id IN (SELECT id FROM public.carts WHERE user_id = v_user_id);

  RETURN v_order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_order_atomic(
  TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, public.payment_method, JSONB, JSONB, TEXT, TEXT
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_order_atomic(
  TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, public.payment_method, JSONB, JSONB, TEXT, TEXT
) TO authenticated;

-- Ask PostgREST to reload cached RPC signatures, tables, and column grants upon commit.
NOTIFY pgrst, 'reload schema';

COMMIT;
