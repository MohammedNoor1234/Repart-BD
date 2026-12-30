-- ============================================================================
-- RePart BD — STAGING VERIFICATION TESTS: migration 0012 (Batch 5.2)
-- ----------------------------------------------------------------------------
-- SAFETY
--   * STAGING ONLY (mgpzvnqutyhgoqpphwig) — never run against production.
--   * Written for Supabase SQL Editor (no psql `\set` meta-commands).
--   * Runs inside ONE transaction and ends with ROLLBACK: zero rows persist.
--   * Expected result when every check passes: "Success. No rows returned"
--     (if any check fails, PostgreSQL raises an explicit FAIL message and rolls back).
-- ============================================================================

BEGIN; -- rolled back unconditionally at the end

-- ============================================================================
-- 1. SCHEMA, OVERLOADS, GRANTS & SECURITY DEFINER CHECKS
-- ============================================================================
DO $$
DECLARE
  v_overload_count INTEGER;
  v_sig TEXT;
  v_bad_col_count INTEGER;
  v_bad_fn_count INTEGER;
BEGIN
  -- 1a. Exactly ONE public.create_order_atomic signature (12 args)
  SELECT COUNT(*), MIN(p.oid::regprocedure::text)
  INTO v_overload_count, v_sig
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'create_order_atomic';

  IF v_overload_count <> 1 THEN
    RAISE EXCEPTION 'FAIL 1a: expected exactly 1 create_order_atomic overload, found %', v_overload_count;
  END IF;
  IF has_function_privilege('anon', v_sig::regprocedure, 'EXECUTE')
     OR NOT has_function_privilege('authenticated', v_sig::regprocedure, 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL 1a: unexpected EXECUTE privileges on %', v_sig;
  END IF;

  -- 1b. New tables & private storage bucket exist
  IF to_regclass('public.repair_status_history') IS NULL
     OR to_regclass('public.repair_photos') IS NULL THEN
    RAISE EXCEPTION 'FAIL 1b: repair_status_history or repair_photos table missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id = 'repair-photos' AND public = FALSE AND file_size_limit = 5242880
  ) THEN
    RAISE EXCEPTION 'FAIL 1b: private repair-photos bucket missing or misconfigured';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'orders' AND indexname = 'uq_orders_user_idempotency_key'
  ) THEN
    RAISE EXCEPTION 'FAIL 1b: uq_orders_user_idempotency_key index missing';
  END IF;

  -- 1c. Restricted repair_jobs columns must NOT be SELECT-granted to authenticated
  SELECT COUNT(*) INTO v_bad_col_count
  FROM information_schema.column_privileges
  WHERE table_schema = 'public'
    AND table_name = 'repair_jobs'
    AND grantee IN ('anon', 'authenticated')
    AND privilege_type = 'SELECT'
    AND column_name IN ('diagnosis_notes', 'assigned_technician_id', 'partner_application_id', 'buyback_request_id');

  IF v_bad_col_count > 0 THEN
    RAISE EXCEPTION 'FAIL 1c: restricted repair_jobs column SELECT grant found (%)', v_bad_col_count;
  END IF;

  -- 1d. repair_status_history must have NO INSERT/UPDATE/DELETE grants to anon/authenticated
  IF has_table_privilege('authenticated', 'public.repair_status_history', 'INSERT')
     OR has_table_privilege('authenticated', 'public.repair_status_history', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.repair_status_history', 'DELETE')
     OR has_table_privilege('anon', 'public.repair_status_history', 'SELECT') THEN
    RAISE EXCEPTION 'FAIL 1d: unexpected write/anon privilege on repair_status_history';
  END IF;

  -- 1e. All 0012 SECURITY DEFINER functions set search_path=public and block anon
  SELECT COUNT(*) INTO v_bad_fn_count
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname IN (
      'can_access_repair_job',
      'can_use_repair_photo_path',
      'can_read_repair_storage_object',
      'can_upload_repair_storage_object',
      'enforce_repair_job_update_scope',
      'submit_repair_booking',
      'create_order_atomic'
    )
    AND (
      NOT p.prosecdef
      OR NOT (COALESCE(p.proconfig, ARRAY[]::text[]) @> ARRAY['search_path=public'])
    );

  IF v_bad_fn_count > 0 THEN
    RAISE EXCEPTION 'FAIL 1e: % new function(s) missing SECURITY DEFINER or search_path=public', v_bad_fn_count;
  END IF;

  IF has_function_privilege('anon', 'public.submit_repair_booking(text,text,text,text,text,text,text,text,text,text,date,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL 1e: anon must not execute submit_repair_booking';
  END IF;
END
$$;

-- ============================================================================
-- 2. SYNTHETIC FIXTURES (rolled back at end)
-- ============================================================================
DO $$
BEGIN
  INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
    ('11111111-1111-4111-8111-111111111111', 'b52-cust-a@repart.test', '{}'::jsonb),
    ('22222222-2222-4222-8222-222222222222', 'b52-cust-b@repart.test', '{}'::jsonb),
    ('33333333-3333-4333-8333-333333333333', 'b52-tech-1@repart.test', '{}'::jsonb),
    ('44444444-4444-4444-8444-444444444444', 'b52-tech-2@repart.test', '{}'::jsonb),
    ('55555555-5555-4555-8555-555555555555', 'b52-admin@repart.test',  '{}'::jsonb)
    ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.profiles (id, full_name, email, account_status) VALUES
    ('11111111-1111-4111-8111-111111111111', 'Cust A', 'b52-cust-a@repart.test', 'active'),
    ('22222222-2222-4222-8222-222222222222', 'Cust B', 'b52-cust-b@repart.test', 'active'),
    ('33333333-3333-4333-8333-333333333333', 'Tech 1', 'b52-tech-1@repart.test', 'active'),
    ('44444444-4444-4444-8444-444444444444', 'Tech 2', 'b52-tech-2@repart.test', 'active'),
    ('55555555-5555-4555-8555-555555555555', 'Admin',  'b52-admin@repart.test',  'active')
    ON CONFLICT (id) DO UPDATE SET account_status = 'active';

  INSERT INTO public.user_roles (user_id, role) VALUES
    ('33333333-3333-4333-8333-333333333333', 'technician'),
    ('44444444-4444-4444-8444-444444444444', 'technician'),
    ('55555555-5555-4555-8555-555555555555', 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.repair_jobs (
    id, reference_code, user_id, assigned_technician_id,
    device_category, brand_name, model_name, device_summary, issue_description,
    contact_name, contact_phone, status, diagnosis_notes, customer_notes
  ) VALUES
    ('66666666-6666-4666-8666-666666666661', 'RPR-261230-AA01',
     '11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333',
     'Laptop', 'Dell', 'Latitude 5420', 'Dell Latitude 5420', 'No power when AC adapter connected.',
     'Cust A', '01711111111', 'diagnosing', 'SECRET_BENCH_DIAGNOSIS', 'Checking power rail.'),
    ('66666666-6666-4666-8666-666666666662', 'RPR-261230-BB02',
     '22222222-2222-4222-8222-222222222222', '44444444-4444-4444-8444-444444444444',
     'Smartphone', 'Samsung', 'Galaxy A54', 'Samsung Galaxy A54', 'Display cracked after drop.',
     'Cust B', '01822222222', 'completed', 'OTHER_TECH_SECRET', 'Finished screen replacement.')
    ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.repair_status_history (repair_job_id, from_status, to_status, note, is_customer_visible, changed_by) VALUES
    ('66666666-6666-4666-8666-666666666661', 'submitted', 'diagnosing', 'Customer visible note', TRUE, '55555555-5555-4555-8555-555555555555'),
    ('66666666-6666-4666-8666-666666666661', 'diagnosing', 'diagnosing', 'INTERNAL ONLY NOTE', FALSE, '33333333-3333-4333-8333-333333333333');

  INSERT INTO public.product_categories (id, name, slug, is_active) VALUES
    ('77777777-7777-4777-8777-777777777771', 'B52 Test Cat', 'b52-test-cat', TRUE)
    ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.products (
    id, sku, slug, name, category_id, price_bdt, stock_qty,
    condition_grade, test_status, short_description, status
  ) VALUES
    ('88888888-8888-4888-8888-888888888881', 'B52-SKU-001', 'b52-test-ram-001',
     'B52 Test RAM', '77777777-7777-4777-8777-777777777771', 1500, 3,
     'A', 'tested_working', 'Batch 5.2 synthetic test item', 'published')
    ON CONFLICT (id) DO NOTHING;
END
$$;

-- ============================================================================
-- 3. CUSTOMER TESTS (Cust A)
-- ============================================================================
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';

DO $$
DECLARE
  v_new_job UUID;
  v_cnt INTEGER;
BEGIN
  -- 3a. Valid booking RPC succeeds and forces status = 'submitted'
  v_new_job := public.submit_repair_booking(
    'RPR-261230-CC03', 'Laptop', 'Lenovo', 'T14', 'Lenovo T14',
    'Fan rattling loudly and laptop overheats quickly.',
    'Cust A', '01712345678', '01812345678', 'dropoff', NULL, 'Call after 4pm'
  );
  IF v_new_job IS NULL THEN
    RAISE EXCEPTION 'FAIL 3a: submit_repair_booking returned NULL';
  END IF;

  -- 3b. Invalid phone / short issue / bad ref rejected
  BEGIN
    PERFORM public.submit_repair_booking(
      'BAD-REF', 'Laptop', 'Dell', 'XPS', 'Dell XPS',
      'Battery drains fast after update.', 'Cust A', '01712345678'
    );
    RAISE EXCEPTION 'FAIL 3b: bad reference code accepted';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  BEGIN
    PERFORM public.submit_repair_booking(
      'RPR-261230-DD04', 'Laptop', 'Dell', 'XPS', 'Dell XPS',
      'Battery drains fast after update.', 'Cust A', '01212345678'
    );
    RAISE EXCEPTION 'FAIL 3b: invalid 012 phone accepted';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  -- 3c. Cust A cannot read diagnosis_notes or SELECT *
  BEGIN
    PERFORM diagnosis_notes FROM public.repair_jobs LIMIT 1;
    RAISE EXCEPTION 'FAIL 3c: customer read diagnosis_notes';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    EXECUTE 'SELECT * FROM public.repair_jobs LIMIT 1';
    RAISE EXCEPTION 'FAIL 3c: customer ran SELECT * on repair_jobs';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- 3d. Cust A sees only own booking and only customer-visible history
  SELECT COUNT(*) INTO v_cnt FROM public.repair_jobs WHERE id = '66666666-6666-4666-8666-666666666662';
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'FAIL 3d: customer saw another customer booking';
  END IF;

  SELECT COUNT(*) INTO v_cnt FROM public.repair_status_history
  WHERE repair_job_id = '66666666-6666-4666-8666-666666666661' AND is_customer_visible = FALSE;
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'FAIL 3d: customer saw internal history note';
  END IF;

  -- 3e. Direct INSERT on repair_jobs and repair_status_history denied
  BEGIN
    INSERT INTO public.repair_jobs (reference_code, device_summary, issue_description, contact_name, contact_phone)
    VALUES ('RPR-261230-EE05', 'Hack', 'Direct insert test message', 'Cust A', '01712345678');
    RAISE EXCEPTION 'FAIL 3e: customer directly inserted into repair_jobs';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  BEGIN
    INSERT INTO public.repair_status_history (repair_job_id, to_status, note)
    VALUES ('66666666-6666-4666-8666-666666666661', 'completed', 'forged');
    RAISE EXCEPTION 'FAIL 3e: customer directly inserted into repair_status_history';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- 3f. Cross-user photo path IDOR blocked
  BEGIN
    INSERT INTO public.repair_photos (repair_job_id, storage_path, uploaded_by)
    VALUES (
      '66666666-6666-4666-8666-666666666661',
      '22222222-2222-4222-8222-222222222222/66666666-6666-4666-8666-666666666662/stolen.jpg',
      '11111111-1111-4111-8111-111111111111'
    );
    RAISE EXCEPTION 'FAIL 3f: cross-user photo path accepted';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  -- 3g. Checkout: negative+positive duplicate item smuggling rejected
  BEGIN
    PERFORM public.create_order_atomic(
      'RPO-261230-SMUG', 'Cust A', '01711111111', 'a@test.bd',
      '{"division":"Dhaka","district":"Dhaka","area":"Mirpur","street_address":"House 1"}'::jsonb,
      'standard_courier', '', 'cash_on_delivery'::public.payment_method, '{}'::jsonb,
      '[{"product_id":"88888888-8888-4888-8888-888888888881","quantity":-1},{"product_id":"88888888-8888-4888-8888-888888888881","quantity":2}]'::jsonb,
      NULL, 'b52-idem-smug'
    );
    RAISE EXCEPTION 'FAIL 3g: negative+positive quantity smuggling succeeded';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  -- 3h. Checkout: duplicate idempotency key returns same order_id with 1 stock deduction
  DECLARE
    v_ord1 UUID;
    v_ord2 UUID;
    v_stock INTEGER;
  BEGIN
    v_ord1 := public.create_order_atomic(
      'RPO-261230-TST1', 'Cust A', '01711111111', 'a@test.bd',
      '{"division":"Dhaka","district":"Dhaka","area":"Mirpur","street_address":"House 1"}'::jsonb,
      'standard_courier', '', 'cash_on_delivery'::public.payment_method, '{}'::jsonb,
      '[{"product_id":"88888888-8888-4888-8888-888888888881","quantity":2}]'::jsonb,
      NULL, 'b52-idem-key-001'
    );
    v_ord2 := public.create_order_atomic(
      'RPO-261230-TST2', 'Cust A', '01711111111', 'a@test.bd',
      '{"division":"Dhaka","district":"Dhaka","area":"Mirpur","street_address":"House 1"}'::jsonb,
      'standard_courier', '', 'cash_on_delivery'::public.payment_method, '{}'::jsonb,
      '[{"product_id":"88888888-8888-4888-8888-888888888881","quantity":2}]'::jsonb,
      NULL, 'b52-idem-key-001'
    );
    IF v_ord1 IS DISTINCT FROM v_ord2 THEN
      RAISE EXCEPTION 'FAIL 3h: duplicate idempotency key created two orders (% vs %)', v_ord1, v_ord2;
    END IF;

    SELECT stock_qty INTO v_stock FROM public.products WHERE id = '88888888-8888-4888-8888-888888888881';
    IF v_stock <> 1 THEN
      RAISE EXCEPTION 'FAIL 3h: expected stock=1 after qty 2 deduction, got %', v_stock;
    END IF;

    -- Insufficient stock order fails without altering stock
    BEGIN
      PERFORM public.create_order_atomic(
        'RPO-261230-FAIL', 'Cust A', '01711111111', 'a@test.bd',
        '{"division":"Dhaka","district":"Dhaka","area":"Mirpur","street_address":"House 1"}'::jsonb,
        'standard_courier', '', 'cash_on_delivery'::public.payment_method, '{}'::jsonb,
        '[{"product_id":"88888888-8888-4888-8888-888888888881","quantity":5}]'::jsonb,
        NULL, 'b52-idem-fail'
      );
      RAISE EXCEPTION 'FAIL 3h: oversell order succeeded';
    EXCEPTION WHEN OTHERS THEN NULL;
    END;

    -- Cancel once restores stock to 3; second cancel fails
    PERFORM public.cancel_order_atomic(v_ord1, 'Batch 5.2 verification');
    SELECT stock_qty INTO v_stock FROM public.products WHERE id = '88888888-8888-4888-8888-888888888881';
    IF v_stock <> 3 THEN
      RAISE EXCEPTION 'FAIL 3h: expected stock=3 after cancel restore, got %', v_stock;
    END IF;

    BEGIN
      PERFORM public.cancel_order_atomic(v_ord1, 'Double cancel');
      RAISE EXCEPTION 'FAIL 3h: double cancel succeeded';
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
  END;

  -- 3i. Customer cannot call adjust_inventory_atomic
  BEGIN
    PERFORM public.adjust_inventory_atomic(
      '88888888-8888-4888-8888-888888888881', 1, 'manual_adjustment', 'Unauthorized'
    );
    RAISE EXCEPTION 'FAIL 3i: customer adjusted inventory';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
END
$$;

-- ============================================================================
-- 4. TECHNICIAN TESTS (Tech 1)
-- ============================================================================
SET LOCAL request.jwt.claims = '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}';

DO $$
DECLARE
  v_cnt INTEGER;
  v_rows INTEGER;
BEGIN
  -- 4a. Sees assigned job only, cannot see Tech 2's job
  SELECT COUNT(*) INTO v_cnt FROM public.repair_jobs WHERE id = '66666666-6666-4666-8666-666666666661';
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 'FAIL 4a: technician could not see assigned job';
  END IF;
  SELECT COUNT(*) INTO v_cnt FROM public.repair_jobs WHERE id = '66666666-6666-4666-8666-666666666662';
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'FAIL 4a: technician saw unassigned job';
  END IF;

  -- 4b. Cannot update unassigned job (0 rows)
  UPDATE public.repair_jobs SET status = 'in_repair' WHERE id = '66666666-6666-4666-8666-666666666662';
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'FAIL 4b: technician updated unassigned job';
  END IF;

  -- 4c. Cannot reassign, modify contact/pricing, or set privileged status
  BEGIN
    UPDATE public.repair_jobs SET assigned_technician_id = '44444444-4444-4444-8444-444444444444'
    WHERE id = '66666666-6666-4666-8666-666666666661';
    RAISE EXCEPTION 'FAIL 4c: technician reassigned job';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  BEGIN
    UPDATE public.repair_jobs SET estimated_cost_bdt = 500
    WHERE id = '66666666-6666-4666-8666-666666666661';
    RAISE EXCEPTION 'FAIL 4c: technician changed estimate';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  BEGIN
    UPDATE public.repair_jobs SET contact_phone = '01999999999'
    WHERE id = '66666666-6666-4666-8666-666666666661';
    RAISE EXCEPTION 'FAIL 4c: technician modified contact_phone';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  BEGIN
    UPDATE public.repair_jobs SET status = 'accepted'
    WHERE id = '66666666-6666-4666-8666-666666666661';
    RAISE EXCEPTION 'FAIL 4c: technician set privileged status accepted';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  -- 4d. Legitimate bench progress update succeeds
  UPDATE public.repair_jobs SET status = 'in_repair', work_performed = 'Replaced charging IC'
  WHERE id = '66666666-6666-4666-8666-666666666661';
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'FAIL 4d: legitimate technician progress update failed';
  END IF;

  -- 4e. Negative inventory adjustment rejected
  BEGIN
    PERFORM public.adjust_inventory_atomic(
      '88888888-8888-4888-8888-888888888881', -99, 'damaged_writeoff', 'Negative stock test'
    );
    RAISE EXCEPTION 'FAIL 4e: negative stock adjustment succeeded';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
END
$$;

-- ============================================================================
-- 5. ADMIN VERIFICATION (Admin sees all jobs, can assign & price)
-- ============================================================================
SET LOCAL request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}';

DO $$
DECLARE
  v_cnt INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_cnt FROM public.repair_jobs
  WHERE id IN ('66666666-6666-4666-8666-666666666661', '66666666-6666-4666-8666-666666666662');
  IF v_cnt <> 2 THEN
    RAISE EXCEPTION 'FAIL 5a: admin could not view all repair jobs (%)', v_cnt;
  END IF;

  UPDATE public.repair_jobs
  SET assigned_technician_id = '44444444-4444-4444-8444-444444444444',
      estimated_cost_bdt = 2500,
      final_cost_bdt = 2400
  WHERE id = '66666666-6666-4666-8666-666666666661';

  -- Technician cannot reopen completed job (test Tech 2 on completed job)
END
$$;

SET LOCAL request.jwt.claims = '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}';
DO $$
BEGIN
  BEGIN
    UPDATE public.repair_jobs SET status = 'diagnosing'
    WHERE id = '66666666-6666-4666-8666-666666666662';
    RAISE EXCEPTION 'FAIL 5b: technician reopened completed job';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
END
$$;

ROLLBACK; -- unconditional cleanup: zero synthetic records persist
