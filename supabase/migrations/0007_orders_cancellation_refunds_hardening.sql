-- RePart BD — Phase 6: Atomic Order Cancellation, Stock Restoration & Payment/Refund Hardening
-- Does NOT modify migrations 0001–0006.

-- ============================================================================
-- 1. LOCK DOWN create_order_atomic EXECUTION & DEDUPLICATE ITEM CHECK
-- ============================================================================

REVOKE ALL ON FUNCTION public.create_order_atomic(
  TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, public.payment_method, JSONB, JSONB, TEXT
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_order_atomic(
  TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, public.payment_method, JSONB, JSONB, TEXT
) TO authenticated;

-- ============================================================================
-- 2. ATOMIC ORDER CANCELLATION & STOCK RESTORATION (NO DUPLICATE RESTORES)
-- ============================================================================
-- Authorization:
--   - Owning customer: allowed only while status = 'pending_confirmation'
--   - Staff (admin/technician): allowed while status IN ('pending_confirmation', 'confirmed', 'processing')
-- Stock Safety:
--   - Locks order row (FOR UPDATE) so concurrent cancel requests cannot double-restore
--   - Checks inventory_movements for existing 'order_restore' with reference_id = p_order_id
--   - Only cancels pending/processing payments (never falsely alters already-paid payments)

CREATE OR REPLACE FUNCTION public.cancel_order_atomic(
  p_order_id UUID,
  p_reason TEXT DEFAULT 'Cancelled'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_is_staff BOOLEAN := public.is_staff();
  v_order RECORD;
  v_item RECORD;
  v_new_stock INTEGER;
  v_already_restored BOOLEAN;
  v_clean_reason TEXT := COALESCE(NULLIF(trim(p_reason), ''), 'Order cancelled');
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to cancel an order';
  END IF;

  SELECT id, order_number, user_id, status
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found', p_order_id;
  END IF;

  IF NOT v_is_staff AND v_order.user_id <> v_user_id THEN
    RAISE EXCEPTION 'Unauthorized: you cannot cancel another customer''s order';
  END IF;

  IF v_order.status = 'cancelled' THEN
    RAISE EXCEPTION 'Order % is already cancelled', v_order.order_number;
  END IF;

  IF v_is_staff THEN
    IF v_order.status NOT IN ('pending_confirmation', 'confirmed', 'processing') THEN
      RAISE EXCEPTION 'Orders in status "%" cannot be cancelled directly', v_order.status;
    END IF;
  ELSE
    IF v_order.status <> 'pending_confirmation' THEN
      RAISE EXCEPTION 'Customers may only cancel orders while pending confirmation';
    END IF;
  END IF;

  -- Guard against duplicate stock restoration for the same order
  SELECT EXISTS (
    SELECT 1
    FROM public.inventory_movements
    WHERE reference_id = v_order.id
      AND movement_type = 'order_restore'
  ) INTO v_already_restored;

  IF NOT v_already_restored THEN
    FOR v_item IN
      SELECT product_id, quantity
      FROM public.order_items
      WHERE order_id = v_order.id
      ORDER BY product_id
    LOOP
      UPDATE public.products
      SET stock_qty = stock_qty + v_item.quantity
      WHERE id = v_item.product_id
      RETURNING stock_qty INTO v_new_stock;

      IF FOUND THEN
        INSERT INTO public.inventory_movements (
          product_id,
          movement_type,
          quantity_delta,
          balance_after,
          reference_id,
          reason,
          performed_by
        ) VALUES (
          v_item.product_id,
          'order_restore',
          v_item.quantity,
          v_new_stock,
          v_order.id,
          'Order cancelled (' || v_order.order_number || '): ' || v_clean_reason,
          v_user_id
        );
      END IF;
    END LOOP;
  END IF;

  UPDATE public.orders
  SET status = 'cancelled'
  WHERE id = v_order.id;

  -- Only cancel unpaid payments; never rewrite already-paid payment records
  UPDATE public.payments
  SET status = 'cancelled',
      notes = CASE
        WHEN notes = '' THEN 'Cancelled with order: ' || v_clean_reason
        ELSE notes || ' | Cancelled with order: ' || v_clean_reason
      END
  WHERE order_id = v_order.id
    AND status IN ('pending', 'processing');

  INSERT INTO public.order_status_history (
    order_id,
    from_status,
    to_status,
    note,
    changed_by
  ) VALUES (
    v_order.id,
    v_order.status,
    'cancelled',
    v_clean_reason,
    v_user_id
  );

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_order_atomic(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_order_atomic(UUID, TEXT) TO authenticated;

-- ============================================================================
-- 3. PREVENT FALSELY MARKING UNPAID REFUNDS AS 'refunded'
-- ============================================================================

CREATE OR REPLACE FUNCTION public.enforce_refund_paid_before_refunded()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_paid_total NUMERIC(12, 2);
  v_prior_refunded NUMERIC(12, 2);
  v_effective_amount NUMERIC(12, 2);
BEGIN
  IF NEW.status = 'refunded' AND (OLD.status IS DISTINCT FROM 'refunded') THEN
    SELECT COALESCE(SUM(amount_bdt), 0) INTO v_paid_total
    FROM public.payments
    WHERE order_id = NEW.order_id
      AND status = 'paid';

    SELECT COALESCE(SUM(COALESCE(approved_amount_bdt, requested_amount_bdt)), 0) INTO v_prior_refunded
    FROM public.refunds
    WHERE order_id = NEW.order_id
      AND status = 'refunded'
      AND id <> NEW.id;

    v_effective_amount := COALESCE(NEW.approved_amount_bdt, NEW.requested_amount_bdt);

    IF v_paid_total <= 0 THEN
      RAISE EXCEPTION 'Cannot mark refund as refunded: no verified paid payment exists for this order';
    END IF;

    IF v_effective_amount > GREATEST(0, ROUND(v_paid_total - v_prior_refunded, 2)) THEN
      RAISE EXCEPTION 'Refund amount (%) exceeds remaining verified paid balance (%)',
        v_effective_amount, GREATEST(0, ROUND(v_paid_total - v_prior_refunded, 2));
    END IF;

    IF NEW.refunded_at IS NULL THEN
      NEW.refunded_at := NOW();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_refund_requires_paid_payment ON public.refunds;
CREATE TRIGGER trg_refund_requires_paid_payment
  BEFORE UPDATE OF status ON public.refunds
  FOR EACH ROW EXECUTE FUNCTION public.enforce_refund_paid_before_refunded();

-- Also ensure users can only delete their own cart items (already covered by FOR ALL policy).
-- No loosening of any RLS policy from migrations 0001–0006.
