-- RePart BD — Phase 5: Products, Inventory & Recovered Component Promotion Hardening
-- Does NOT modify migrations 0001–0005.

-- ============================================================================
-- 1. ALLOW STAFF TO UPDATE product_images (e.g., primary image & alt_text)
-- ============================================================================

DROP POLICY IF EXISTS "Staff update product images" ON storage.objects;
CREATE POLICY "Staff update product images"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'product-images' AND public.is_staff())
  WITH CHECK (bucket_id = 'product-images' AND public.is_staff());

-- ============================================================================
-- 2. HARDEN adjust_inventory_atomic (NON-ZERO DELTA, REQUIRED REASON)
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

  IF p_quantity_delta IS NULL OR p_quantity_delta = 0 THEN
    RAISE EXCEPTION 'Quantity change must be non-zero';
  END IF;

  IF p_reason IS NULL OR length(trim(p_reason)) < 3 THEN
    RAISE EXCEPTION 'A clear reason (at least 3 characters) is required for every stock adjustment';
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
    trim(p_reason),
    auth.uid()
  );

  RETURN v_new_stock;
END;
$$;

REVOKE ALL ON FUNCTION public.adjust_inventory_atomic(UUID, INTEGER, public.inventory_movement_type, TEXT, NUMERIC, UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.adjust_inventory_atomic(UUID, INTEGER, public.inventory_movement_type, TEXT, NUMERIC, UUID, UUID) TO authenticated;

-- ============================================================================
-- 3. ATOMIC PROMOTION OF RECOVERED COMPONENTS INTO CATALOG & INVENTORY
-- ============================================================================
-- Enforces:
--   - Staff only (public.is_staff())
--   - Parent buyback must be paid/recovered and recovery_records.purchase_verified = TRUE
--   - Component must not already be added_to_inventory
--   - recycling_only components can NEVER enter inventory
--   - untested / failed_donor components can NEVER enter published sellable stock directly
--     (draft/donor staging only until tested & approved)
--   - Preserves source_buyback_id and logs inventory_movements ('recovery_in')

CREATE OR REPLACE FUNCTION public.promote_recovered_component_to_inventory(
  p_component_id UUID,
  p_mode TEXT, -- 'existing_product' | 'new_product'
  p_product_id UUID DEFAULT NULL,
  p_new_product JSONB DEFAULT NULL,
  p_reason TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_comp RECORD;
  v_target_product_id UUID;
  v_target_status public.product_status;
  v_new_stock INTEGER;
  v_reason TEXT;
  v_new_status public.product_status;
  v_new_cat UUID;
  v_new_brand UUID;
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'Unauthorized: staff privileges required';
  END IF;

  SELECT
    rc.*,
    rr.buyback_request_id,
    rr.purchase_verified,
    br.status AS buyback_status,
    br.reference_code
  INTO v_comp
  FROM public.recovered_components rc
  JOIN public.recovery_records rr ON rr.id = rc.recovery_record_id
  JOIN public.buyback_requests br ON br.id = rr.buyback_request_id
  WHERE rc.id = p_component_id
  FOR UPDATE OF rc;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Recovered component % not found', p_component_id;
  END IF;

  IF v_comp.added_to_inventory THEN
    RAISE EXCEPTION 'Component "%" has already been added to inventory', v_comp.component_name;
  END IF;

  IF NOT v_comp.purchase_verified OR v_comp.buyback_status NOT IN ('paid', 'recovered') THEN
    RAISE EXCEPTION 'Source buyback % is not purchase-verified (status: %)',
      v_comp.reference_code, v_comp.buyback_status;
  END IF;

  IF v_comp.test_status = 'recycling_only' THEN
    RAISE EXCEPTION 'Recycling-only components cannot be added to catalog inventory';
  END IF;

  v_reason := COALESCE(
    NULLIF(trim(p_reason), ''),
    'Recovered from buyback ' || v_comp.reference_code || ': ' || v_comp.component_name
  );

  IF p_mode = 'existing_product' THEN
    IF p_product_id IS NULL THEN
      RAISE EXCEPTION 'Target product_id is required when adding to an existing product';
    END IF;

    SELECT id, status INTO v_target_product_id, v_target_status
    FROM public.products
    WHERE id = p_product_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Target product % not found', p_product_id;
    END IF;

    IF v_target_status = 'published'
       AND v_comp.test_status NOT IN ('tested_working', 'partially_tested') THEN
      RAISE EXCEPTION 'Cannot add % component directly to published sellable stock. Save as draft or finish testing first.',
        v_comp.test_status;
    END IF;

    UPDATE public.products
    SET stock_qty = stock_qty + v_comp.quantity,
        source_buyback_id = COALESCE(source_buyback_id, v_comp.buyback_request_id)
    WHERE id = v_target_product_id
    RETURNING stock_qty INTO v_new_stock;

  ELSIF p_mode = 'new_product' THEN
    IF p_new_product IS NULL THEN
      RAISE EXCEPTION 'Product details are required to create a new catalog item';
    END IF;

    v_new_status := COALESCE((p_new_product->>'status')::public.product_status, 'draft');
    IF v_new_status = 'published'
       AND v_comp.test_status NOT IN ('tested_working', 'partially_tested') THEN
      RAISE EXCEPTION 'Only tested_working or partially_tested components may be published directly as sellable stock';
    END IF;

    v_new_cat := COALESCE(NULLIF(p_new_product->>'category_id', '')::UUID, v_comp.category_id);
    IF v_new_cat IS NULL THEN
      RAISE EXCEPTION 'Product category is required';
    END IF;
    v_new_brand := NULLIF(p_new_product->>'brand_id', '')::UUID;

    INSERT INTO public.products (
      sku,
      slug,
      name,
      category_id,
      brand_id,
      price_bdt,
      stock_qty,
      min_stock_threshold,
      condition_grade,
      test_status,
      test_notes,
      warranty_days,
      return_eligible,
      short_description,
      description,
      status,
      source_buyback_id
    ) VALUES (
      trim(p_new_product->>'sku'),
      trim(p_new_product->>'slug'),
      COALESCE(NULLIF(trim(p_new_product->>'name'), ''), v_comp.component_name),
      v_new_cat,
      v_new_brand,
      COALESCE((p_new_product->>'price_bdt')::NUMERIC, 0),
      v_comp.quantity,
      COALESCE((p_new_product->>'min_stock_threshold')::INTEGER, 1),
      v_comp.condition_grade,
      v_comp.test_status,
      v_comp.test_notes,
      COALESCE((p_new_product->>'warranty_days')::INTEGER, 0),
      COALESCE((p_new_product->>'return_eligible')::BOOLEAN, v_comp.test_status IN ('tested_working', 'partially_tested')),
      COALESCE(p_new_product->>'short_description', 'Recovered component from verified buyback ' || v_comp.reference_code),
      COALESCE(p_new_product->>'description', ''),
      v_new_status,
      v_comp.buyback_request_id
    )
    RETURNING id, stock_qty INTO v_target_product_id, v_new_stock;
  ELSE
    RAISE EXCEPTION 'Invalid promotion mode "%". Use existing_product or new_product.', p_mode;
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
    v_target_product_id,
    'recovery_in',
    v_comp.quantity,
    v_new_stock,
    v_comp.allocated_cost_bdt,
    v_comp.buyback_request_id,
    v_comp.id,
    v_reason,
    auth.uid()
  );

  UPDATE public.recovered_components
  SET product_id = v_target_product_id,
      added_to_inventory = TRUE
  WHERE id = v_comp.id;

  RETURN v_target_product_id;
END;
$$;

REVOKE ALL ON FUNCTION public.promote_recovered_component_to_inventory(UUID, TEXT, UUID, JSONB, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.promote_recovered_component_to_inventory(UUID, TEXT, UUID, JSONB, TEXT) TO authenticated;
