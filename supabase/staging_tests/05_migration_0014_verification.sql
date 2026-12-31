-- RePart BD — Comprehensive Staging Rollback Verification for Migration 0014 (Phase 4)
-- SAFE FOR SUPABASE SQL EDITOR (no psql meta-commands).
-- Runs entirely inside a single transaction and ALWAYS ends with ROLLBACK.
-- Run ONLY on Staging (mgpzvnqutyhgoqpphwig) AFTER applying 0014_phase4_expansion.sql.
-- Expected result on success: "Success. No rows returned" (zero persisted test data).

BEGIN;

DO $$
DECLARE
  v_missing TEXT[];
  v_bad_procs TEXT[];
BEGIN
  -- 1. Confirm all 10 new tables exist
  SELECT array_agg(t) INTO v_missing
  FROM unnest(ARRAY[
    'wishlist_items',
    'customer_preferences',
    'product_reviews',
    'coupons',
    'coupon_redemptions',
    'loyalty_accounts',
    'loyalty_ledger',
    'notification_preferences',
    'notification_outbox',
    'operational_disputes'
  ]) AS t
  WHERE NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = t
  );

  IF v_missing IS NOT NULL THEN
    RAISE EXCEPTION 'Missing 0014 tables: %', v_missing;
  END IF;

  -- 2. Confirm additive columns on public.orders
  IF (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'orders'
      AND column_name IN ('coupon_code', 'discount_bdt', 'loyalty_points_redeemed', 'loyalty_discount_bdt')
  ) <> 4 THEN
    RAISE EXCEPTION 'Missing additive benefit columns on public.orders';
  END IF;

  -- 3. Confirm ALL 6 SECURITY DEFINER functions in 0014 pin search_path = public
  SELECT array_agg(p.proname) INTO v_bad_procs
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname IN (
      'is_active_account',
      'submit_product_review',
      'create_order_with_benefits_atomic',
      'earn_order_loyalty_points',
      'reverse_order_benefits_atomic',
      'submit_operational_dispute'
    )
    AND (
      NOT p.prosecdef
      OR p.proconfig IS NULL
      OR NOT ('search_path=public' = ANY (p.proconfig))
    );

  IF v_bad_procs IS NOT NULL THEN
    RAISE EXCEPTION 'SECURITY FAIL: missing SECURITY DEFINER or search_path=public on: %', v_bad_procs;
  END IF;

  -- 4. Confirm private columns are NOT granted to anon OR authenticated
  IF has_column_privilege('anon', 'public.product_reviews', 'admin_notes', 'SELECT')
     OR has_column_privilege('anon', 'public.product_reviews', 'user_id', 'SELECT')
     OR has_column_privilege('anon', 'public.product_reviews', 'order_id', 'SELECT')
     OR has_column_privilege('authenticated', 'public.product_reviews', 'admin_notes', 'SELECT')
     OR has_column_privilege('authenticated', 'public.product_reviews', 'user_id', 'SELECT')
     OR has_column_privilege('authenticated', 'public.product_reviews', 'order_id', 'SELECT')
     OR has_column_privilege('authenticated', 'public.product_reviews', 'moderated_by', 'SELECT') THEN
    RAISE EXCEPTION 'SECURITY FAIL: private columns leaked on public.product_reviews';
  END IF;

  IF has_table_privilege('anon', 'public.coupons', 'SELECT')
     OR has_table_privilege('authenticated', 'public.coupons', 'SELECT')
     OR has_table_privilege('anon', 'public.notification_outbox', 'SELECT')
     OR has_table_privilege('authenticated', 'public.notification_outbox', 'SELECT') THEN
    RAISE EXCEPTION 'SECURITY FAIL: coupons or notification_outbox exposed to client roles';
  END IF;

  IF has_column_privilege('authenticated', 'public.operational_disputes', 'admin_notes', 'SELECT')
     OR has_column_privilege('authenticated', 'public.operational_disputes', 'assigned_to', 'SELECT')
     OR has_column_privilege('authenticated', 'public.operational_disputes', 'resolved_by', 'SELECT') THEN
    RAISE EXCEPTION 'SECURITY FAIL: internal dispute columns leaked to authenticated';
  END IF;

  -- 5. Confirm direct writes are revoked on immutable/moderated tables
  IF has_table_privilege('authenticated', 'public.product_reviews', 'INSERT')
     OR has_table_privilege('authenticated', 'public.loyalty_ledger', 'INSERT')
     OR has_table_privilege('authenticated', 'public.loyalty_accounts', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.coupon_redemptions', 'INSERT')
     OR has_table_privilege('authenticated', 'public.operational_disputes', 'INSERT') THEN
    RAISE EXCEPTION 'SECURITY FAIL: direct authenticated writes allowed on protected 0014 table';
  END IF;

  -- 6. Confirm RPC execution grants (no anon execution; server-only RPCs closed to authenticated)
  IF has_function_privilege('anon', 'public.is_active_account()', 'EXECUTE')
     OR has_function_privilege('anon', 'public.submit_product_review(uuid,uuid,smallint,text,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.create_order_with_benefits_atomic(text,text,text,text,jsonb,text,text,public.payment_method,jsonb,jsonb,text,text,text,integer)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.submit_operational_dispute(text,uuid,text,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.earn_order_loyalty_points(uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.reverse_order_benefits_atomic(uuid,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'SECURITY FAIL: over-permissive EXECUTE grant on 0014 RPC';
  END IF;

  -- 7. Confirm 0012's 12-arg create_order_atomic remains intact (zero overload collision)
  IF (
    SELECT COUNT(*) FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'create_order_atomic'
  ) <> 1 THEN
    RAISE EXCEPTION 'Unexpected create_order_atomic overload count';
  END IF;
END $$;

-- 8. Verify anon SELECT on approved reviews succeeds cleanly
SET LOCAL ROLE anon;
DO $$
BEGIN
  PERFORM COUNT(*) FROM public.product_reviews;
END $$;
RESET ROLE;

-- 9. Verify percentage coupon cap (>50% rejected) and negative loyalty balance rejected
DO $$
DECLARE
  v_rejected BOOLEAN := FALSE;
  v_user UUID;
BEGIN
  BEGIN
    INSERT INTO public.coupons (code, discount_type, discount_value)
    VALUES ('BADPCT99', 'percentage', 99);
  EXCEPTION WHEN check_violation THEN
    v_rejected := TRUE;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'Expected percentage > 50%% coupon CHECK violation';
  END IF;

  SELECT id INTO v_user FROM public.profiles LIMIT 1;
  IF v_user IS NOT NULL THEN
    v_rejected := FALSE;
    BEGIN
      INSERT INTO public.loyalty_accounts (user_id, points_balance)
      VALUES (v_user, -10)
      ON CONFLICT (user_id) DO UPDATE SET points_balance = -10;
    EXCEPTION WHEN check_violation THEN
      v_rejected := TRUE;
    END;
    IF NOT v_rejected THEN
      RAISE EXCEPTION 'Expected negative loyalty balance CHECK violation';
    END IF;
  END IF;
END $$;

-- 10. Behavioral end-to-end checks (using existing Staging profiles + temp fixtures, all rolled back)
DO $$
DECLARE
  v_u1 UUID;
  v_u2 UUID;
  v_prod UUID;
  v_ord_id UUID;
  v_ord_replay UUID;
  v_pts INTEGER;
  v_pts_replay INTEGER;
  v_coupon_id UUID;
  v_rejected BOOLEAN;
  v_cat UUID;
  v_cnt INTEGER;
  v_dispute_id UUID;
BEGIN
  SELECT id INTO v_u1 FROM public.profiles WHERE account_status = 'active' ORDER BY created_at ASC LIMIT 1;
  SELECT id INTO v_u2 FROM public.profiles WHERE account_status = 'active' AND id <> v_u1 ORDER BY created_at ASC LIMIT 1;

  IF v_u1 IS NULL OR v_u2 IS NULL THEN
    RAISE NOTICE 'Skipping multi-user behavioral checks (fewer than 2 active profiles in Staging).';
    RETURN;
  END IF;

  -- Create temporary product + coupon
  SELECT id INTO v_cat FROM public.product_categories LIMIT 1;
  IF v_cat IS NULL THEN
    RAISE NOTICE 'Skipping order/benefit checks (no product_categories row).';
    RETURN;
  END IF;

  INSERT INTO public.products (
    sku, slug, name, category_id, price_bdt, stock_qty, status, condition_grade, test_status
  ) VALUES (
    'STG0014-TEST', 'stg0014-test-part', 'Staging 0014 Test Part', v_cat, 1000, 10, 'published', 'A', 'tested_working'
  )
  RETURNING id INTO v_prod;

  INSERT INTO public.coupons (
    code, discount_type, discount_value, min_order_bdt, usage_limit, per_user_limit, is_active
  ) VALUES (
    'STG14ONE', 'percentage', 10, 500, 1, 1, TRUE
  )
  RETURNING id INTO v_coupon_id;

  -- Seed loyalty balance for u1
  INSERT INTO public.loyalty_accounts (user_id, points_balance, lifetime_earned, lifetime_redeemed)
  VALUES (v_u1, 300, 300, 0)
  ON CONFLICT (user_id) DO UPDATE SET points_balance = 300, lifetime_earned = 300, lifetime_redeemed = 0;

  -- Impersonate u1
  PERFORM set_config('request.jwt.claim.sub', v_u1::TEXT, TRUE);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u1::TEXT, 'role', 'authenticated')::TEXT, TRUE);

  -- Reject <50 loyalty points
  v_rejected := FALSE;
  BEGIN
    PERFORM public.create_order_with_benefits_atomic(
      'RPO-STG14-01', 'Test User', '01711111111', 'u1@example.com',
      '{"district":"Dhaka","division":"Dhaka","area":"Mirpur","street_address":"House 1"}'::jsonb,
      'standard_courier', '', 'cash_on_delivery'::public.payment_method, '{}'::jsonb,
      json_build_array(json_build_object('product_id', v_prod, 'quantity', 1))::jsonb,
      NULL, 'idem-stg14-low', NULL, 20
    );
  EXCEPTION WHEN OTHERS THEN
    v_rejected := TRUE;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'Expected <50 loyalty points redemption to fail';
  END IF;

  -- Place valid order with coupon (10% of 1000 = 100) + loyalty (100 pts, <= 25% of 900 = 225)
  v_ord_id := public.create_order_with_benefits_atomic(
    'RPO-STG14-02', 'Test User', '01711111111', 'u1@example.com',
    '{"district":"Dhaka","division":"Dhaka","area":"Mirpur","street_address":"House 1"}'::jsonb,
    'standard_courier', '', 'cash_on_delivery'::public.payment_method, '{}'::jsonb,
    json_build_array(json_build_object('product_id', v_prod, 'quantity', 1))::jsonb,
    NULL, 'idem-stg14-ok', 'stg14one', 100
  );

  -- Replay same idempotency key returns identical order without double deduction
  v_ord_replay := public.create_order_with_benefits_atomic(
    'RPO-STG14-03', 'Test User', '01711111111', 'u1@example.com',
    '{"district":"Dhaka","division":"Dhaka","area":"Mirpur","street_address":"House 1"}'::jsonb,
    'standard_courier', '', 'cash_on_delivery'::public.payment_method, '{}'::jsonb,
    json_build_array(json_build_object('product_id', v_prod, 'quantity', 1))::jsonb,
    NULL, 'idem-stg14-ok', 'stg14one', 100
  );
  IF v_ord_replay <> v_ord_id THEN
    RAISE EXCEPTION 'Idempotency replay returned different order ID';
  END IF;

  -- Review on non-delivered order MUST be rejected
  v_rejected := FALSE;
  BEGIN
    PERFORM public.submit_product_review(v_ord_id, v_prod, 5::SMALLINT, 'Too early', 'Trying before delivery happens.');
  EXCEPTION WHEN OTHERS THEN
    v_rejected := TRUE;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'Expected review on non-delivered order to fail';
  END IF;

  -- Wrong category for order dispute MUST be rejected
  v_rejected := FALSE;
  BEGIN
    PERFORM public.submit_operational_dispute('order', v_ord_id, 'seller_settlement', 'Wrong category test message.');
  EXCEPTION WHEN OTHERS THEN
    v_rejected := TRUE;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'Expected wrong dispute category for order to fail';
  END IF;

  -- Valid dispute succeeds; duplicate active dispute MUST be rejected
  v_dispute_id := public.submit_operational_dispute('order', v_ord_id, 'delivery_issue', 'Delivery delayed during Staging check.');
  v_rejected := FALSE;
  BEGIN
    PERFORM public.submit_operational_dispute('order', v_ord_id, 'delivery_issue', 'Duplicate active dispute should fail.');
  EXCEPTION WHEN unique_violation THEN
    v_rejected := TRUE;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'Expected duplicate open dispute to be rejected';
  END IF;

  -- Impersonate u2: coupon quota exhausted AND cannot review/dispute u1 order
  PERFORM set_config('request.jwt.claim.sub', v_u2::TEXT, TRUE);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u2::TEXT, 'role', 'authenticated')::TEXT, TRUE);

  v_rejected := FALSE;
  BEGIN
    PERFORM public.create_order_with_benefits_atomic(
      'RPO-STG14-04', 'User Two', '01722222222', 'u2@example.com',
      '{"district":"Dhaka","division":"Dhaka","area":"Banani","street_address":"House 2"}'::jsonb,
      'standard_courier', '', 'cash_on_delivery'::public.payment_method, '{}'::jsonb,
      json_build_array(json_build_object('product_id', v_prod, 'quantity', 1))::jsonb,
      NULL, 'idem-stg14-u2', 'STG14ONE', 0
    );
  EXCEPTION WHEN OTHERS THEN
    v_rejected := TRUE;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'Expected exhausted coupon STG14ONE to fail for u2';
  END IF;

  v_rejected := FALSE;
  BEGIN
    PERFORM public.submit_operational_dispute('order', v_ord_id, 'delivery_issue', 'Cross user attack attempt.');
  EXCEPTION WHEN OTHERS THEN
    v_rejected := TRUE;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'Expected cross-user dispute submission to fail';
  END IF;

  -- Verify RLS hides u1 loyalty account from u2
  SET LOCAL ROLE authenticated;
  SELECT COUNT(*) INTO v_cnt FROM public.loyalty_accounts WHERE user_id = v_u1;
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAIL: u2 read u1 loyalty_accounts row';
  END IF;
  SELECT COUNT(*) INTO v_cnt FROM public.operational_disputes WHERE id = v_dispute_id;
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAIL: u2 read u1 operational_disputes row';
  END IF;
  RESET ROLE;

  -- Switch to service_role context for earn + reverse idempotency
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'service_role')::TEXT, TRUE);
  UPDATE public.orders SET status = 'delivered' WHERE id = v_ord_id;
  UPDATE public.payments SET status = 'paid', paid_at = NOW() WHERE order_id = v_ord_id;

  -- Net merch = 1000 - 100 (coupon) - 100 (loyalty) = 800 -> earns 8 pts
  v_pts := public.earn_order_loyalty_points(v_ord_id);
  v_pts_replay := public.earn_order_loyalty_points(v_ord_id);
  IF v_pts <> 8 OR v_pts_replay <> 0 THEN
    RAISE EXCEPTION 'Expected earn=8 and replay=0, got % and %', v_pts, v_pts_replay;
  END IF;

  -- Reverse twice must be idempotent (coupon released once, 100 redeemed restored, 8 earned reversed)
  PERFORM public.reverse_order_benefits_atomic(v_ord_id, 'Staging reversal 1');
  PERFORM public.reverse_order_benefits_atomic(v_ord_id, 'Staging reversal 2');

  SELECT used_count INTO v_cnt FROM public.coupons WHERE id = v_coupon_id;
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'Expected coupon used_count=0 after reversal, got %', v_cnt;
  END IF;

  SELECT points_balance INTO v_cnt FROM public.loyalty_accounts WHERE user_id = v_u1;
  IF v_cnt <> 300 THEN
    RAISE EXCEPTION 'Expected loyalty balance restored to 300 after reversal, got %', v_cnt;
  END IF;

  -- Verify u1 can now submit a review on the delivered order
  PERFORM set_config('request.jwt.claim.sub', v_u1::TEXT, TRUE);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u1::TEXT, 'role', 'authenticated')::TEXT, TRUE);
  PERFORM public.submit_product_review(v_ord_id, v_prod, 5::SMALLINT, 'Great part', 'Works cleanly in Staging verification.');
END $$;

ROLLBACK;
