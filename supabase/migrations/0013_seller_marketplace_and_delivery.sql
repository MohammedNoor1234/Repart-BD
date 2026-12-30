-- RePart BD — Additive Extension Migration 0013 (Batches 7 & 8: Delivery Timeline & Seller Marketplace)
-- DRAFT ONLY — DO NOT APPLY TO STAGING OR PRODUCTION WITHOUT EXPLICIT APPROVAL.
-- Does NOT modify already-applied migrations 0001–0012.
--
-- Scope:
--   1. Extends public.shipments.status CHECK with 'out_for_delivery' (preserves all 7 existing values).
--   2. Creates immutable public.shipment_events for auditable customer-safe delivery tracking.
--   3. Creates public.seller_applications (distinct from repair-shop partner_applications) with
--      column-level privacy (admin_notes & reviewed_by excluded from authenticated SELECT) and
--      submit_seller_application() SECURITY DEFINER RPC.
--   4. Adds optional nullable seller_id & approval_status columns on public.products, seller
--      read policy for own draft/pending submissions, and a trigger preventing non-staff
--      from self-approving, publishing, or reassigning ownership.
--   5. Creates public.seller_payouts (auditable commission/earning ledger; admin writes only,
--      zero simulated financial transfers).

BEGIN;

-- ============================================================================
-- 1. DELIVERY LIFECYCLE & IMMUTABLE SHIPMENT EVENTS (BATCH 7)
-- ============================================================================

ALTER TABLE public.shipments
  DROP CONSTRAINT IF EXISTS shipments_status_check;
ALTER TABLE public.shipments
  ADD CONSTRAINT shipments_status_check CHECK (
    status IN (
      'pending',
      'packed',
      'dispatched',
      'in_transit',
      'out_for_delivery',
      'delivered',
      'returned',
      'failed'
    )
  );

CREATE TABLE IF NOT EXISTS public.shipment_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL CHECK (
    to_status IN (
      'pending',
      'packed',
      'dispatched',
      'in_transit',
      'out_for_delivery',
      'delivered',
      'returned',
      'failed'
    )
  ),
  courier_name TEXT NOT NULL DEFAULT '',
  tracking_number TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  is_customer_visible BOOLEAN NOT NULL DEFAULT TRUE,
  recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shipment_events_order
  ON public.shipment_events (order_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_shipment_events_shipment
  ON public.shipment_events (shipment_id, created_at ASC);

ALTER TABLE public.shipment_events ENABLE ROW LEVEL SECURITY;

-- Strictly read-only for authenticated users; writes occur solely via server/service_role actions.
REVOKE ALL PRIVILEGES ON TABLE public.shipment_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.shipment_events TO authenticated;

DROP POLICY IF EXISTS "Shipment events select owner or staff" ON public.shipment_events;
CREATE POLICY "Shipment events select owner or staff"
  ON public.shipment_events FOR SELECT
  USING (
    public.is_staff()
    OR (
      is_customer_visible = TRUE
      AND EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.id = shipment_events.order_id AND o.user_id = auth.uid()
      )
    )
  );

-- ============================================================================
-- 2. SELLER APPLICATIONS & PROFILES (BATCH 8 — SEPARATE FROM REPAIR PARTNERS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.seller_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL,
  contact_person TEXT NOT NULL,
  phone TEXT NOT NULL CHECK (phone ~ '^(?:\+?88)?01[3-9][0-9]{8}$'),
  business_address TEXT NOT NULL,
  business_type TEXT NOT NULL CHECK (
    business_type IN ('retail_shop', 'wholesaler', 'refurbisher', 'individual_technician', 'other')
  ),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'under_review', 'approved', 'rejected', 'suspended')
  ),
  commission_rate_pct NUMERIC(5, 2) NOT NULL DEFAULT 10.00 CHECK (
    commission_rate_pct >= 0 AND commission_rate_pct <= 50
  ),
  admin_notes TEXT NOT NULL DEFAULT '',
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_seller_applications_status
  ON public.seller_applications (status, created_at DESC);

DROP TRIGGER IF EXISTS trg_seller_applications_updated ON public.seller_applications;
CREATE TRIGGER trg_seller_applications_updated
  BEFORE UPDATE ON public.seller_applications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.seller_applications ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.seller_applications FROM PUBLIC, anon, authenticated;

-- Private admin_notes & reviewed_by are intentionally excluded from authenticated SELECT.
GRANT SELECT (
  id,
  user_id,
  business_name,
  contact_person,
  phone,
  business_address,
  business_type,
  status,
  commission_rate_pct,
  created_at,
  updated_at
) ON TABLE public.seller_applications TO authenticated;

DROP POLICY IF EXISTS "Sellers read own application; admins read all" ON public.seller_applications;
CREATE POLICY "Sellers read own application; admins read all"
  ON public.seller_applications FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage seller applications" ON public.seller_applications;
CREATE POLICY "Admins manage seller applications"
  ON public.seller_applications FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================================================
-- 3. PRODUCTS — OPTIONAL SELLER OWNERSHIP & APPROVAL STATUS (ADDITIVE)
-- ============================================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS seller_id UUID REFERENCES public.seller_applications(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'approved';

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS chk_products_approval_status;
ALTER TABLE public.products
  ADD CONSTRAINT chk_products_approval_status CHECK (
    approval_status IN ('pending_review', 'approved', 'rejected')
  );

CREATE INDEX IF NOT EXISTS idx_products_seller_id
  ON public.products (seller_id)
  WHERE seller_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.is_seller_owner(p_seller_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND p_seller_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.seller_applications sa
      WHERE sa.id = p_seller_id
        AND sa.user_id = auth.uid()
    );
$$;

REVOKE ALL ON FUNCTION public.is_seller_owner(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_seller_owner(UUID) TO authenticated;

DROP POLICY IF EXISTS "Sellers read own submitted products" ON public.products;
CREATE POLICY "Sellers read own submitted products"
  ON public.products FOR SELECT
  TO authenticated
  USING (
    seller_id IS NOT NULL
    AND public.is_seller_owner(seller_id)
  );

CREATE OR REPLACE FUNCTION public.enforce_seller_product_scope()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(auth.role(), '') = 'service_role' OR public.is_admin() OR public.is_staff() THEN
    RETURN NEW;
  END IF;

  -- Non-staff sellers cannot publish directly, reassign ownership, or alter approval status.
  IF TG_OP = 'UPDATE' THEN
    IF NEW.seller_id IS DISTINCT FROM OLD.seller_id
       OR NEW.approval_status IS DISTINCT FROM OLD.approval_status
       OR (NEW.status = 'published' AND OLD.status <> 'published')
       OR (OLD.approval_status = 'approved' AND NEW.price_bdt IS DISTINCT FROM OLD.price_bdt) THEN
      RAISE EXCEPTION 'Unauthorized: admin approval is required for publishing, ownership, or price changes';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_seller_product_scope() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_products_seller_scope ON public.products;
CREATE TRIGGER trg_products_seller_scope
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.enforce_seller_product_scope();

-- ============================================================================
-- 4. AUDITABLE SELLER PAYOUTS & COMMISSION LEDGER (NO FAKE TRANSFERS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.seller_payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES public.seller_applications(id) ON DELETE RESTRICT,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  gross_amount_bdt NUMERIC(12, 2) NOT NULL CHECK (gross_amount_bdt >= 0),
  commission_rate_pct NUMERIC(5, 2) NOT NULL CHECK (commission_rate_pct >= 0 AND commission_rate_pct <= 50),
  commission_bdt NUMERIC(12, 2) NOT NULL CHECK (commission_bdt >= 0),
  net_earning_bdt NUMERIC(12, 2) NOT NULL CHECK (net_earning_bdt >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'paid', 'held')),
  reference_note TEXT NOT NULL DEFAULT '',
  decided_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_seller_payouts_balance CHECK (commission_bdt + net_earning_bdt = gross_amount_bdt),
  CONSTRAINT chk_seller_payouts_paid_at CHECK (status <> 'paid' OR paid_at IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_seller_payouts_seller
  ON public.seller_payouts (seller_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_seller_payouts_updated ON public.seller_payouts;
CREATE TRIGGER trg_seller_payouts_updated
  BEFORE UPDATE ON public.seller_payouts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.seller_payouts ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.seller_payouts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.seller_payouts TO authenticated;

DROP POLICY IF EXISTS "Sellers read own payouts; admins read all" ON public.seller_payouts;
CREATE POLICY "Sellers read own payouts; admins read all"
  ON public.seller_payouts FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.seller_applications sa
      WHERE sa.id = seller_payouts.seller_id AND sa.user_id = auth.uid()
    )
  );

-- ============================================================================
-- 5. SECURITY DEFINER RPC: submit_seller_application()
-- ============================================================================

CREATE OR REPLACE FUNCTION public.submit_seller_application(
  p_business_name TEXT,
  p_contact_person TEXT,
  p_phone TEXT,
  p_business_address TEXT,
  p_business_type TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_account_status TEXT;
  v_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to apply as a seller';
  END IF;

  SELECT account_status INTO v_account_status
  FROM public.profiles WHERE id = v_user_id;
  IF v_account_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'Account is not active';
  END IF;

  IF length(trim(COALESCE(p_business_name, ''))) < 2 OR length(trim(p_business_name)) > 120 THEN
    RAISE EXCEPTION 'Business name must be between 2 and 120 characters';
  END IF;
  IF length(trim(COALESCE(p_contact_person, ''))) < 2 OR length(trim(p_contact_person)) > 80 THEN
    RAISE EXCEPTION 'Contact person must be between 2 and 80 characters';
  END IF;
  IF trim(COALESCE(p_phone, '')) !~ '^(?:\+?88)?01[3-9][0-9]{8}$' THEN
    RAISE EXCEPTION 'Valid Bangladeshi phone number (013-019) is required';
  END IF;
  IF length(trim(COALESCE(p_business_address, ''))) < 8 OR length(trim(p_business_address)) > 260 THEN
    RAISE EXCEPTION 'Complete business address is required (8–260 characters)';
  END IF;
  IF trim(COALESCE(p_business_type, '')) NOT IN (
    'retail_shop', 'wholesaler', 'refurbisher', 'individual_technician', 'other'
  ) THEN
    RAISE EXCEPTION 'Invalid business type';
  END IF;

  INSERT INTO public.seller_applications (
    user_id,
    business_name,
    contact_person,
    phone,
    business_address,
    business_type,
    status,
    commission_rate_pct,
    admin_notes,
    reviewed_by
  ) VALUES (
    v_user_id,
    trim(p_business_name),
    trim(p_contact_person),
    trim(p_phone),
    trim(p_business_address),
    trim(p_business_type),
    'pending',
    10.00,
    '',
    NULL
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_seller_application(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_seller_application(TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
