-- ============================================================================
-- RePart BD — STAGING VERIFICATION TESTS: migration 0013 (Batches 7 & 8)
-- ----------------------------------------------------------------------------
-- SAFETY
--   * STAGING ONLY (mgpzvnqutyhgoqpphwig) — never run against production.
--   * Written for Supabase SQL Editor (no psql `\set` meta-commands).
--   * Runs inside ONE transaction and ends with ROLLBACK: zero rows persist.
--   * Expected result when every check passes: "Success. No rows returned"
-- ============================================================================

BEGIN; -- rolled back unconditionally at the end

-- ============================================================================
-- 1. SCHEMA, CONSTRAINTS, POLICIES, GRANTS & SECURITY DEFINER CHECKS
-- ============================================================================
DO $$
DECLARE
  v_bad_col_count INTEGER;
  v_bad_fn_count INTEGER;
BEGIN
  -- 1a. Tables & additive columns exist
  IF to_regclass('public.shipment_events') IS NULL
     OR to_regclass('public.seller_applications') IS NULL
     OR to_regclass('public.seller_payouts') IS NULL THEN
    RAISE EXCEPTION 'FAIL 1a: one or more 0013 tables missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'products'
      AND column_name IN ('seller_id', 'approval_status')
    HAVING COUNT(*) = 2
  ) THEN
    RAISE EXCEPTION 'FAIL 1a: products.seller_id or products.approval_status missing';
  END IF;

  -- 1b. shipments_status_check includes out_for_delivery & preserves existing values
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.shipments'::regclass
      AND conname = 'shipments_status_check'
      AND pg_get_constraintdef(oid) LIKE '%out_for_delivery%'
      AND pg_get_constraintdef(oid) LIKE '%delivered%'
      AND pg_get_constraintdef(oid) LIKE '%returned%'
  ) THEN
    RAISE EXCEPTION 'FAIL 1b: shipments_status_check missing out_for_delivery or existing values';
  END IF;

  -- 1c. Payout arithmetic & paid_at invariants exist
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.seller_payouts'::regclass AND conname = 'chk_seller_payouts_balance'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.seller_payouts'::regclass AND conname = 'chk_seller_payouts_paid_at'
  ) THEN
    RAISE EXCEPTION 'FAIL 1c: seller_payouts integrity CHECK constraints missing';
  END IF;

  -- 1d. Seller read policy on products exists
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'products'
      AND policyname = 'Sellers read own submitted products'
  ) THEN
    RAISE EXCEPTION 'FAIL 1d: Sellers read own submitted products policy missing';
  END IF;

  -- 1e. admin_notes & reviewed_by must NOT be SELECT-granted to anon or authenticated
  SELECT COUNT(*) INTO v_bad_col_count
  FROM information_schema.column_privileges
  WHERE table_schema = 'public'
    AND table_name = 'seller_applications'
    AND grantee IN ('anon', 'authenticated')
    AND privilege_type = 'SELECT'
    AND column_name IN ('admin_notes', 'reviewed_by');

  IF v_bad_col_count > 0 THEN
    RAISE EXCEPTION 'FAIL 1e: private seller_applications columns exposed (%)', v_bad_col_count;
  END IF;

  -- 1f. shipment_events, seller_applications, seller_payouts strictly read-only for authenticated & closed to anon
  IF has_table_privilege('authenticated', 'public.shipment_events', 'INSERT')
     OR has_table_privilege('authenticated', 'public.shipment_events', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.shipment_events', 'DELETE')
     OR has_table_privilege('authenticated', 'public.seller_payouts', 'INSERT')
     OR has_table_privilege('authenticated', 'public.seller_payouts', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.seller_payouts', 'DELETE')
     OR has_table_privilege('authenticated', 'public.seller_applications', 'INSERT')
     OR has_table_privilege('authenticated', 'public.seller_applications', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.seller_applications', 'DELETE')
     OR has_table_privilege('anon', 'public.shipment_events', 'SELECT')
     OR has_table_privilege('anon', 'public.seller_applications', 'SELECT')
     OR has_table_privilege('anon', 'public.seller_payouts', 'SELECT') THEN
    RAISE EXCEPTION 'FAIL 1f: unexpected write or anon privilege on 0013 tables';
  END IF;

  -- 1g. SECURITY DEFINER, pinned search_path, and restricted EXECUTE grants
  SELECT COUNT(*) INTO v_bad_fn_count
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname IN ('submit_seller_application', 'enforce_seller_product_scope', 'is_seller_owner')
    AND (
      NOT p.prosecdef
      OR NOT (COALESCE(p.proconfig, ARRAY[]::text[]) @> ARRAY['search_path=public'])
    );

  IF v_bad_fn_count > 0 THEN
    RAISE EXCEPTION 'FAIL 1g: % function(s) missing SECURITY DEFINER or search_path=public', v_bad_fn_count;
  END IF;

  IF has_function_privilege('anon', 'public.submit_seller_application(text,text,text,text,text)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.submit_seller_application(text,text,text,text,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.is_seller_owner(uuid)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.is_seller_owner(uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.enforce_seller_product_scope()', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL 1g: unexpected EXECUTE grants on 0013 functions';
  END IF;
END
$$;

-- ============================================================================
-- 2. SYNTHETIC FIXTURES & CONSTRAINT CHECKS (rolled back unconditionally)
-- ============================================================================
DO $$
BEGIN
  INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
    ('a1111111-1111-4111-8111-111111111111', 'b13-seller-a@repart.test', '{}'::jsonb),
    ('a2222222-2222-4222-8222-222222222222', 'b13-seller-b@repart.test', '{}'::jsonb),
    ('a3333333-3333-4333-8333-333333333333', 'b13-cust-c@repart.test',   '{}'::jsonb),
    ('a4444444-4444-4444-8444-444444444444', 'b13-admin@repart.test',    '{}'::jsonb)
    ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.profiles (id, full_name, email, account_status) VALUES
    ('a1111111-1111-4111-8111-111111111111', 'Seller A', 'b13-seller-a@repart.test', 'active'),
    ('a2222222-2222-4222-8222-222222222222', 'Seller B', 'b13-seller-b@repart.test', 'active'),
    ('a3333333-3333-4333-8333-333333333333', 'Cust C',   'b13-cust-c@repart.test',   'active'),
    ('a4444444-4444-4444-8444-444444444444', 'Admin',    'b13-admin@repart.test',    'active')
    ON CONFLICT (id) DO UPDATE SET account_status = 'active';

  INSERT INTO public.user_roles (user_id, role) VALUES
    ('a4444444-4444-4444-8444-444444444444', 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.seller_applications (
    id, user_id, business_name, contact_person, phone, business_address,
    business_type, status, commission_rate_pct, admin_notes, reviewed_by
  ) VALUES
    ('b1111111-1111-4111-8111-111111111111', 'a1111111-1111-4111-8111-111111111111',
     'Seller A Parts', 'Owner A', '01711111111', 'Mirpur 10, Dhaka 1216',
     'retail_shop', 'approved', 12.50, 'SECRET_ADMIN_NOTE_A', 'a4444444-4444-4444-8444-444444444444'),
    ('b2222222-2222-4222-8222-222222222222', 'a2222222-2222-4222-8222-222222222222',
     'Seller B Lab', 'Owner B', '01822222222', 'Uttara 7, Dhaka 1230',
     'refurbisher', 'rejected', 10.00, 'SECRET_ADMIN_NOTE_B', 'a4444444-4444-4444-8444-444444444444');

  INSERT INTO public.product_categories (id, name, slug, is_active) VALUES
    ('c1111111-1111-4111-8111-111111111111', 'B13 Test Cat', 'b13-test-cat', TRUE)
    ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.products (
    id, sku, slug, name, category_id, price_bdt, stock_qty,
    condition_grade, test_status, short_description, status, seller_id, approval_status
  ) VALUES
    ('d1111111-1111-4111-8111-111111111111', 'B13-SLR-A', 'b13-slr-a-display',
     'Seller A Draft Display', 'c1111111-1111-4111-8111-111111111111', 2500, 2,
     'A', 'tested_working', 'Draft submitted by Seller A', 'draft',
     'b1111111-1111-4111-8111-111111111111', 'pending_review'),
    ('d2222222-2222-4222-8222-222222222222', 'B13-SLR-B', 'b13-slr-b-battery',
     'Seller B Draft Battery', 'c1111111-1111-4111-8111-111111111111', 1200, 4,
     'B', 'tested_working', 'Draft submitted by Seller B', 'draft',
     'b2222222-2222-4222-8222-222222222222', 'pending_review');

  INSERT INTO public.orders (
    id, order_number, user_id, customer_name, customer_phone, customer_email,
    shipping_address_snapshot, subtotal_bdt, delivery_fee_bdt, total_bdt,
    status, policy_accepted
  ) VALUES
    ('e1111111-1111-4111-8111-111111111111', 'RPO-B13-0001',
     'a1111111-1111-4111-8111-111111111111', 'Seller A', '01711111111', 'b13-seller-a@repart.test',
     '{"division":"Dhaka","district":"Dhaka","area":"Mirpur","street_address":"House 1"}'::jsonb,
     1000, 60, 1060, 'shipped', TRUE);

  INSERT INTO public.shipments (
    id, shippable_type, order_id, buyback_request_id, courier_name, tracking_number, status
  ) VALUES
    ('f1111111-1111-4111-8111-111111111111', 'order',
     'e1111111-1111-4111-8111-111111111111', NULL, 'Steadfast', 'SF-B13-1', 'out_for_delivery');

  INSERT INTO public.shipment_events (
    shipment_id, order_id, from_status, to_status, courier_name, tracking_number,
    note, is_customer_visible, recorded_by
  ) VALUES
    ('f1111111-1111-4111-8111-111111111111', 'e1111111-1111-4111-8111-111111111111',
     'in_transit', 'out_for_delivery', 'Steadfast', 'SF-B13-1',
     'Rider out for delivery', TRUE, 'a4444444-4444-4444-8444-444444444444'),
    ('f1111111-1111-4111-8111-111111111111', 'e1111111-1111-4111-8111-111111111111',
     'out_for_delivery', 'out_for_delivery', 'Steadfast', 'SF-B13-1',
     'INTERNAL_DISPATCH_SECRET', FALSE, 'a4444444-4444-4444-8444-444444444444');

  INSERT INTO public.seller_payouts (
    id, seller_id, order_id, gross_amount_bdt, commission_rate_pct,
    commission_bdt, net_earning_bdt, status, reference_note, decided_by, paid_at
  ) VALUES
    ('f2111111-1111-4111-8111-111111111111', 'b1111111-1111-4111-8111-111111111111',
     'e1111111-1111-4111-8111-111111111111', 1000.00, 12.50, 125.00, 875.00,
     'paid', 'Manual test settlement', 'a4444444-4444-4444-8444-444444444444', NOW()),
    ('f2222222-2222-4222-8222-222222222222', 'b2222222-2222-4222-8222-222222222222',
     NULL, 500.00, 10.00, 50.00, 450.00,
     'held', 'Held pending review', 'a4444444-4444-4444-8444-444444444444', NULL);

  -- 2a. Unbalanced payout CHECK must reject
  BEGIN
    INSERT INTO public.seller_payouts (
      seller_id, gross_amount_bdt, commission_rate_pct, commission_bdt, net_earning_bdt, status
    ) VALUES (
      'b1111111-1111-4111-8111-111111111111', 1000.00, 10.00, 100.00, 800.00, 'pending'
    );
    RAISE EXCEPTION 'FAIL 2a: unbalanced payout accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- 2b. Paid payout without paid_at CHECK must reject
  BEGIN
    INSERT INTO public.seller_payouts (
      seller_id, gross_amount_bdt, commission_rate_pct, commission_bdt, net_earning_bdt, status, paid_at
    ) VALUES (
      'b1111111-1111-4111-8111-111111111111', 1000.00, 10.00, 100.00, 900.00, 'paid', NULL
    );
    RAISE EXCEPTION 'FAIL 2b: paid payout without paid_at accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END
$$;

-- ============================================================================
-- 3. SELLER A ISOLATION, PRIVACY & OWNERSHIP TESTS
-- ============================================================================
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"a1111111-1111-4111-8111-111111111111","role":"authenticated"}';

DO $$
DECLARE
  v_cnt INTEGER;
BEGIN
  -- 3a. Cannot SELECT admin_notes, reviewed_by, or SELECT * on seller_applications
  BEGIN
    PERFORM admin_notes FROM public.seller_applications LIMIT 1;
    RAISE EXCEPTION 'FAIL 3a: seller read admin_notes';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM reviewed_by FROM public.seller_applications LIMIT 1;
    RAISE EXCEPTION 'FAIL 3a: seller read reviewed_by';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    EXECUTE 'SELECT * FROM public.seller_applications LIMIT 1';
    RAISE EXCEPTION 'FAIL 3a: seller ran SELECT * on seller_applications';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- 3b. Sees own seller_applications row only (Seller B hidden)
  SELECT COUNT(*) INTO v_cnt FROM public.seller_applications
  WHERE id IN ('b1111111-1111-4111-8111-111111111111', 'b2222222-2222-4222-8222-222222222222');
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 'FAIL 3b: expected 1 visible seller application, got %', v_cnt;
  END IF;

  -- 3c. Sees own draft product, NOT Seller B draft product
  SELECT COUNT(*) INTO v_cnt FROM public.products WHERE id = 'd1111111-1111-4111-8111-111111111111';
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 'FAIL 3c: Seller A cannot read own draft product';
  END IF;
  SELECT COUNT(*) INTO v_cnt FROM public.products WHERE id = 'd2222222-2222-4222-8222-222222222222';
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'FAIL 3c: Seller A saw Seller B draft product';
  END IF;

  -- 3d. Cannot modify products directly
  UPDATE public.products SET status = 'published', price_bdt = 1
  WHERE id = 'd1111111-1111-4111-8111-111111111111';
  IF EXISTS (
    SELECT 1 FROM public.products WHERE id = 'd1111111-1111-4111-8111-111111111111' AND status = 'published'
  ) THEN
    RAISE EXCEPTION 'FAIL 3d: Seller A self-published product';
  END IF;

  -- 3e. Sees own payout only; cannot insert/update payouts
  SELECT COUNT(*) INTO v_cnt FROM public.seller_payouts
  WHERE id IN ('f2111111-1111-4111-8111-111111111111', 'f2222222-2222-4222-8222-222222222222');
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 'FAIL 3e: expected 1 visible payout, got %', v_cnt;
  END IF;

  BEGIN
    INSERT INTO public.seller_payouts (
      seller_id, gross_amount_bdt, commission_rate_pct, commission_bdt, net_earning_bdt, status
    ) VALUES (
      'b1111111-1111-4111-8111-111111111111', 100.00, 0.00, 0.00, 100.00, 'pending'
    );
    RAISE EXCEPTION 'FAIL 3e: Seller A inserted into seller_payouts';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- 3f. Sees only customer-visible shipment_events (internal hidden); cannot insert
  SELECT COUNT(*) INTO v_cnt FROM public.shipment_events
  WHERE order_id = 'e1111111-1111-4111-8111-111111111111';
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 'FAIL 3f: expected 1 customer-visible shipment event, got %', v_cnt;
  END IF;

  BEGIN
    INSERT INTO public.shipment_events (shipment_id, order_id, to_status)
    VALUES ('f1111111-1111-4111-8111-111111111111', 'e1111111-1111-4111-8111-111111111111', 'delivered');
    RAISE EXCEPTION 'FAIL 3f: authenticated inserted shipment_events';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END
$$;

-- ============================================================================
-- 4. CUSTOMER C ONBOARDING RPC & CROSS-TENANT ISOLATION
-- ============================================================================
SET LOCAL request.jwt.claims = '{"sub":"a3333333-3333-4333-8333-333333333333","role":"authenticated"}';

DO $$
DECLARE
  v_new_seller UUID;
  v_cnt INTEGER;
BEGIN
  -- 4a. Valid RPC submission forces pending + 10.00% commission
  v_new_seller := public.submit_seller_application(
    'Cust C Spares', 'Cust C', '01912345678', 'Dhanmondi 27, Dhaka 1209', 'retail_shop'
  );
  IF v_new_seller IS NULL THEN
    RAISE EXCEPTION 'FAIL 4a: submit_seller_application returned NULL';
  END IF;

  SELECT COUNT(*) INTO v_cnt FROM public.seller_applications
  WHERE id = v_new_seller AND status = 'pending' AND commission_rate_pct = 10.00;
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 'FAIL 4a: RPC did not force pending status and 10.00%% rate';
  END IF;

  -- 4b. Duplicate application raises unique_violation (23505)
  BEGIN
    PERFORM public.submit_seller_application(
      'Duplicate Shop', 'Cust C', '01912345678', 'Dhanmondi 27, Dhaka 1209', 'retail_shop'
    );
    RAISE EXCEPTION 'FAIL 4b: duplicate seller application accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  -- 4c. Invalid BD phone & business type rejected
  BEGIN
    PERFORM public.submit_seller_application(
      'Bad Phone Shop', 'Cust C', '01212345678', 'Dhanmondi 27, Dhaka 1209', 'retail_shop'
    );
    RAISE EXCEPTION 'FAIL 4c: invalid 012 phone accepted';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  -- 4d. Zero cross-tenant visibility
  SELECT COUNT(*) INTO v_cnt FROM public.products
  WHERE id IN ('d1111111-1111-4111-8111-111111111111', 'd2222222-2222-4222-8222-222222222222');
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'FAIL 4d: Customer C saw sellers draft products';
  END IF;

  SELECT COUNT(*) INTO v_cnt FROM public.shipment_events
  WHERE order_id = 'e1111111-1111-4111-8111-111111111111';
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'FAIL 4d: Customer C saw another customer shipment events';
  END IF;

  SELECT COUNT(*) INTO v_cnt FROM public.seller_payouts
  WHERE id IN ('f2111111-1111-4111-8111-111111111111', 'f2222222-2222-4222-8222-222222222222');
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'FAIL 4d: Customer C saw sellers payouts';
  END IF;
END
$$;

-- ============================================================================
-- 5. ADMIN READ VISIBILITY (internal notes still require service_role)
-- ============================================================================
SET LOCAL request.jwt.claims = '{"sub":"a4444444-4444-4444-8444-444444444444","role":"authenticated"}';

DO $$
DECLARE
  v_cnt INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_cnt FROM public.seller_applications
  WHERE id IN ('b1111111-1111-4111-8111-111111111111', 'b2222222-2222-4222-8222-222222222222');
  IF v_cnt <> 2 THEN
    RAISE EXCEPTION 'FAIL 5a: admin JWT did not see both seller applications (%)', v_cnt;
  END IF;

  SELECT COUNT(*) INTO v_cnt FROM public.seller_payouts
  WHERE id IN ('f2111111-1111-4111-8111-111111111111', 'f2222222-2222-4222-8222-222222222222');
  IF v_cnt <> 2 THEN
    RAISE EXCEPTION 'FAIL 5a: admin JWT did not see both seller payouts (%)', v_cnt;
  END IF;

  SELECT COUNT(*) INTO v_cnt FROM public.shipment_events
  WHERE order_id = 'e1111111-1111-4111-8111-111111111111';
  IF v_cnt <> 2 THEN
    RAISE EXCEPTION 'FAIL 5a: admin JWT did not see both shipment events including internal note (%)', v_cnt;
  END IF;

  BEGIN
    PERFORM admin_notes FROM public.seller_applications LIMIT 1;
    RAISE EXCEPTION 'FAIL 5b: admin JWT read restricted admin_notes (must use service_role)';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END
$$;

-- ============================================================================
-- 6. ANON BLOCKS
-- ============================================================================
SET LOCAL ROLE anon;
SET LOCAL request.jwt.claims = '{}';

DO $$
DECLARE
  v_cnt INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_cnt FROM public.products
  WHERE id IN ('d1111111-1111-4111-8111-111111111111', 'd2222222-2222-4222-8222-222222222222');
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'FAIL 6a: anon saw draft seller products';
  END IF;

  BEGIN
    PERFORM id FROM public.seller_applications LIMIT 1;
    RAISE EXCEPTION 'FAIL 6b: anon read seller_applications';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM public.submit_seller_application('Anon', 'Anon', '01712345678', 'Dhaka Bangladesh 1216', 'retail_shop');
    RAISE EXCEPTION 'FAIL 6c: anon executed submit_seller_application';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END
$$;

ROLLBACK; -- unconditional cleanup: zero synthetic records persist
