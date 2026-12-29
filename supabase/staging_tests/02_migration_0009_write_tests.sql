-- ============================================================================
-- RePart BD — STAGING WRITE TESTS: migration 0009 (Phase 12/13 extensions)
-- ----------------------------------------------------------------------------
-- SAFETY
--   * STAGING / BRANCH / LOCAL POSTGRES ONLY — never run against production.
--   * Runs inside ONE transaction and ends with ROLLBACK: zero fixture rows
--     persist (even if a test fails).
--   * Creates NO temporary roles (compatible with Supabase staging branches).
--   * Uses `SET LOCAL ROLE` so role switches revert automatically on abort.
--
-- PREREQUISITE
--   Database has migrations 0001..0009 applied (Supabase staging branch, or
--   plain Postgres after `00_supabase_stubs_for_local_postgres.sql` + 0001..0009).
--
-- HOW TO RUN
--   psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 \
--     -f supabase/staging_tests/02_migration_0009_write_tests.sql
-- ============================================================================

\set ON_ERROR_STOP on

BEGIN; -- rolled back unconditionally at the end

-- ============================================================================
-- FIXTURES (connecting privileged role context)
-- ============================================================================
DO $$
BEGIN
  INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
    ('11111111-1111-1111-1111-111111111111', 'cust@repart.test',  '{}'::jsonb),
    ('22222222-2222-2222-2222-222222222222', 'admin@repart.test', '{}'::jsonb)
    ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role) VALUES
    ('22222222-2222-2222-2222-222222222222', 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.orders
    (id, order_number, user_id, customer_name, customer_phone,
     shipping_address_snapshot, subtotal_bdt, delivery_fee_bdt, total_bdt,
     status, policy_accepted)
  VALUES
    ('a0000000-0000-4000-9000-000000000001', 'ORD-0009-A',
     '11111111-1111-1111-1111-111111111111', 'Cust', '01700000001', '{}'::jsonb,
     1000, 0, 1000, 'pending_confirmation', TRUE)
    ON CONFLICT (id) DO NOTHING;
END
$$;

-- ============================================================================
-- A. payments / shipments additive columns & partial unique index
-- ============================================================================
DO $$
BEGIN
  -- Multiple NULL idempotency_key values must remain allowed
  INSERT INTO public.payments
    (id, payable_type, order_id, payment_method, amount_bdt, status, provider, idempotency_key)
  VALUES
    ('d0000000-0000-4000-9000-000000000001', 'order', 'a0000000-0000-4000-9000-000000000001', 'manual_bkash', 1000, 'pending', 'bkash', NULL),
    ('d0000000-0000-4000-9000-000000000002', 'order', 'a0000000-0000-4000-9000-000000000001', 'manual_nagad', 1000, 'pending', 'nagad', NULL);
  RAISE NOTICE 'PASS 0009-A1 multiple NULL idempotency_key rows allowed';

  -- Duplicate non-null idempotency_key must fail with unique_violation
  INSERT INTO public.payments
    (id, payable_type, order_id, payment_method, amount_bdt, status, provider, idempotency_key)
  VALUES
    ('d0000000-0000-4000-9000-000000000003', 'order', 'a0000000-0000-4000-9000-000000000001', 'manual_bkash', 1000, 'pending', 'bkash', 'idem-unique-0009');

  BEGIN
    INSERT INTO public.payments
      (id, payable_type, order_id, payment_method, amount_bdt, status, provider, idempotency_key)
    VALUES
      ('d0000000-0000-4000-9000-000000000004', 'order', 'a0000000-0000-4000-9000-000000000001', 'manual_bkash', 1000, 'pending', 'bkash', 'idem-unique-0009');
    RAISE EXCEPTION 'FAIL 0009-A2: duplicate idempotency_key SUCCEEDED';
  EXCEPTION
    WHEN unique_violation THEN
      RAISE NOTICE 'PASS 0009-A2 duplicate non-null idempotency_key blocked';
  END;

  -- Shipments new courier columns accept valid provider & consignment_id
  INSERT INTO public.shipments
    (id, shippable_type, order_id, courier_name, tracking_number, courier_provider, consignment_id)
  VALUES
    ('e0000000-0000-4000-9000-000000000001', 'order', 'a0000000-0000-4000-9000-000000000001', 'Steadfast', 'SF-001', 'steadfast', 'CID-001');
  RAISE NOTICE 'PASS 0009-A3 shipments courier_provider/consignment_id accepted';
END
$$;

-- ============================================================================
-- B. payment_webhook_events — strictly service_role only
-- ============================================================================
SET LOCAL ROLE anon;
DO $$
BEGIN
  BEGIN
    PERFORM id FROM public.payment_webhook_events LIMIT 1;
    RAISE EXCEPTION 'FAIL 0009-B1a: anon read payment_webhook_events';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS 0009-B1a anon blocked from SELECT payment_webhook_events';
  END;

  BEGIN
    INSERT INTO public.payment_webhook_events (provider, event_id, payload_hash)
    VALUES ('bkash', 'evt-anon', 'hash');
    RAISE EXCEPTION 'FAIL 0009-B1b: anon inserted payment_webhook_events';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS 0009-B1b anon blocked from INSERT payment_webhook_events';
  END;
END
$$;
RESET ROLE;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
DO $$
BEGIN
  BEGIN
    PERFORM id FROM public.payment_webhook_events LIMIT 1;
    RAISE EXCEPTION 'FAIL 0009-B2a: authenticated read payment_webhook_events';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS 0009-B2a authenticated blocked from SELECT payment_webhook_events';
  END;

  BEGIN
    INSERT INTO public.payment_webhook_events (provider, event_id, payload_hash)
    VALUES ('bkash', 'evt-auth', 'hash');
    RAISE EXCEPTION 'FAIL 0009-B2b: authenticated inserted payment_webhook_events';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS 0009-B2b authenticated blocked from INSERT payment_webhook_events';
  END;
END
$$;
RESET ROLE;

SET LOCAL ROLE service_role;
DO $$
BEGIN
  INSERT INTO public.payment_webhook_events (provider, event_id, order_id, payload_hash)
  VALUES ('bkash', 'evt-0009-1', 'a0000000-0000-4000-9000-000000000001', 'abc123');

  BEGIN
    INSERT INTO public.payment_webhook_events (provider, event_id, order_id, payload_hash)
    VALUES ('bkash', 'evt-0009-1', 'a0000000-0000-4000-9000-000000000001', 'abc123');
    RAISE EXCEPTION 'FAIL 0009-B3: duplicate webhook (provider, event_id) SUCCEEDED';
  EXCEPTION
    WHEN unique_violation THEN
      RAISE NOTICE 'PASS 0009-B3 service_role write OK & duplicate replay blocked';
  END;
END
$$;
RESET ROLE;

-- ============================================================================
-- C. repair_jobs — RLS + column-level privilege enforcement
-- ============================================================================
-- Seed one job for customer and one job for admin via service_role
SET LOCAL ROLE service_role;
DO $$
BEGIN
  INSERT INTO public.repair_jobs
    (id, reference_code, user_id, device_summary, issue_description,
     contact_name, contact_phone, estimated_cost_bdt, status, diagnosis_notes)
  VALUES
    ('f0000000-0000-4000-9000-000000000001', 'RPR-0009-C',
     '11111111-1111-1111-1111-111111111111', 'Dell Latitude 5400', 'No power',
     'Cust', '01700000001', 2500, 'diagnosing', 'INTERNAL: shorted capacitor'),
    ('f0000000-0000-4000-9000-000000000002', 'RPR-0009-A',
     '22222222-2222-2222-2222-222222222222', 'ThinkPad T480', 'Screen flicker',
     'Admin', '01700000002', 3500, 'intake', 'INTERNAL: cable check');
END
$$;
RESET ROLE;

-- C1: anon blocked from all access
SET LOCAL ROLE anon;
DO $$
BEGIN
  BEGIN
    PERFORM id FROM public.repair_jobs LIMIT 1;
    RAISE EXCEPTION 'FAIL 0009-C1a: anon read repair_jobs';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS 0009-C1a anon blocked from SELECT repair_jobs';
  END;

  BEGIN
    INSERT INTO public.repair_jobs
      (reference_code, device_summary, issue_description, contact_name, contact_phone)
    VALUES ('RPR-ANON', 'X', 'Issue', 'Anon', '01700000000');
    RAISE EXCEPTION 'FAIL 0009-C1b: anon inserted repair_jobs';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS 0009-C1b anon blocked from INSERT repair_jobs';
  END;
END
$$;
RESET ROLE;

-- C2: customer sees ONLY own job on safe columns, never internal notes or admin job
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
DO $$
DECLARE
  cnt INT;
  rec RECORD;
BEGIN
  SELECT count(*) INTO cnt FROM (
    SELECT id, reference_code, device_summary, status FROM public.repair_jobs
  ) q;
  IF cnt <> 1 THEN
    RAISE EXCEPTION 'FAIL 0009-C2a: customer expected 1 own repair job, got %', cnt;
  END IF;
  RAISE NOTICE 'PASS 0009-C2a customer sees strictly own repair job (safe columns)';

  BEGIN
    PERFORM diagnosis_notes FROM public.repair_jobs LIMIT 1;
    RAISE EXCEPTION 'FAIL 0009-C2b: customer read diagnosis_notes';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS 0009-C2b customer blocked from SELECT diagnosis_notes';
  END;

  BEGIN
    SELECT * INTO rec FROM public.repair_jobs LIMIT 1;
    RAISE EXCEPTION 'FAIL 0009-C2c: customer SELECT * exposed internal columns';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS 0009-C2c customer SELECT * blocked by column grant revocation';
  END;

  BEGIN
    INSERT INTO public.repair_jobs
      (reference_code, device_summary, issue_description, contact_name, contact_phone)
    VALUES ('RPR-CUST', 'X', 'Issue', 'Cust', '01700000001');
    RAISE EXCEPTION 'FAIL 0009-C2d: customer inserted repair_jobs';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS 0009-C2d customer blocked from INSERT repair_jobs';
  END;
END
$$;

-- C3: customer status UPDATE affects 0 rows
DO $$
DECLARE
  n INT;
BEGIN
  UPDATE public.repair_jobs SET status = 'completed'
   WHERE id = 'f0000000-0000-4000-9000-000000000001';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN
    RAISE EXCEPTION 'FAIL 0009-C3: customer updated repair job (% rows)', n;
  END IF;
  RAISE NOTICE 'PASS 0009-C3 customer UPDATE affects 0 rows (staff-only)';
END
$$;
RESET ROLE;

-- C4: staff (authenticated admin JWT) can INSERT + UPDATE repair_jobs
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
DO $$
DECLARE
  new_id UUID;
  n INT;
BEGIN
  INSERT INTO public.repair_jobs
    (reference_code, user_id, device_summary, issue_description, contact_name, contact_phone)
  VALUES
    ('RPR-0009-S', '11111111-1111-1111-1111-111111111111', 'HP 840', 'Fan noise', 'Cust', '01700000001')
  RETURNING id INTO new_id;
  IF new_id IS NULL THEN
    RAISE EXCEPTION 'FAIL 0009-C4a: staff insert returned NULL id';
  END IF;

  UPDATE public.repair_jobs SET status = 'in_repair' WHERE id = new_id;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION 'FAIL 0009-C4b: staff update affected % rows (expected 1)', n;
  END IF;
  RAISE NOTICE 'PASS 0009-C4 staff INSERT/UPDATE OK (RETURNING id works)';
END
$$;
RESET ROLE;

-- C5: service_role reads/writes diagnosis_notes cleanly (app analytics.ts staff path)
SET LOCAL ROLE service_role;
DO $$
DECLARE
  dn TEXT;
BEGIN
  SELECT diagnosis_notes INTO dn FROM public.repair_jobs
   WHERE id = 'f0000000-0000-4000-9000-000000000001';
  IF dn IS DISTINCT FROM 'INTERNAL: shorted capacitor' THEN
    RAISE EXCEPTION 'FAIL 0009-C5: service_role diagnosis_notes mismatch (got %)', dn;
  END IF;
  RAISE NOTICE 'PASS 0009-C5 service_role reads diagnosis_notes';
END
$$;
RESET ROLE;

-- ============================================================================
-- SUMMARY
-- ============================================================================
DO $$
BEGIN
  RAISE NOTICE '=================================================';
  RAISE NOTICE ' ALL 0009 WRITE TESTS PASSED                     ';
  RAISE NOTICE ' (ROLLBACK follows; zero rows or roles persisted) ';
  RAISE NOTICE '=================================================';
END
$$;

ROLLBACK;
