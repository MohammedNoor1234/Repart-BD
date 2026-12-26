-- RePart BD — Security & Data Integrity Fixes (Audit Remediation)
-- Addresses findings in docs/DATABASE_AUDIT.md without modifying migrations 0001–0003.

-- ============================================================================
-- 1. ENFORCE PURCHASE-VERIFIED COMPONENT RECOVERY IN DATABASE
-- ============================================================================

CREATE OR REPLACE FUNCTION public.enforce_purchase_verified_recovery()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status public.buyback_status;
BEGIN
  SELECT status INTO v_status
  FROM public.buyback_requests
  WHERE id = NEW.buyback_request_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Buyback request % does not exist', NEW.buyback_request_id;
  END IF;

  IF v_status NOT IN ('paid', 'recovered') THEN
    RAISE EXCEPTION 'Cannot create recovery record for buyback % with status %. Only paid or recovered devices may enter component recovery.',
      NEW.buyback_request_id, v_status;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_recovery_requires_paid_buyback ON public.recovery_records;
CREATE TRIGGER trg_recovery_requires_paid_buyback
  BEFORE INSERT OR UPDATE OF buyback_request_id ON public.recovery_records
  FOR EACH ROW EXECUTE FUNCTION public.enforce_purchase_verified_recovery();

-- ============================================================================
-- 2. QUOTATIONS & DECISIONS COMPOSITE INTEGRITY
-- ============================================================================

ALTER TABLE public.quotations
  DROP CONSTRAINT IF EXISTS uq_quotations_id_buyback;
ALTER TABLE public.quotations
  ADD CONSTRAINT uq_quotations_id_buyback UNIQUE (id, buyback_request_id);

ALTER TABLE public.quotation_decisions
  DROP CONSTRAINT IF EXISTS fk_quotation_decisions_match_buyback;
ALTER TABLE public.quotation_decisions
  ADD CONSTRAINT fk_quotation_decisions_match_buyback
  FOREIGN KEY (quotation_id, buyback_request_id)
  REFERENCES public.quotations(id, buyback_request_id)
  ON DELETE CASCADE;

-- Prevent multiple simultaneous pending final quotations on the same buyback request
CREATE UNIQUE INDEX IF NOT EXISTS uq_one_pending_final_quote_per_buyback
  ON public.quotations (buyback_request_id)
  WHERE stage = 'final' AND status = 'pending';

-- ============================================================================
-- 3. SHIPMENTS XOR CONSTRAINT & PARTIAL UNIQUE INDEXES
-- ============================================================================

ALTER TABLE public.shipments
  DROP CONSTRAINT IF EXISTS chk_shipments_target_matches_type;
ALTER TABLE public.shipments
  ADD CONSTRAINT chk_shipments_target_matches_type CHECK (
    (shippable_type = 'order' AND order_id IS NOT NULL AND buyback_request_id IS NULL) OR
    (shippable_type IN ('buyback_inbound', 'buyback_return') AND buyback_request_id IS NOT NULL AND order_id IS NULL)
  );

-- Only one default address per user
CREATE UNIQUE INDEX IF NOT EXISTS uq_addresses_one_default_per_user
  ON public.addresses (user_id)
  WHERE is_default = TRUE;

-- Only one primary image per product
CREATE UNIQUE INDEX IF NOT EXISTS uq_product_images_one_primary
  ON public.product_images (product_id)
  WHERE is_primary = TRUE;

-- Prevent duplicate line items for the same order_item inside one refund
ALTER TABLE public.refund_items
  DROP CONSTRAINT IF EXISTS uq_refund_items_refund_order_item;
ALTER TABLE public.refund_items
  ADD CONSTRAINT uq_refund_items_refund_order_item UNIQUE (refund_id, order_item_id);

-- ============================================================================
-- 4. REFUND ELIGIBILITY & LINE-ITEM QUANTITY ENFORCEMENT
-- ============================================================================

CREATE OR REPLACE FUNCTION public.enforce_refund_eligibility()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_paid_total NUMERIC(12, 2);
  v_prior_refunded NUMERIC(12, 2);
  v_eligible NUMERIC(12, 2);
BEGIN
  IF NOT public.is_admin() THEN
    NEW.status := 'requested';
    NEW.approved_amount_bdt := NULL;
    NEW.decided_by := NULL;
    NEW.decided_at := NULL;
    NEW.refunded_at := NULL;
  END IF;

  SELECT COALESCE(SUM(amount_bdt), 0) INTO v_paid_total
  FROM public.payments
  WHERE order_id = NEW.order_id AND status = 'paid';

  SELECT COALESCE(SUM(COALESCE(approved_amount_bdt, requested_amount_bdt)), 0) INTO v_prior_refunded
  FROM public.refunds
  WHERE order_id = NEW.order_id
    AND status IN ('approved', 'return_in_progress', 'refund_processing', 'refunded')
    AND id IS DISTINCT FROM NEW.id;

  v_eligible := GREATEST(0, ROUND(v_paid_total - v_prior_refunded, 2));
  NEW.eligible_max_bdt := v_eligible;

  IF NEW.requested_amount_bdt > v_eligible THEN
    RAISE EXCEPTION 'Requested refund amount (%) exceeds eligible paid balance (%)',
      NEW.requested_amount_bdt, v_eligible;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_refund_eligibility ON public.refunds;
CREATE TRIGGER trg_refund_eligibility
  BEFORE INSERT ON public.refunds
  FOR EACH ROW EXECUTE FUNCTION public.enforce_refund_eligibility();

CREATE OR REPLACE FUNCTION public.enforce_refund_item_quantity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ordered_qty INTEGER;
  v_order_id UUID;
  v_refund_order_id UUID;
  v_already_refunded INTEGER;
BEGIN
  SELECT oi.quantity, oi.order_id INTO v_ordered_qty, v_order_id
  FROM public.order_items oi
  WHERE oi.id = NEW.order_item_id;

  SELECT r.order_id INTO v_refund_order_id
  FROM public.refunds r
  WHERE r.id = NEW.refund_id;

  IF v_order_id IS DISTINCT FROM v_refund_order_id THEN
    RAISE EXCEPTION 'Refund item does not belong to the refunded order';
  END IF;

  SELECT COALESCE(SUM(ri.quantity), 0) INTO v_already_refunded
  FROM public.refund_items ri
  JOIN public.refunds r ON r.id = ri.refund_id
  WHERE ri.order_item_id = NEW.order_item_id
    AND r.status NOT IN ('rejected', 'closed')
    AND ri.id IS DISTINCT FROM NEW.id;

  IF (v_already_refunded + NEW.quantity) > v_ordered_qty THEN
    RAISE EXCEPTION 'Refund quantity exceeds purchased quantity (% already requested, % ordered)',
      v_already_refunded, v_ordered_qty;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_refund_item_qty ON public.refund_items;
CREATE TRIGGER trg_refund_item_qty
  BEFORE INSERT OR UPDATE OF quantity, order_item_id ON public.refund_items
  FOR EACH ROW EXECUTE FUNCTION public.enforce_refund_item_quantity();

-- ============================================================================
-- 5. TIGHTEN RLS POLICIES (BLOCK DIRECT ORDER FORGERY & FIX REFUND_ITEMS)
-- ============================================================================

-- Remove direct client INSERT on orders; orders must go through create_order_atomic()
DROP POLICY IF EXISTS "Users create own orders" ON public.orders;

-- Enforce initial status on customer-submitted buyback requests
DROP POLICY IF EXISTS "Authenticated users create own buyback requests" ON public.buyback_requests;
CREATE POLICY "Authenticated users create own buyback requests"
  ON public.buyback_requests FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND user_id = auth.uid()
    AND status = 'submitted'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.account_status = 'active'
    )
  );

-- Restrict customer inserts on buyback_status_history to initial 'submitted' entry only
DROP POLICY IF EXISTS "Staff manage buyback status history" ON public.buyback_status_history;
CREATE POLICY "Staff insert buyback status history"
  ON public.buyback_status_history FOR INSERT
  WITH CHECK (
    public.is_staff()
    OR (
      changed_by = auth.uid()
      AND from_status IS NULL
      AND to_status = 'submitted'
      AND EXISTS (
        SELECT 1 FROM public.buyback_requests br
        WHERE br.id = buyback_request_id AND br.user_id = auth.uid()
      )
    )
  );

-- Enforce initial status on customer-created refund requests
DROP POLICY IF EXISTS "Users request refund on own order" ON public.refunds;
CREATE POLICY "Users request refund on own order"
  ON public.refunds FOR INSERT
  WITH CHECK (
    requested_by = auth.uid()
    AND status = 'requested'
    AND EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.user_id = auth.uid()
    )
  );

-- Add missing INSERT policy for refund_items (owners of requested refund or staff)
DROP POLICY IF EXISTS "Owners and staff insert refund items" ON public.refund_items;
CREATE POLICY "Owners and staff insert refund items"
  ON public.refund_items FOR INSERT
  WITH CHECK (
    public.is_staff()
    OR EXISTS (
      SELECT 1 FROM public.refunds r
      WHERE r.id = refund_id
        AND r.requested_by = auth.uid()
        AND r.status = 'requested'
    )
  );

-- ============================================================================
-- 6. HARDEN create_order_atomic (SERVER-SIDE SHIPPING FEE & MANUAL MFS REF)
-- ============================================================================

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
  p_items JSONB, -- Array of { "product_id": uuid, "quantity": int }
  p_manual_reference TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_account_status TEXT;
  v_order_id UUID;
  v_subtotal NUMERIC(12, 2) := 0;
  v_delivery_fee NUMERIC(12, 2) := 0;
  v_total NUMERIC(12, 2) := 0;
  v_rules JSONB;
  v_dhaka_fee NUMERIC(12, 2);
  v_outside_fee NUMERIC(12, 2);
  v_free_threshold NUMERIC(12, 2);
  v_district TEXT;
  v_item JSONB;
  v_product RECORD;
  v_qty INTEGER;
  v_line_total NUMERIC(12, 2);
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to place an order';
  END IF;

  SELECT account_status INTO v_account_status
  FROM public.profiles
  WHERE id = v_user_id;

  IF v_account_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'Account is not active';
  END IF;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item';
  END IF;

  IF p_payment_method IN ('manual_bkash', 'manual_nagad', 'manual_bank_transfer')
     AND (p_manual_reference IS NULL OR length(trim(p_manual_reference)) < 4) THEN
    RAISE EXCEPTION 'Transaction reference is required for manual MFS or bank transfer payments';
  END IF;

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
    policy_snapshot
  ) VALUES (
    p_order_number,
    v_user_id,
    p_customer_name,
    p_customer_phone,
    p_customer_email,
    p_shipping_address,
    p_delivery_method,
    COALESCE(p_delivery_instructions, ''),
    0,
    0,
    0,
    'pending_confirmation',
    TRUE,
    p_policy_snapshot
  )
  RETURNING id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::INTEGER;
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Invalid item quantity';
    END IF;

    SELECT id, sku, name, price_bdt, stock_qty, condition_grade, test_status, status
    INTO v_product
    FROM public.products
    WHERE id = (v_item->>'product_id')::UUID
    FOR UPDATE;

    IF NOT FOUND OR v_product.status <> 'published' THEN
      RAISE EXCEPTION 'Product % is unavailable', v_item->>'product_id';
    END IF;

    IF v_product.stock_qty < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for % (available: %, requested: %)',
        v_product.name, v_product.stock_qty, v_qty;
    END IF;

    v_line_total := ROUND(v_product.price_bdt * v_qty, 2);
    v_subtotal := v_subtotal + v_line_total;

    INSERT INTO public.order_items (
      order_id, product_id, sku_snapshot, name_snapshot,
      condition_grade_snapshot, test_status_snapshot,
      unit_price_bdt, quantity, line_total_bdt
    ) VALUES (
      v_order_id, v_product.id, v_product.sku, v_product.name,
      v_product.condition_grade, v_product.test_status,
      v_product.price_bdt, v_qty, v_line_total
    );

    UPDATE public.products
    SET stock_qty = stock_qty - v_qty
    WHERE id = v_product.id;

    INSERT INTO public.inventory_movements (
      product_id, movement_type, quantity_delta, balance_after,
      reference_id, reason, performed_by
    ) VALUES (
      v_product.id, 'order_deduction', -v_qty, v_product.stock_qty - v_qty,
      v_order_id, 'Order placed: ' || p_order_number, v_user_id
    );
  END LOOP;

  -- Compute authoritative shipping fee from site_settings (never trust client input)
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

  -- Clear user's persisted cart after successful order placement
  DELETE FROM public.cart_items
  WHERE cart_id IN (SELECT id FROM public.carts WHERE user_id = v_user_id);

  RETURN v_order_id;
END;
$$;
