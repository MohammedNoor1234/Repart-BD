-- RePart BD — Atomic RPCs for Order Placement, Inventory Adjustment & First-Admin Bootstrap

-- ============================================================================
-- 1. ATOMIC INVENTORY ADJUSTMENT
-- ============================================================================

CREATE OR REPLACE FUNCTION public.adjust_inventory_atomic(
  p_product_id UUID,
  p_quantity_delta INTEGER,
  p_movement_type public.inventory_movement_type,
  p_reason TEXT,
  p_unit_cost_bdt NUMERIC DEFAULT NULL,
  p_source_buyback_id UUID DEFAULT NULL,
  p_reference_id UUID DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_stock INTEGER;
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'Unauthorized: staff privileges required';
  END IF;

  UPDATE public.products
  SET stock_qty = stock_qty + p_quantity_delta
  WHERE id = p_product_id
    AND stock_qty + p_quantity_delta >= 0
  RETURNING stock_qty INTO v_new_stock;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Insufficient stock or product not found for product %', p_product_id;
  END IF;

  INSERT INTO public.inventory_movements (
    product_id,
    movement_type,
    quantity_delta,
    balance_after,
    unit_cost_bdt,
    source_buyback_id,
    reference_id,
    reason,
    performed_by
  ) VALUES (
    p_product_id,
    p_movement_type,
    p_quantity_delta,
    v_new_stock,
    p_unit_cost_bdt,
    p_source_buyback_id,
    p_reference_id,
    p_reason,
    auth.uid()
  );

  RETURN v_new_stock;
END;
$$;

-- ============================================================================
-- 2. ATOMIC ORDER CREATION FROM SERVER-VALIDATED ITEMS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_order_atomic(
  p_order_number TEXT,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_customer_email TEXT,
  p_shipping_address JSONB,
  p_delivery_method TEXT,
  p_delivery_instructions TEXT,
  p_delivery_fee_bdt NUMERIC,
  p_payment_method public.payment_method,
  p_policy_snapshot JSONB,
  p_items JSONB -- Array of { "product_id": uuid, "quantity": int }
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_order_id UUID;
  v_subtotal NUMERIC(12, 2) := 0;
  v_total NUMERIC(12, 2) := 0;
  v_item JSONB;
  v_product RECORD;
  v_qty INTEGER;
  v_line_total NUMERIC(12, 2);
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to place an order';
  END IF;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item';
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
    p_delivery_fee_bdt,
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
      order_id,
      product_id,
      sku_snapshot,
      name_snapshot,
      condition_grade_snapshot,
      test_status_snapshot,
      unit_price_bdt,
      quantity,
      line_total_bdt
    ) VALUES (
      v_order_id,
      v_product.id,
      v_product.sku,
      v_product.name,
      v_product.condition_grade,
      v_product.test_status,
      v_product.price_bdt,
      v_qty,
      v_line_total
    );

    UPDATE public.products
    SET stock_qty = stock_qty - v_qty
    WHERE id = v_product.id;

    INSERT INTO public.inventory_movements (
      product_id,
      movement_type,
      quantity_delta,
      balance_after,
      reference_id,
      reason,
      performed_by
    ) VALUES (
      v_product.id,
      'order_deduction',
      -v_qty,
      v_product.stock_qty - v_qty,
      v_order_id,
      'Order placed: ' || p_order_number,
      v_user_id
    );
  END LOOP;

  v_total := ROUND(v_subtotal + p_delivery_fee_bdt, 2);

  UPDATE public.orders
  SET subtotal_bdt = v_subtotal,
      total_bdt = v_total
  WHERE id = v_order_id;

  INSERT INTO public.payments (
    payable_type,
    order_id,
    payment_method,
    amount_bdt,
    status
  ) VALUES (
    'order',
    v_order_id,
    p_payment_method,
    v_total,
    'pending'
  );

  INSERT INTO public.shipments (
    shippable_type,
    order_id,
    shipping_responsibility,
    charged_to_customer_bdt,
    status
  ) VALUES (
    'order',
    v_order_id,
    'customer',
    p_delivery_fee_bdt,
    'pending'
  );

  INSERT INTO public.order_status_history (
    order_id,
    from_status,
    to_status,
    note,
    changed_by
  ) VALUES (
    v_order_id,
    NULL,
    'pending_confirmation',
    'Order submitted by customer',
    v_user_id
  );

  RETURN v_order_id;
END;
$$;
