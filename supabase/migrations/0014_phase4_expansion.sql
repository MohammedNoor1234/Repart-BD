-- RePart BD — Additive Extension Migration 0014 (Phase 4: Batches 11–14)
-- DRAFT ONLY — DO NOT APPLY TO STAGING OR PRODUCTION WITHOUT EXPLICIT APPROVAL.
-- Does NOT modify already-applied migrations 0001–0013.
--
-- Scope (all additive, backward-compatible with live 0001–0013):
--   Batch 11 (Customer Experience):
--     - public.wishlist_items (account-synced wishlist, owner RLS)
--     - public.customer_preferences (locale/region/display/service defaults, owner RLS)
--   Batch 12 (Marketplace Growth):
--     - public.product_reviews (verified delivered purchases only, moderated, no fake ratings)
--     - public.coupons & public.coupon_redemptions (atomic quota & per-user limit locking)
--     - public.loyalty_accounts & public.loyalty_ledger (immutable earn/redeem/reversal ledger)
--     - additive benefit columns on public.orders (discount_bdt, coupon_code, loyalty_*)
--     - submit_product_review(), create_order_with_benefits_atomic(),
--       earn_order_loyalty_points(), reverse_order_benefits_atomic()
--   Batch 13 (Communication & Notifications):
--     - public.notification_preferences (per-category in-app toggles + opt-in flags)
--     - public.notification_outbox (dedupe & retry tracking; service_role/admin only)
--   Batch 14 (Seller & Operations Expansion):
--     - public.operational_disputes (owner-scoped dispute intake, private internal admin_notes)
--     - submit_operational_dispute()

BEGIN;

-- ============================================================================
-- 1. BATCH 11 — ACCOUNT-SYNCED WISHLIST & SAVED CUSTOMER PREFERENCES
-- ============================================================================

-- Helper used by RLS write policies so suspended accounts cannot mutate user-owned rows.
CREATE OR REPLACE FUNCTION public.is_active_account()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.account_status = 'active'
    );
$$;

REVOKE ALL ON FUNCTION public.is_active_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_account() TO authenticated;

CREATE TABLE IF NOT EXISTS public.wishlist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_wishlist_items_user_created
  ON public.wishlist_items (user_id, created_at DESC);

ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.wishlist_items FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.wishlist_items TO authenticated;

DROP POLICY IF EXISTS "Users manage own wishlist items" ON public.wishlist_items;
DROP POLICY IF EXISTS "Users read own wishlist items" ON public.wishlist_items;
CREATE POLICY "Users read own wishlist items"
  ON public.wishlist_items FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Active users insert own wishlist items" ON public.wishlist_items;
CREATE POLICY "Active users insert own wishlist items"
  ON public.wishlist_items FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_active_account());

DROP POLICY IF EXISTS "Active users delete own wishlist items" ON public.wishlist_items;
CREATE POLICY "Active users delete own wishlist items"
  ON public.wishlist_items FOR DELETE
  TO authenticated
  USING (user_id = auth.uid() AND public.is_active_account());

CREATE TABLE IF NOT EXISTS public.customer_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  preferred_locale TEXT NOT NULL DEFAULT 'en' CHECK (preferred_locale IN ('en', 'bn')),
  default_division TEXT NOT NULL DEFAULT 'Dhaka',
  default_district TEXT NOT NULL DEFAULT 'Dhaka',
  default_service_method TEXT NOT NULL DEFAULT 'dropoff'
    CHECK (default_service_method IN ('dropoff', 'pickup', 'courier')),
  compact_catalog_cards BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_customer_preferences_updated ON public.customer_preferences;
CREATE TRIGGER trg_customer_preferences_updated
  BEFORE UPDATE ON public.customer_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.customer_preferences ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.customer_preferences FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.customer_preferences TO authenticated;

DROP POLICY IF EXISTS "Users manage own customer preferences" ON public.customer_preferences;
DROP POLICY IF EXISTS "Users read own customer preferences" ON public.customer_preferences;
CREATE POLICY "Users read own customer preferences"
  ON public.customer_preferences FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Active users insert own customer preferences" ON public.customer_preferences;
CREATE POLICY "Active users insert own customer preferences"
  ON public.customer_preferences FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_active_account());

DROP POLICY IF EXISTS "Active users update own customer preferences" ON public.customer_preferences;
CREATE POLICY "Active users update own customer preferences"
  ON public.customer_preferences FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() AND public.is_active_account())
  WITH CHECK (user_id = auth.uid() AND public.is_active_account());

-- ============================================================================
-- 2. BATCH 12 — VERIFIED PRODUCT REVIEWS & RATINGS (MODERATED, NO FAKE DATA)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.product_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  title TEXT NOT NULL DEFAULT '' CHECK (length(title) <= 120),
  body TEXT NOT NULL CHECK (length(trim(body)) >= 10 AND length(body) <= 1500),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes TEXT NOT NULL DEFAULT '',
  moderated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  moderated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (order_id, product_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_product_reviews_product_status
  ON public.product_reviews (product_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_product_reviews_user
  ON public.product_reviews (user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_product_reviews_updated ON public.product_reviews;
CREATE TRIGGER trg_product_reviews_updated
  BEFORE UPDATE ON public.product_reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

-- Column-level privacy: admin_notes, moderated_by, order_id, and user_id are NEVER
-- exposed to anon or authenticated (prevents cross-user UUID enumeration on approved
-- reviews). Owner-scoped eligibility checks run server-side via service_role.
REVOKE ALL PRIVILEGES ON TABLE public.product_reviews FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id,
  product_id,
  rating,
  title,
  body,
  status,
  created_at,
  updated_at
) ON TABLE public.product_reviews TO anon, authenticated;

DROP POLICY IF EXISTS "Public reads approved reviews" ON public.product_reviews;
CREATE POLICY "Public reads approved reviews"
  ON public.product_reviews FOR SELECT
  TO anon, authenticated
  USING (status = 'approved');

DROP POLICY IF EXISTS "Users read own reviews" ON public.product_reviews;
CREATE POLICY "Users read own reviews"
  ON public.product_reviews FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.submit_product_review(
  p_order_id UUID,
  p_product_id UUID,
  p_rating SMALLINT,
  p_title TEXT,
  p_body TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_account_status TEXT;
  v_order_status public.order_status;
  v_title TEXT := trim(COALESCE(p_title, ''));
  v_body TEXT := trim(COALESCE(p_body, ''));
  v_review_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to submit a product review';
  END IF;

  SELECT account_status INTO v_account_status
  FROM public.profiles WHERE id = v_user_id;
  IF v_account_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'Account is not active';
  END IF;

  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'Rating must be between 1 and 5';
  END IF;
  IF length(v_title) > 120 THEN
    RAISE EXCEPTION 'Review title must be 120 characters or fewer';
  END IF;
  IF length(v_body) < 10 OR length(v_body) > 1500 THEN
    RAISE EXCEPTION 'Review text must be between 10 and 1500 characters';
  END IF;

  SELECT o.status INTO v_order_status
  FROM public.orders o
  WHERE o.id = p_order_id
    AND o.user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Verified order not found for your account';
  END IF;
  IF v_order_status <> 'delivered' THEN
    RAISE EXCEPTION 'Reviews can only be submitted after your order is delivered';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.order_items oi
    WHERE oi.order_id = p_order_id AND oi.product_id = p_product_id
  ) THEN
    RAISE EXCEPTION 'This product was not part of the selected delivered order';
  END IF;

  INSERT INTO public.product_reviews (
    product_id, order_id, user_id, rating, title, body, status, admin_notes
  ) VALUES (
    p_product_id, p_order_id, v_user_id, p_rating, v_title, v_body, 'pending', ''
  )
  RETURNING id INTO v_review_id;

  RETURN v_review_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_product_review(UUID, UUID, SMALLINT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_product_review(UUID, UUID, SMALLINT, TEXT, TEXT) TO authenticated;

-- ============================================================================
-- 3. BATCH 12 — COUPONS, REDEMPTIONS & LOYALTY LEDGER
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9_-]{3,32}$'),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 240),
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed_bdt')),
  discount_value NUMERIC(12, 2) NOT NULL CHECK (discount_value > 0),
  min_order_bdt NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (min_order_bdt >= 0),
  max_discount_bdt NUMERIC(12, 2) CHECK (max_discount_bdt IS NULL OR max_discount_bdt > 0),
  usage_limit INTEGER CHECK (usage_limit IS NULL OR usage_limit > 0),
  per_user_limit INTEGER NOT NULL DEFAULT 1 CHECK (per_user_limit >= 1 AND per_user_limit <= 50),
  used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_coupons_percentage_cap CHECK (
    discount_type <> 'percentage' OR discount_value <= 50
  ),
  CONSTRAINT chk_coupons_usage_bounds CHECK (
    usage_limit IS NULL OR used_count <= usage_limit
  ),
  CONSTRAINT chk_coupons_window CHECK (
    starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at
  )
);

DROP TRIGGER IF EXISTS trg_coupons_updated ON public.coupons;
CREATE TRIGGER trg_coupons_updated
  BEFORE UPDATE ON public.coupons
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
-- Promo codes are not enumerable via PostgREST; validation/admin runs server-side.
REVOKE ALL PRIVILEGES ON TABLE public.coupons FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  discount_bdt NUMERIC(12, 2) NOT NULL CHECK (discount_bdt >= 0),
  status TEXT NOT NULL DEFAULT 'applied' CHECK (status IN ('applied', 'released')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (coupon_id, order_id)
);

CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_user
  ON public.coupon_redemptions (coupon_id, user_id, status);

ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.coupon_redemptions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.coupon_redemptions TO authenticated;

DROP POLICY IF EXISTS "Users read own coupon redemptions" ON public.coupon_redemptions;
CREATE POLICY "Users read own coupon redemptions"
  ON public.coupon_redemptions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

CREATE TABLE IF NOT EXISTS public.loyalty_accounts (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  points_balance INTEGER NOT NULL DEFAULT 0 CHECK (points_balance >= 0),
  lifetime_earned INTEGER NOT NULL DEFAULT 0 CHECK (lifetime_earned >= 0),
  lifetime_redeemed INTEGER NOT NULL DEFAULT 0 CHECK (lifetime_redeemed >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.loyalty_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.loyalty_accounts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.loyalty_accounts TO authenticated;

DROP POLICY IF EXISTS "Users read own loyalty account" ON public.loyalty_accounts;
CREATE POLICY "Users read own loyalty account"
  ON public.loyalty_accounts FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

CREATE TABLE IF NOT EXISTS public.loyalty_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('earn', 'redeem', 'reversal', 'admin_adjustment')),
  points_delta INTEGER NOT NULL CHECK (points_delta <> 0),
  bdt_equivalent NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (bdt_equivalent >= 0),
  reason TEXT NOT NULL CHECK (length(trim(reason)) >= 3 AND length(reason) <= 240),
  reference_key TEXT UNIQUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_loyalty_ledger_user
  ON public.loyalty_ledger (user_id, created_at DESC);

ALTER TABLE public.loyalty_ledger ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.loyalty_ledger FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.loyalty_ledger TO authenticated;

DROP POLICY IF EXISTS "Users read own loyalty ledger" ON public.loyalty_ledger;
CREATE POLICY "Users read own loyalty ledger"
  ON public.loyalty_ledger FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

-- Additive discount/loyalty metadata on public.orders (zero breaking change to 0001–0013)
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS coupon_code TEXT,
  ADD COLUMN IF NOT EXISTS discount_bdt NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS loyalty_points_redeemed INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS loyalty_discount_bdt NUMERIC(12, 2) NOT NULL DEFAULT 0;

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS chk_orders_benefits_non_negative;
ALTER TABLE public.orders
  ADD CONSTRAINT chk_orders_benefits_non_negative CHECK (
    discount_bdt >= 0
    AND loyalty_points_redeemed >= 0
    AND loyalty_discount_bdt >= 0
  );

-- Distinctly named atomic RPC (ZERO overload collision with 0012's 12-arg create_order_atomic)
-- Rules:
--   * Coupon: uppercase normalized, active window, usage_limit locked FOR UPDATE, per_user_limit.
--   * Loyalty: 1 point = 1 BDT, min 50 points, max 25% of post-coupon subtotal.
--   * Free shipping threshold evaluated on net merchandise subtotal after discounts.
CREATE OR REPLACE FUNCTION public.create_order_with_benefits_atomic(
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
  p_idempotency_key TEXT DEFAULT NULL,
  p_coupon_code TEXT DEFAULT NULL,
  p_loyalty_points INTEGER DEFAULT 0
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
  v_coupon_discount NUMERIC(12, 2) := 0;
  v_loyalty_points INTEGER := GREATEST(0, COALESCE(p_loyalty_points, 0));
  v_loyalty_discount NUMERIC(12, 2) := 0;
  v_max_loyalty INTEGER := 0;
  v_net_merch NUMERIC(12, 2) := 0;
  v_delivery_fee NUMERIC(12, 2) := 0;
  v_total NUMERIC(12, 2) := 0;
  v_rules JSONB;
  v_dhaka_fee NUMERIC(12, 2);
  v_outside_fee NUMERIC(12, 2);
  v_free_threshold NUMERIC(12, 2);
  v_district TEXT;
  v_item RECORD;
  v_product RECORD;
  v_coupon RECORD;
  v_loyalty RECORD;
  v_user_coupon_uses INTEGER := 0;
  v_line_total NUMERIC(12, 2);
  v_clean_idem TEXT := NULLIF(trim(COALESCE(p_idempotency_key, '')), '');
  v_clean_coupon TEXT := NULLIF(upper(trim(COALESCE(p_coupon_code, ''))), '');
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to place an order';
  END IF;

  IF v_clean_idem IS NOT NULL THEN
    SELECT id INTO v_existing_id
    FROM public.orders
    WHERE user_id = v_user_id AND idempotency_key = v_clean_idem;
    IF v_existing_id IS NOT NULL THEN
      RETURN v_existing_id;
    END IF;
  END IF;

  SELECT account_status INTO v_account_status
  FROM public.profiles WHERE id = v_user_id;
  IF v_account_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'Account is not active';
  END IF;

  IF length(trim(COALESCE(p_order_number, ''))) < 4
     OR length(trim(COALESCE(p_order_number, ''))) > 40 THEN
    RAISE EXCEPTION 'Invalid order number';
  END IF;
  IF length(trim(COALESCE(p_customer_name, ''))) < 2
     OR length(trim(COALESCE(p_customer_name, ''))) > 80 THEN
    RAISE EXCEPTION 'Valid customer name is required';
  END IF;
  IF length(trim(COALESCE(p_customer_phone, ''))) < 8
     OR length(trim(COALESCE(p_customer_phone, ''))) > 20 THEN
    RAISE EXCEPTION 'Valid customer phone number is required';
  END IF;
  IF p_shipping_address IS NULL OR jsonb_typeof(p_shipping_address) <> 'object' THEN
    RAISE EXCEPTION 'Valid shipping address object is required';
  END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item';
  END IF;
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
  IF v_loyalty_points > 0 AND v_loyalty_points < 50 THEN
    RAISE EXCEPTION 'Minimum loyalty redemption is 50 points';
  END IF;

  INSERT INTO public.orders (
    order_number, user_id, customer_name, customer_phone, customer_email,
    shipping_address_snapshot, delivery_method, delivery_instructions,
    subtotal_bdt, delivery_fee_bdt, total_bdt,
    status, policy_accepted, policy_snapshot, idempotency_key
  ) VALUES (
    trim(p_order_number), v_user_id, trim(p_customer_name), trim(p_customer_phone), p_customer_email,
    p_shipping_address, p_delivery_method, COALESCE(p_delivery_instructions, ''),
    0, 0, 0,
    'pending_confirmation', TRUE, p_policy_snapshot, v_clean_idem
  )
  ON CONFLICT (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL
  DO NOTHING
  RETURNING id INTO v_order_id;

  IF v_order_id IS NULL AND v_clean_idem IS NOT NULL THEN
    SELECT id INTO v_existing_id
    FROM public.orders
    WHERE user_id = v_user_id AND idempotency_key = v_clean_idem;
    IF v_existing_id IS NOT NULL THEN
      RETURN v_existing_id;
    END IF;
  END IF;

  IF v_order_id IS NULL THEN
    RAISE EXCEPTION 'Order could not be created';
  END IF;

  -- Lock & deduct product stock in deterministic UUID order (deadlock-free)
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

  -- Optional coupon locking & validation
  IF v_clean_coupon IS NOT NULL THEN
    IF v_clean_coupon !~ '^[A-Z0-9_-]{3,32}$' THEN
      RAISE EXCEPTION 'Invalid coupon code format';
    END IF;

    SELECT * INTO v_coupon
    FROM public.coupons
    WHERE code = v_clean_coupon
    FOR UPDATE;

    IF NOT FOUND OR NOT v_coupon.is_active THEN
      RAISE EXCEPTION 'Coupon "%" is not valid or inactive', v_clean_coupon;
    END IF;
    IF v_coupon.starts_at IS NOT NULL AND v_coupon.starts_at > NOW() THEN
      RAISE EXCEPTION 'Coupon "%" is not active yet', v_clean_coupon;
    END IF;
    IF v_coupon.ends_at IS NOT NULL AND v_coupon.ends_at < NOW() THEN
      RAISE EXCEPTION 'Coupon "%" has expired', v_clean_coupon;
    END IF;
    IF v_subtotal < v_coupon.min_order_bdt THEN
      RAISE EXCEPTION 'Order subtotal must be at least BDT % to use "%"', v_coupon.min_order_bdt, v_clean_coupon;
    END IF;
    IF v_coupon.usage_limit IS NOT NULL AND v_coupon.used_count >= v_coupon.usage_limit THEN
      RAISE EXCEPTION 'Coupon "%" has reached its usage limit', v_clean_coupon;
    END IF;

    SELECT COUNT(*) INTO v_user_coupon_uses
    FROM public.coupon_redemptions
    WHERE coupon_id = v_coupon.id
      AND user_id = v_user_id
      AND status = 'applied';

    IF v_user_coupon_uses >= v_coupon.per_user_limit THEN
      RAISE EXCEPTION 'You have already used coupon "%" the maximum allowed number of times', v_clean_coupon;
    END IF;

    IF v_coupon.discount_type = 'percentage' THEN
      v_coupon_discount := ROUND(v_subtotal * (v_coupon.discount_value / 100.0), 2);
      IF v_coupon.max_discount_bdt IS NOT NULL THEN
        v_coupon_discount := LEAST(v_coupon_discount, v_coupon.max_discount_bdt);
      END IF;
    ELSE
      v_coupon_discount := LEAST(v_coupon.discount_value, v_subtotal);
    END IF;
    v_coupon_discount := GREATEST(0, LEAST(v_coupon_discount, v_subtotal));

    UPDATE public.coupons
    SET used_count = used_count + 1
    WHERE id = v_coupon.id;

    INSERT INTO public.coupon_redemptions (
      coupon_id, user_id, order_id, discount_bdt, status
    ) VALUES (
      v_coupon.id, v_user_id, v_order_id, v_coupon_discount, 'applied'
    );
  END IF;

  v_net_merch := GREATEST(0, ROUND(v_subtotal - v_coupon_discount, 2));

  -- Optional loyalty points redemption (locked FOR UPDATE)
  IF v_loyalty_points > 0 THEN
    SELECT * INTO v_loyalty
    FROM public.loyalty_accounts
    WHERE user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND OR v_loyalty.points_balance < v_loyalty_points THEN
      RAISE EXCEPTION 'Insufficient loyalty points balance';
    END IF;

    v_max_loyalty := FLOOR(v_net_merch * 0.25)::INTEGER;
    IF v_loyalty_points > v_max_loyalty THEN
      RAISE EXCEPTION 'Maximum % loyalty points can be redeemed on this order (25%% cap)', v_max_loyalty;
    END IF;

    v_loyalty_discount := v_loyalty_points::NUMERIC(12, 2);

    UPDATE public.loyalty_accounts
    SET points_balance = points_balance - v_loyalty_points,
        lifetime_redeemed = lifetime_redeemed + v_loyalty_points,
        updated_at = NOW()
    WHERE user_id = v_user_id;

    INSERT INTO public.loyalty_ledger (
      user_id, order_id, entry_type, points_delta, bdt_equivalent, reason, reference_key, created_by
    ) VALUES (
      v_user_id, v_order_id, 'redeem', -v_loyalty_points, v_loyalty_discount,
      'Redeemed on order ' || trim(p_order_number),
      'order_redeem:' || v_order_id::TEXT,
      v_user_id
    );
  END IF;

  v_net_merch := GREATEST(0, ROUND(v_subtotal - v_coupon_discount - v_loyalty_discount, 2));

  SELECT value INTO v_rules FROM public.site_settings WHERE key = 'shipping_rules';
  v_dhaka_fee := COALESCE((v_rules->>'dhaka_flat_bdt')::NUMERIC, 70);
  v_outside_fee := COALESCE((v_rules->>'outside_dhaka_flat_bdt')::NUMERIC, 130);
  v_free_threshold := COALESCE((v_rules->>'free_shipping_threshold_bdt')::NUMERIC, 5000);
  v_district := lower(trim(COALESCE(p_shipping_address->>'district', '')));

  IF v_net_merch >= v_free_threshold THEN
    v_delivery_fee := 0;
  ELSIF v_district IN ('dhaka', 'dhaka metro') THEN
    v_delivery_fee := v_dhaka_fee;
  ELSE
    v_delivery_fee := v_outside_fee;
  END IF;

  v_total := ROUND(v_net_merch + v_delivery_fee, 2);

  UPDATE public.orders
  SET subtotal_bdt = v_subtotal,
      coupon_code = v_clean_coupon,
      discount_bdt = v_coupon_discount,
      loyalty_points_redeemed = v_loyalty_points,
      loyalty_discount_bdt = v_loyalty_discount,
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

REVOKE ALL ON FUNCTION public.create_order_with_benefits_atomic(
  TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, public.payment_method, JSONB, JSONB, TEXT, TEXT, TEXT, INTEGER
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_order_with_benefits_atomic(
  TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, public.payment_method, JSONB, JSONB, TEXT, TEXT, TEXT, INTEGER
) TO authenticated;

-- Service-role-only helper to credit loyalty points once an order is delivered & paid.
CREATE OR REPLACE FUNCTION public.earn_order_loyalty_points(
  p_order_id UUID
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_has_paid BOOLEAN := FALSE;
  v_eligible_bdt NUMERIC(12, 2);
  v_points INTEGER;
  v_ref TEXT := 'order_earn:' || p_order_id::TEXT;
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT id, user_id, order_number, status, subtotal_bdt, discount_bdt, loyalty_discount_bdt
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND OR v_order.user_id IS NULL OR v_order.status <> 'delivered' THEN
    RETURN 0;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.payments WHERE order_id = p_order_id AND status = 'paid'
  ) INTO v_has_paid;

  IF NOT v_has_paid THEN
    RETURN 0;
  END IF;

  IF EXISTS (SELECT 1 FROM public.loyalty_ledger WHERE reference_key = v_ref) THEN
    RETURN 0;
  END IF;

  v_eligible_bdt := GREATEST(0, v_order.subtotal_bdt - v_order.discount_bdt - v_order.loyalty_discount_bdt);
  v_points := FLOOR(v_eligible_bdt / 100.0)::INTEGER;
  IF v_points <= 0 THEN
    RETURN 0;
  END IF;

  INSERT INTO public.loyalty_accounts (user_id, points_balance, lifetime_earned, lifetime_redeemed)
  VALUES (v_order.user_id, v_points, v_points, 0)
  ON CONFLICT (user_id) DO UPDATE
  SET points_balance = public.loyalty_accounts.points_balance + v_points,
      lifetime_earned = public.loyalty_accounts.lifetime_earned + v_points,
      updated_at = NOW();

  INSERT INTO public.loyalty_ledger (
    user_id, order_id, entry_type, points_delta, bdt_equivalent, reason, reference_key, created_by
  ) VALUES (
    v_order.user_id, v_order.id, 'earn', v_points, v_points::NUMERIC(12, 2),
    'Earned from delivered order ' || v_order.order_number, v_ref, auth.uid()
  );

  RETURN v_points;
END;
$$;

REVOKE ALL ON FUNCTION public.earn_order_loyalty_points(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.earn_order_loyalty_points(UUID) TO service_role;

-- Reverses coupon usage and restores redeemed loyalty points when an order is cancelled/refunded.
CREATE OR REPLACE FUNCTION public.reverse_order_benefits_atomic(
  p_order_id UUID,
  p_reason TEXT DEFAULT 'Order cancelled'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_redemption RECORD;
  v_restore_ref TEXT := 'order_restore_redeem:' || p_order_id::TEXT;
  v_reverse_earn_ref TEXT := 'order_reverse_earn:' || p_order_id::TEXT;
  v_earned INTEGER := 0;
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT id, user_id, order_number, loyalty_points_redeemed
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Release applied coupon redemption safely
  FOR v_redemption IN
    SELECT id, coupon_id FROM public.coupon_redemptions
    WHERE order_id = p_order_id AND status = 'applied'
    FOR UPDATE
  LOOP
    UPDATE public.coupon_redemptions SET status = 'released' WHERE id = v_redemption.id;
    UPDATE public.coupons SET used_count = GREATEST(0, used_count - 1) WHERE id = v_redemption.coupon_id;
  END LOOP;

  -- Restore redeemed points if not already restored
  IF v_order.user_id IS NOT NULL
     AND v_order.loyalty_points_redeemed > 0
     AND NOT EXISTS (SELECT 1 FROM public.loyalty_ledger WHERE reference_key = v_restore_ref) THEN
    INSERT INTO public.loyalty_accounts (user_id, points_balance, lifetime_earned, lifetime_redeemed)
    VALUES (v_order.user_id, v_order.loyalty_points_redeemed, 0, 0)
    ON CONFLICT (user_id) DO UPDATE
    SET points_balance = public.loyalty_accounts.points_balance + v_order.loyalty_points_redeemed,
        lifetime_redeemed = GREATEST(0, public.loyalty_accounts.lifetime_redeemed - v_order.loyalty_points_redeemed),
        updated_at = NOW();

    INSERT INTO public.loyalty_ledger (
      user_id, order_id, entry_type, points_delta, bdt_equivalent, reason, reference_key, created_by
    ) VALUES (
      v_order.user_id, v_order.id, 'reversal', v_order.loyalty_points_redeemed,
      v_order.loyalty_points_redeemed::NUMERIC(12, 2),
      left('Restored redeemed points: ' || COALESCE(p_reason, 'Order cancelled'), 240),
      v_restore_ref, auth.uid()
    );
  END IF;

  -- Reverse previously earned points (never dropping balance below zero)
  SELECT COALESCE(SUM(points_delta), 0)::INTEGER INTO v_earned
  FROM public.loyalty_ledger
  WHERE order_id = p_order_id AND entry_type = 'earn';

  IF v_order.user_id IS NOT NULL
     AND v_earned > 0
     AND NOT EXISTS (SELECT 1 FROM public.loyalty_ledger WHERE reference_key = v_reverse_earn_ref) THEN
    UPDATE public.loyalty_accounts
    SET points_balance = GREATEST(0, points_balance - v_earned),
        lifetime_earned = GREATEST(0, lifetime_earned - v_earned),
        updated_at = NOW()
    WHERE user_id = v_order.user_id;

    INSERT INTO public.loyalty_ledger (
      user_id, order_id, entry_type, points_delta, bdt_equivalent, reason, reference_key, created_by
    ) VALUES (
      v_order.user_id, v_order.id, 'reversal', -v_earned, v_earned::NUMERIC(12, 2),
      left('Reversed earned points: ' || COALESCE(p_reason, 'Order refunded/cancelled'), 240),
      v_reverse_earn_ref, auth.uid()
    );
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.reverse_order_benefits_atomic(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reverse_order_benefits_atomic(UUID, TEXT) TO service_role;

-- ============================================================================
-- 4. BATCH 13 — NOTIFICATION PREFERENCES & RETRYABLE OUTBOX
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  in_app_orders BOOLEAN NOT NULL DEFAULT TRUE,
  in_app_repairs BOOLEAN NOT NULL DEFAULT TRUE,
  in_app_buybacks BOOLEAN NOT NULL DEFAULT TRUE,
  in_app_sellers BOOLEAN NOT NULL DEFAULT TRUE,
  in_app_account BOOLEAN NOT NULL DEFAULT TRUE,
  in_app_promotions BOOLEAN NOT NULL DEFAULT FALSE,
  email_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  sms_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  whatsapp_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_notification_preferences_updated ON public.notification_preferences;
CREATE TRIGGER trg_notification_preferences_updated
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.notification_preferences FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.notification_preferences TO authenticated;

DROP POLICY IF EXISTS "Users manage own notification preferences" ON public.notification_preferences;
DROP POLICY IF EXISTS "Users read own notification preferences" ON public.notification_preferences;
CREATE POLICY "Users read own notification preferences"
  ON public.notification_preferences FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Active users insert own notification preferences" ON public.notification_preferences;
CREATE POLICY "Active users insert own notification preferences"
  ON public.notification_preferences FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_active_account());

DROP POLICY IF EXISTS "Active users update own notification preferences" ON public.notification_preferences;
CREATE POLICY "Active users update own notification preferences"
  ON public.notification_preferences FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() AND public.is_active_account())
  WITH CHECK (user_id = auth.uid() AND public.is_active_account());

CREATE TABLE IF NOT EXISTS public.notification_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('in_app', 'email', 'sms', 'whatsapp')),
  event_type TEXT NOT NULL,
  entity_type TEXT NOT NULL DEFAULT '',
  entity_id TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  dedupe_key TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'sent', 'failed', 'skipped_unconfigured', 'skipped_preference')),
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  last_error TEXT NOT NULL DEFAULT '',
  next_retry_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notification_outbox_status
  ON public.notification_outbox (status, next_retry_at, created_at DESC);

ALTER TABLE public.notification_outbox ENABLE ROW LEVEL SECURITY;
-- Strictly server/service_role managed; raw delivery errors never exposed to end users.
REVOKE ALL PRIVILEGES ON TABLE public.notification_outbox FROM PUBLIC, anon, authenticated;

-- ============================================================================
-- 5. BATCH 14 — OPERATIONAL DISPUTES & EXCEPTIONS WORKFLOW
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.operational_disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL
    CHECK (entity_type IN ('order', 'buyback_request', 'repair_job', 'seller_payout')),
  entity_id UUID NOT NULL,
  reference_code TEXT NOT NULL DEFAULT '',
  opened_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  category TEXT NOT NULL CHECK (
    category IN (
      'delivery_issue',
      'payment_mismatch',
      'item_quality',
      'buyback_valuation',
      'repair_quality',
      'seller_settlement',
      'other'
    )
  ),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved', 'dismissed')),
  summary TEXT NOT NULL CHECK (length(trim(summary)) >= 10 AND length(summary) <= 1500),
  resolution_note TEXT NOT NULL DEFAULT '' CHECK (length(resolution_note) <= 1500),
  admin_notes TEXT NOT NULL DEFAULT '',
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_operational_disputes_status
  ON public.operational_disputes (status, priority, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_operational_disputes_owner
  ON public.operational_disputes (opened_by, created_at DESC);

-- Prevent duplicate active disputes on the same entity by the same user
CREATE UNIQUE INDEX IF NOT EXISTS uq_operational_disputes_open_case
  ON public.operational_disputes (opened_by, entity_type, entity_id)
  WHERE status IN ('open', 'investigating') AND opened_by IS NOT NULL;

DROP TRIGGER IF EXISTS trg_operational_disputes_updated ON public.operational_disputes;
CREATE TRIGGER trg_operational_disputes_updated
  BEFORE UPDATE ON public.operational_disputes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.operational_disputes ENABLE ROW LEVEL SECURITY;

-- Column-level privacy: internal admin_notes, assigned_to, resolved_by stay excluded from authenticated SELECT.
REVOKE ALL PRIVILEGES ON TABLE public.operational_disputes FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id,
  entity_type,
  entity_id,
  reference_code,
  opened_by,
  category,
  priority,
  status,
  summary,
  resolution_note,
  resolved_at,
  created_at,
  updated_at
) ON TABLE public.operational_disputes TO authenticated;

DROP POLICY IF EXISTS "Users read own disputes; admins read all" ON public.operational_disputes;
CREATE POLICY "Users read own disputes; admins read all"
  ON public.operational_disputes FOR SELECT
  TO authenticated
  USING (opened_by = auth.uid() OR public.is_admin());

CREATE OR REPLACE FUNCTION public.submit_operational_dispute(
  p_entity_type TEXT,
  p_entity_id UUID,
  p_category TEXT,
  p_summary TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_account_status TEXT;
  v_ref TEXT := '';
  v_summary TEXT := trim(COALESCE(p_summary, ''));
  v_dispute_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to open a dispute';
  END IF;

  SELECT account_status INTO v_account_status
  FROM public.profiles WHERE id = v_user_id;
  IF v_account_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'Account is not active';
  END IF;

  IF length(v_summary) < 10 OR length(v_summary) > 1500 THEN
    RAISE EXCEPTION 'Dispute summary must be between 10 and 1500 characters';
  END IF;

  IF p_entity_type = 'order' THEN
    IF p_category NOT IN ('delivery_issue', 'payment_mismatch', 'item_quality', 'other') THEN
      RAISE EXCEPTION 'Invalid dispute category "%" for order', p_category;
    END IF;
    SELECT order_number INTO v_ref FROM public.orders WHERE id = p_entity_id AND user_id = v_user_id;
  ELSIF p_entity_type = 'buyback_request' THEN
    IF p_category NOT IN ('buyback_valuation', 'delivery_issue', 'payment_mismatch', 'other') THEN
      RAISE EXCEPTION 'Invalid dispute category "%" for buyback request', p_category;
    END IF;
    SELECT reference_code INTO v_ref FROM public.buyback_requests WHERE id = p_entity_id AND user_id = v_user_id;
  ELSIF p_entity_type = 'repair_job' THEN
    IF p_category NOT IN ('repair_quality', 'delivery_issue', 'payment_mismatch', 'other') THEN
      RAISE EXCEPTION 'Invalid dispute category "%" for repair job', p_category;
    END IF;
    SELECT reference_code INTO v_ref FROM public.repair_jobs WHERE id = p_entity_id AND user_id = v_user_id;
  ELSIF p_entity_type = 'seller_payout' THEN
    IF p_category NOT IN ('seller_settlement', 'payment_mismatch', 'other') THEN
      RAISE EXCEPTION 'Invalid dispute category "%" for seller payout', p_category;
    END IF;
    SELECT 'PAYOUT-' || left(sp.id::TEXT, 8) INTO v_ref
    FROM public.seller_payouts sp
    JOIN public.seller_applications sa ON sa.id = sp.seller_id
    WHERE sp.id = p_entity_id AND sa.user_id = v_user_id;
  ELSE
    RAISE EXCEPTION 'Invalid dispute entity type';
  END IF;

  IF v_ref IS NULL OR v_ref = '' THEN
    RAISE EXCEPTION 'Referenced record not found for your account';
  END IF;

  INSERT INTO public.operational_disputes (
    entity_type, entity_id, reference_code, opened_by, category, priority, status, summary, admin_notes
  ) VALUES (
    p_entity_type, p_entity_id, v_ref, v_user_id, p_category, 'medium', 'open', v_summary, ''
  )
  RETURNING id INTO v_dispute_id;

  RETURN v_dispute_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_operational_dispute(TEXT, UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_operational_dispute(TEXT, UUID, TEXT, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
