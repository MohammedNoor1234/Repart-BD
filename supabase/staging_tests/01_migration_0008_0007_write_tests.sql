-- ============================================================================
-- RePart BD — STAGING WRITE TESTS: migration 0008 (RLS/column grants) +
--            migration 0007 (refund trigger & cancel_order_atomic)
-- ----------------------------------------------------------------------------
-- SAFETY
--   * STAGING / BRANCH / LOCAL POSTGRES ONLY — never run against production.
--   * Runs inside ONE transaction and ends with ROLLBACK: zero fixture rows,
--     stock deltas, or status changes persist (even on failure).
--   * Creates NO temporary roles (works on real Supabase branches where
--     `postgres` is not SUPERUSER, and cannot leave orphan roles on failure).
--   * Uses `SET LOCAL ROLE` so role switches revert automatically on abort.
--   * Every "expected to fail" case is explicitly asserted: if a forbidden
--     write unexpectedly SUCCEEDS, the script raises a `FAIL ...` exception
--     and exits non-zero.
--
-- PREREQUISITE
--   Database has migrations 0001..0008 applied (Supabase staging branch, or
--   plain Postgres after `00_supabase_stubs_for_local_postgres.sql` + 0001..0008).
--
-- HOW TO RUN
--   psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 \
--     -f supabase/staging_tests/01_migration_0008_0007_write_tests.sql
-- ============================================================================

\set ON_ERROR_STOP on

BEGIN; -- single transaction; rolled back unconditionally at the end

-- ============================================================================
-- FIXTURES (connecting privileged role context; handle_new_user() creates
-- profiles + default 'customer' role for new auth.users rows)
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

  -- Product + category + starting stock (10) for cancellation tests
  INSERT INTO public.product_categories (id, name, slug) VALUES
    ('b0000000-0000-4000-8000-000000000001', 'TestCat', 'testcat')
    ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.products
    (id, sku, slug, name, category_id, price_bdt, stock_qty,
     condition_grade, test_status, status)
  VALUES
    ('c0000000-0000-4000-8000-000000000001', 'SKU-TST', 'sku-tst', 'Test Product',
     'b0000000-0000-4000-8000-000000000001', 500, 10,
     'C', 'untested', 'published')
    ON CONFLICT (id) DO NOTHING;
END
$$;

-- ============================================================================
-- 0008 · A. contact_messages — anon INSERT grants & default enforcement
-- ============================================================================
SET LOCAL ROLE anon;
DO $$
BEGIN
  INSERT INTO public.contact_messages (name, email, subject, message)
  VALUES ('Anon Tester', 'anon@repart.test', 'Staging subject', 'Staging test body message');
END
$$;
RESET ROLE;

DO $$
DECLARE
  st TEXT;
  an TEXT;
BEGIN
  SELECT status, admin_notes INTO st, an
    FROM public.contact_messages
   WHERE name = 'Anon Tester' AND email = 'anon@repart.test'
   ORDER BY created_at DESC
   LIMIT 1;
  IF st IS NULL THEN
    RAISE EXCEPTION 'FAIL 0008-A1: anon public-column insert produced no row';
  END IF;
  IF st IS DISTINCT FROM 'new' THEN
    RAISE EXCEPTION 'FAIL 0008-A1: status default not ''new'' (got %)', st;
  END IF;
  IF an IS DISTINCT FROM '' THEN
    RAISE EXCEPTION 'FAIL 0008-A1: admin_notes default not '''' (got %)', an;
  END IF;
  RAISE NOTICE 'PASS 0008-A1 anon inserts public columns; DB defaults applied';
END
$$;

-- A2: anon forges status='read' + admin_notes -> must be blocked (42501)
SET LOCAL ROLE anon;
DO $$
BEGIN
  BEGIN
    INSERT INTO public.contact_messages
      (name, email, subject, message, status, admin_notes)
    VALUES ('Anon', 'anon@repart.test', 'forged', 'forged body message', 'read', 'secret-note');
    RAISE EXCEPTION 'FAIL 0008-A2: anon forged status/admin_notes SUCCEEDED';
  EXCEPTION
    WHEN insufficient_privilege THEN
      IF SQLERRM LIKE '%permission denied%'
         OR SQLERRM LIKE '%row-level security%' THEN
        RAISE NOTICE 'PASS 0008-A2 anon forged status/admin_notes blocked (%)', SQLERRM;
      ELSE
        RAISE;
      END IF;
  END;
END
$$;

-- A3: anon explicitly writes admin_notes (even '') -> still blocked (42501)
DO $$
BEGIN
  BEGIN
    INSERT INTO public.contact_messages
      (name, email, subject, message, admin_notes)
    VALUES ('Anon', 'anon@repart.test', 'forged2', 'forged body message', '');
    RAISE EXCEPTION 'FAIL 0008-A3: anon could write admin_notes column';
  EXCEPTION
    WHEN insufficient_privilege THEN
      IF SQLERRM LIKE '%permission denied%'
         OR SQLERRM LIKE '%row-level security%' THEN
        RAISE NOTICE 'PASS 0008-A3 anon cannot write admin_notes (%)', SQLERRM;
      ELSE
        RAISE;
      END IF;
  END;
END
$$;

-- A4: anon has NO read access to contact_messages or part_requests
DO $$
BEGIN
  BEGIN
    PERFORM id FROM public.contact_messages LIMIT 1;
    RAISE EXCEPTION 'FAIL 0008-A4a: anon could read contact_messages';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS 0008-A4a anon has no read access to contact_messages';
  END;

  BEGIN
    PERFORM id FROM public.part_requests LIMIT 1;
    RAISE EXCEPTION 'FAIL 0008-A4b: anon could read part_requests';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS 0008-A4b anon has no read access to part_requests';
  END;
END
$$;
RESET ROLE;

-- ============================================================================
-- 0008 · B. part_requests — ownership + forged fields + admin_notes revocation
-- ============================================================================
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

DO $$
DECLARE
  rid UUID;
BEGIN
  INSERT INTO public.part_requests
    (user_id, part_name, category_name, brand_model, contact_name, contact_phone)
  VALUES
    ('11111111-1111-1111-1111-111111111111', 'Cap', 'Laptop', 'MacBook', 'Cust', '01700000001');

  SELECT id INTO rid
    FROM public.part_requests
   WHERE part_name = 'Cap' AND contact_phone = '01700000001'
   ORDER BY created_at DESC
   LIMIT 1;
  IF rid IS NULL THEN
    RAISE EXCEPTION 'FAIL 0008-B1: authenticated own-request insert produced no row';
  END IF;
  RAISE NOTICE 'PASS 0008-B1 authenticated inserts own part request';
END
$$;

-- B2: customer forges foreign user_id AND forged internal fields -> blocked (42501)
DO $$
BEGIN
  BEGIN
    INSERT INTO public.part_requests
      (user_id, part_name, category_name, brand_model, contact_name, contact_phone)
    VALUES
      ('22222222-2222-2222-2222-222222222222', 'Cap', 'Laptop', 'MacBook', 'Cust', '01700000001');
    RAISE EXCEPTION 'FAIL 0008-B2a: forged user_id insert SUCCEEDED';
  EXCEPTION
    WHEN insufficient_privilege THEN
      IF SQLERRM LIKE '%row-level security%' THEN
        RAISE NOTICE 'PASS 0008-B2a forged user_id blocked by RLS';
      ELSE
        RAISE;
      END IF;
  END;

  BEGIN
    INSERT INTO public.part_requests
      (user_id, part_name, category_name, brand_model, contact_name, contact_phone, status, admin_notes)
    VALUES
      ('11111111-1111-1111-1111-111111111111', 'Cap', 'Laptop', 'MacBook', 'Cust', '01700000001', 'fulfilled', 'forged');
    RAISE EXCEPTION 'FAIL 0008-B2b: authenticated forged status/admin_notes SUCCEEDED';
  EXCEPTION
    WHEN insufficient_privilege THEN
      IF SQLERRM LIKE '%permission denied%'
         OR SQLERRM LIKE '%row-level security%' THEN
        RAISE NOTICE 'PASS 0008-B2b authenticated forged status/admin_notes blocked (%)', SQLERRM;
      ELSE
        RAISE;
      END IF;
  END;
END
$$;

-- B3: owning customer cannot read admin_notes — explicit or SELECT *
DO $$
DECLARE
  rec RECORD;
BEGIN
  BEGIN
    PERFORM admin_notes FROM public.part_requests LIMIT 1;
    RAISE EXCEPTION 'FAIL 0008-B3a: authenticated could SELECT admin_notes';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS 0008-B3a SELECT admin_notes blocked (explicit)';
  END;

  BEGIN
    SELECT * INTO rec FROM public.part_requests LIMIT 1;
    RAISE EXCEPTION 'FAIL 0008-B3b: SELECT * exposed admin_notes';
  EXCEPTION
    WHEN insufficient_privilege THEN
      IF SQLERRM LIKE '%permission denied%' THEN
        RAISE NOTICE 'PASS 0008-B3b SELECT * blocked by column grant revocation';
      ELSE
        RAISE;
      END IF;
  END;
END
$$;

-- B4: owning customer cannot UPDATE status (staff-only RLS policy) -> 0 rows affected
DO $$
DECLARE
  n INT;
  rid UUID;
BEGIN
  SELECT id INTO rid
    FROM public.part_requests
   WHERE part_name = 'Cap' AND contact_phone = '01700000001'
   ORDER BY created_at DESC
   LIMIT 1;
  UPDATE public.part_requests SET status = 'closed' WHERE id = rid;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN
    RAISE EXCEPTION 'FAIL 0008-B4: customer updated own request status (% rows)', n;
  END IF;
  RAISE NOTICE 'PASS 0008-B4 customer status UPDATE affects 0 rows (staff-only)';
END
$$;
RESET ROLE;

-- B5: service_role reads & writes internal admin_notes cleanly
SET LOCAL ROLE service_role;
DO $$
DECLARE
  note_val TEXT;
  n INT;
BEGIN
  UPDATE public.part_requests
     SET status = 'reviewing', admin_notes = 'staging check'
   WHERE part_name = 'Cap' AND contact_phone = '01700000001';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION 'FAIL 0008-B5: expected 1 updated row, got %', n;
  END IF;

  SELECT admin_notes INTO note_val
    FROM public.part_requests
   WHERE part_name = 'Cap' AND contact_phone = '01700000001'
   LIMIT 1;
  IF note_val IS DISTINCT FROM 'staging check' THEN
    RAISE EXCEPTION 'FAIL 0008-B5: admin_notes mismatch (got %)', note_val;
  END IF;
  RAISE NOTICE 'PASS 0008-B5 service_role reads/writes admin_notes';
END
$$;
RESET ROLE;

-- B6: deterministic column-grant matrix (scoped strictly to public schema)
DO $$
DECLARE
  c INT;
BEGIN
  SELECT count(*) INTO c FROM information_schema.column_privileges
   WHERE table_schema = 'public' AND grantee = 'anon' AND table_name = 'contact_messages'
     AND column_name IN ('status', 'admin_notes');
  IF c <> 0 THEN
    RAISE EXCEPTION 'FAIL 0008-B6: anon still holds % internal-column grants on contact_messages', c;
  END IF;

  SELECT count(*) INTO c FROM information_schema.column_privileges
   WHERE table_schema = 'public' AND grantee = 'anon' AND table_name = 'part_requests'
     AND column_name IN ('status', 'admin_notes');
  IF c <> 0 THEN
    RAISE EXCEPTION 'FAIL 0008-B6: anon still holds % internal-column grants on part_requests', c;
  END IF;

  SELECT count(*) INTO c FROM information_schema.column_privileges
   WHERE table_schema = 'public' AND grantee = 'authenticated' AND table_name = 'part_requests'
     AND column_name = 'admin_notes';
  IF c <> 0 THEN
    RAISE EXCEPTION 'FAIL 0008-B6: authenticated still holds % admin_notes grants on part_requests', c;
  END IF;

  SELECT count(*) INTO c FROM information_schema.column_privileges
   WHERE table_schema = 'public' AND grantee = 'authenticated' AND table_name = 'contact_messages'
     AND column_name = 'admin_notes';
  IF c <> 0 THEN
    RAISE EXCEPTION 'FAIL 0008-B6: authenticated still holds % admin_notes grants on contact_messages', c;
  END IF;

  SELECT count(*) INTO c FROM information_schema.column_privileges
   WHERE table_schema = 'public' AND grantee = 'authenticated' AND table_name = 'part_requests'
     AND column_name = 'status' AND privilege_type = 'UPDATE';
  IF c <> 1 THEN
    RAISE EXCEPTION 'FAIL 0008-B6: missing authenticated UPDATE(status) grant on part_requests';
  END IF;

  SELECT count(*) INTO c FROM information_schema.column_privileges
   WHERE table_schema = 'public' AND grantee = 'anon' AND table_name = 'contact_messages'
     AND column_name = 'message' AND privilege_type = 'INSERT';
  IF c <> 1 THEN
    RAISE EXCEPTION 'FAIL 0008-B6: missing anon INSERT(message) grant on contact_messages';
  END IF;

  RAISE NOTICE 'PASS 0008-B6 column grant matrix verified (6/6)';
END
$$;

-- ============================================================================
-- 0007 · C. refund trigger (enforce_refund_paid_before_refunded)
-- ============================================================================
DO $$
BEGIN
  -- Unpaid order (pending payment only)
  INSERT INTO public.orders
    (id, order_number, user_id, customer_name, customer_phone,
     shipping_address_snapshot, subtotal_bdt, delivery_fee_bdt, total_bdt,
     status, policy_accepted)
  VALUES
    ('a0000000-0000-4000-8000-000000000003', 'ORD-UP',
     '11111111-1111-1111-1111-111111111111', 'C', '01700000001', '{}'::jsonb,
     1000, 0, 1000, 'delivered', TRUE)
    ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.payments
    (id, payable_type, order_id, payment_method, amount_bdt, status)
  VALUES
    ('d0000000-0000-4000-8000-000000000003', 'order',
     'a0000000-0000-4000-8000-000000000003', 'manual_bkash', 1000, 'pending')
    ON CONFLICT (id) DO NOTHING;

  -- Paid order ORD-R: paid total = 1500 (1000 + 500) for C2 & C3
  INSERT INTO public.orders
    (id, order_number, user_id, customer_name, customer_phone,
     shipping_address_snapshot, subtotal_bdt, delivery_fee_bdt, total_bdt,
     status, policy_accepted)
  VALUES
    ('a0000000-0000-4000-8000-000000000001', 'ORD-R',
     '11111111-1111-1111-1111-111111111111', 'C', '01700000001', '{}'::jsonb,
     1500, 0, 1500, 'delivered', TRUE)
    ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.payments
    (id, payable_type, order_id, payment_method, amount_bdt, status, paid_at)
  VALUES
    ('d0000000-0000-4000-8000-000000000001', 'order',
     'a0000000-0000-4000-8000-000000000001', 'manual_bkash', 1000, 'paid', now()),
    ('d0000000-0000-4000-8000-000000000002', 'order',
     'a0000000-0000-4000-8000-000000000001', 'manual_nagad', 500, 'paid', now())
    ON CONFLICT (id) DO NOTHING;

  -- Separate paid order ORD-CUM: paid total = 1500 for isolated C4 cumulative test
  INSERT INTO public.orders
    (id, order_number, user_id, customer_name, customer_phone,
     shipping_address_snapshot, subtotal_bdt, delivery_fee_bdt, total_bdt,
     status, policy_accepted)
  VALUES
    ('a0000000-0000-4000-8000-000000000006', 'ORD-CUM',
     '11111111-1111-1111-1111-111111111111', 'C', '01700000001', '{}'::jsonb,
     1500, 0, 1500, 'delivered', TRUE)
    ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.payments
    (id, payable_type, order_id, payment_method, amount_bdt, status, paid_at)
  VALUES
    ('d0000000-0000-4000-8000-000000000006', 'order',
     'a0000000-0000-4000-8000-000000000006', 'manual_bkash', 1500, 'paid', now())
    ON CONFLICT (id) DO NOTHING;
END
$$;

-- C1a: migration 0004 trigger blocks INSERTing a refund on an unpaid order
-- C1b: migration 0007 trigger blocks marking an existing refund 'refunded' after payment ceases to be 'paid'
DO $$
BEGIN
  BEGIN
    INSERT INTO public.refunds
      (id, order_id, requested_by, reason_category, eligible_max_bdt,
       requested_amount_bdt, status)
    VALUES
      ('f0000000-0000-4000-8000-000000000001',
       'a0000000-0000-4000-8000-000000000003',
       '11111111-1111-1111-1111-111111111111', 'defective', 1000, 1000, 'requested');
    RAISE EXCEPTION 'FAIL 0007-C1a: unpaid order refund INSERT succeeded';
  EXCEPTION
    WHEN RAISE_EXCEPTION THEN
      IF SQLERRM LIKE '%exceeds eligible paid balance%' THEN
        RAISE NOTICE 'PASS 0007-C1a (0004 trigger) unpaid refund INSERT blocked';
      ELSE
        RAISE;
      END IF;
  END;

  -- Temporarily mark payment paid to stage a refund row, then revert to pending to test 0007 UPDATE trigger
  UPDATE public.payments SET status = 'paid', paid_at = now()
   WHERE id = 'd0000000-0000-4000-8000-000000000003';
  INSERT INTO public.refunds
    (id, order_id, requested_by, reason_category, eligible_max_bdt,
     requested_amount_bdt, status)
  VALUES
    ('f0000000-0000-4000-8000-000000000001',
     'a0000000-0000-4000-8000-000000000003',
     '11111111-1111-1111-1111-111111111111', 'defective', 1000, 1000, 'requested');
  UPDATE public.payments SET status = 'pending', paid_at = NULL
   WHERE id = 'd0000000-0000-4000-8000-000000000003';

  BEGIN
    UPDATE public.refunds SET status = 'refunded'
     WHERE id = 'f0000000-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'FAIL 0007-C1b: unpaid order refund was marked refunded';
  EXCEPTION
    WHEN RAISE_EXCEPTION THEN
      IF SQLERRM LIKE '%no verified paid payment%' THEN
        RAISE NOTICE 'PASS 0007-C1b (0007 trigger) refund UPDATE blocked: no verified paid payment';
      ELSE
        RAISE;
      END IF;
  END;
END
$$;

-- C2: refunding 2000 on a 1500 paid order -> blocked by 0004 INSERT trigger
DO $$
BEGIN
  BEGIN
    INSERT INTO public.refunds
      (id, order_id, requested_by, reason_category, eligible_max_bdt,
       requested_amount_bdt, status)
    VALUES
      ('f0000000-0000-4000-8000-000000000002',
       'a0000000-0000-4000-8000-000000000001',
       '11111111-1111-1111-1111-111111111111', 'defective', 2000, 2000, 'requested');
    RAISE EXCEPTION 'FAIL 0007-C2: over-payment refund INSERT succeeded';
  EXCEPTION
    WHEN RAISE_EXCEPTION THEN
      IF SQLERRM LIKE '%exceeds eligible paid balance%' THEN
        RAISE NOTICE 'PASS 0007-C2 (0004 trigger) over-payment refund INSERT rejected';
      ELSE
        RAISE;
      END IF;
  END;
END
$$;

-- C3: valid refund (1000 <= 1500) succeeds and stamps refunded_at
DO $$
BEGIN
  INSERT INTO public.refunds
    (id, order_id, requested_by, reason_category, eligible_max_bdt,
     requested_amount_bdt, status)
  VALUES
    ('f0000000-0000-4000-8000-000000000003',
     'a0000000-0000-4000-8000-000000000001',
     '11111111-1111-1111-1111-111111111111', 'defective', 1500, 1000, 'requested');

  UPDATE public.refunds SET status = 'refunded'
   WHERE id = 'f0000000-0000-4000-8000-000000000003';

  IF NOT EXISTS (
    SELECT 1 FROM public.refunds
     WHERE id = 'f0000000-0000-4000-8000-000000000003'
       AND status = 'refunded' AND refunded_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'FAIL 0007-C3: valid refund did not persist or stamp refunded_at';
  END IF;
  RAISE NOTICE 'PASS 0007-C3 valid refund approved + refunded_at stamped';
END
$$;

-- C4: isolated cumulative refund test on ORD-CUM (800 + 700 = 1500 ok, then extra 100 blocked on UPDATE by 0007)
DO $$
BEGIN
  INSERT INTO public.refunds
    (id, order_id, requested_by, reason_category, eligible_max_bdt,
     requested_amount_bdt, status)
  VALUES
    ('f0000000-0000-4000-8000-000000000004',
     'a0000000-0000-4000-8000-000000000006',
     '11111111-1111-1111-1111-111111111111', 'defective', 1500, 800, 'requested'),
    ('f0000000-0000-4000-8000-000000000005',
     'a0000000-0000-4000-8000-000000000006',
     '11111111-1111-1111-1111-111111111111', 'defective', 1500, 700, 'requested'),
    ('f0000000-0000-4000-8000-000000000006',
     'a0000000-0000-4000-8000-000000000006',
     '11111111-1111-1111-1111-111111111111', 'defective', 1500, 100, 'requested');

  UPDATE public.refunds SET status = 'refunded'
   WHERE id IN ('f0000000-0000-4000-8000-000000000004',
                'f0000000-0000-4000-8000-000000000005');

  BEGIN
    UPDATE public.refunds SET status = 'refunded'
     WHERE id = 'f0000000-0000-4000-8000-000000000006';
    RAISE EXCEPTION 'FAIL 0007-C4: refund beyond paid total was marked refunded';
  EXCEPTION
    WHEN RAISE_EXCEPTION THEN
      IF SQLERRM LIKE '%exceeds remaining verified paid balance%' THEN
        RAISE NOTICE 'PASS 0007-C4 (0007 trigger) cumulative refunds capped at paid total';
      ELSE
        RAISE;
      END IF;
  END;
END
$$;

-- ============================================================================
-- 0007 · D. cancel_order_atomic — RPC grants, ownership, status gating,
--            stock restore once, duplicate-cancel guard, paid-payment safety
-- ============================================================================
DO $$
BEGIN
  -- pending order (customer) with 1 item + pending payment
  INSERT INTO public.orders
    (id, order_number, user_id, customer_name, customer_phone,
     shipping_address_snapshot, subtotal_bdt, delivery_fee_bdt, total_bdt,
     status, policy_accepted)
  VALUES
    ('a0000000-0000-4000-8000-000000000002', 'ORD-C',
     '11111111-1111-1111-1111-111111111111', 'C', '01700000001', '{}'::jsonb,
     500, 0, 500, 'pending_confirmation', TRUE)
    ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.order_items
    (id, order_id, product_id, sku_snapshot, name_snapshot,
     condition_grade_snapshot, test_status_snapshot, unit_price_bdt,
     quantity, line_total_bdt)
  VALUES
    ('e0000000-0000-4000-8000-000000000001',
     'a0000000-0000-4000-8000-000000000002',
     'c0000000-0000-4000-8000-000000000001', 'SKU-TST', 'Test Product',
     'C', 'untested', 500, 1, 500)
    ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.payments
    (id, payable_type, order_id, payment_method, amount_bdt, status)
  VALUES
    ('d0000000-0000-4000-8000-000000000004', 'order',
     'a0000000-0000-4000-8000-000000000002', 'cash_on_delivery', 500, 'pending')
    ON CONFLICT (id) DO NOTHING;

  -- confirmed order (staff cancellable) with 2 items + PAID payment
  INSERT INTO public.orders
    (id, order_number, user_id, customer_name, customer_phone,
     shipping_address_snapshot, subtotal_bdt, delivery_fee_bdt, total_bdt,
     status, policy_accepted)
  VALUES
    ('a0000000-0000-4000-8000-000000000004', 'ORD-X',
     '11111111-1111-1111-1111-111111111111', 'C', '01700000001', '{}'::jsonb,
     1000, 0, 1000, 'confirmed', TRUE)
    ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.order_items
    (id, order_id, product_id, sku_snapshot, name_snapshot,
     condition_grade_snapshot, test_status_snapshot, unit_price_bdt,
     quantity, line_total_bdt)
  VALUES
    ('e0000000-0000-4000-8000-000000000002',
     'a0000000-0000-4000-8000-000000000004',
     'c0000000-0000-4000-8000-000000000001', 'SKU-TST', 'Test Product',
     'C', 'untested', 500, 2, 1000)
    ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.payments
    (id, payable_type, order_id, payment_method, amount_bdt, status, paid_at)
  VALUES
    ('d0000000-0000-4000-8000-000000000005', 'order',
     'a0000000-0000-4000-8000-000000000004', 'manual_bkash', 1000, 'paid', now())
    ON CONFLICT (id) DO NOTHING;

  -- pending order owned by ADMIN (for cross-user ownership test)
  INSERT INTO public.orders
    (id, order_number, user_id, customer_name, customer_phone,
     shipping_address_snapshot, subtotal_bdt, delivery_fee_bdt, total_bdt,
     status, policy_accepted)
  VALUES
    ('a0000000-0000-4000-8000-000000000005', 'ORD-O',
     '22222222-2222-2222-2222-222222222222', 'A', '01700000002', '{}'::jsonb,
     500, 0, 500, 'pending_confirmation', TRUE)
    ON CONFLICT (id) DO NOTHING;
END
$$;

-- D0: anon cannot execute cancel_order_atomic (migration 0007 REVOKE FROM PUBLIC, anon)
SET LOCAL ROLE anon;
DO $$
BEGIN
  BEGIN
    PERFORM public.cancel_order_atomic('a0000000-0000-4000-8000-000000000002', 'anon probe');
    RAISE EXCEPTION 'FAIL 0007-D0: anon executed cancel_order_atomic';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS 0007-D0 anon denied EXECUTE on cancel_order_atomic';
  END;
END
$$;
RESET ROLE;

-- D1: customer cancels own pending order -> stock restored once, pending payment cancelled
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
DO $$
BEGIN
  PERFORM public.cancel_order_atomic('a0000000-0000-4000-8000-000000000002', 'changed mind');
END
$$;
RESET ROLE;

DO $$
DECLARE
  stock INT;
  moves INT;
  pstat TEXT;
  hist INT;
BEGIN
  SELECT stock_qty INTO stock FROM public.products
   WHERE id = 'c0000000-0000-4000-8000-000000000001';
  SELECT count(*) INTO moves FROM public.inventory_movements
   WHERE reference_id = 'a0000000-0000-4000-8000-000000000002'
     AND movement_type = 'order_restore';
  SELECT status INTO pstat FROM public.payments
   WHERE id = 'd0000000-0000-4000-8000-000000000004';
  SELECT count(*) INTO hist FROM public.order_status_history
   WHERE order_id = 'a0000000-0000-4000-8000-000000000002'
     AND to_status = 'cancelled';
  IF stock IS DISTINCT FROM 11 THEN
    RAISE EXCEPTION 'FAIL 0007-D1: stock not restored once (got %, expected 11)', stock;
  END IF;
  IF moves <> 1 THEN
    RAISE EXCEPTION 'FAIL 0007-D1: expected 1 restore movement, got %', moves;
  END IF;
  IF pstat <> 'cancelled' THEN
    RAISE EXCEPTION 'FAIL 0007-D1: pending payment not cancelled (got %)', pstat;
  END IF;
  IF hist <> 1 THEN
    RAISE EXCEPTION 'FAIL 0007-D1: expected 1 cancel history row, got %', hist;
  END IF;
  RAISE NOTICE 'PASS 0007-D1 customer cancel: stock restored once, payment cancelled, history logged';
END
$$;

-- D2: double cancel rejected
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
DO $$
BEGIN
  BEGIN
    PERFORM public.cancel_order_atomic('a0000000-0000-4000-8000-000000000002', 'again');
    RAISE EXCEPTION 'FAIL 0007-D2: double cancel was allowed';
  EXCEPTION
    WHEN RAISE_EXCEPTION THEN
      IF SQLERRM LIKE '%already cancelled%' THEN
        RAISE NOTICE 'PASS 0007-D2 double cancel rejected';
      ELSE
        RAISE;
      END IF;
  END;
END
$$;

-- D3: customer cannot cancel past pending_confirmation
DO $$
BEGIN
  BEGIN
    PERFORM public.cancel_order_atomic('a0000000-0000-4000-8000-000000000004', 'too late');
    RAISE EXCEPTION 'FAIL 0007-D3: customer cancelled a confirmed order';
  EXCEPTION
    WHEN RAISE_EXCEPTION THEN
      IF SQLERRM LIKE '%Customers may only cancel orders while pending confirmation%' THEN
        RAISE NOTICE 'PASS 0007-D3 customer cancel gated to pending_confirmation';
      ELSE
        RAISE;
      END IF;
  END;
END
$$;

-- D5: customer cannot cancel another user's order
DO $$
BEGIN
  BEGIN
    PERFORM public.cancel_order_atomic('a0000000-0000-4000-8000-000000000005', 'not mine');
    RAISE EXCEPTION 'FAIL 0007-D5: customer cancelled another user''s order';
  EXCEPTION
    WHEN RAISE_EXCEPTION THEN
      IF SQLERRM LIKE '%cannot cancel another customer%' THEN
        RAISE NOTICE 'PASS 0007-D5 cross-user cancel blocked';
      ELSE
        RAISE;
      END IF;
  END;
END
$$;
RESET ROLE;

-- D4: staff cancels a confirmed order AS `authenticated` with admin JWT claims
-- (migration 0007 grants EXECUTE strictly to `authenticated`, NOT `service_role`)
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
DO $$
BEGIN
  PERFORM public.cancel_order_atomic('a0000000-0000-4000-8000-000000000004', 'staff cancellation');
END
$$;
RESET ROLE;

DO $$
DECLARE
  stock INT;
  pstat TEXT;
BEGIN
  SELECT stock_qty INTO stock FROM public.products
   WHERE id = 'c0000000-0000-4000-8000-000000000001';
  SELECT status INTO pstat FROM public.payments
   WHERE id = 'd0000000-0000-4000-8000-000000000005';
  IF stock IS DISTINCT FROM 13 THEN
    RAISE EXCEPTION 'FAIL 0007-D4: stock not +2 for staff cancel (got %, expected 13)', stock;
  END IF;
  IF pstat <> 'paid' THEN
    RAISE EXCEPTION 'FAIL 0007-D4: paid payment was altered (got %)', pstat;
  END IF;
  RAISE NOTICE 'PASS 0007-D4 staff cancel (authenticated admin JWT) restores stock, preserves paid payment';
END
$$;

-- ============================================================================
-- SUMMARY
-- ============================================================================
DO $$
BEGIN
  RAISE NOTICE '=================================================';
  RAISE NOTICE ' ALL 0008 + 0007 WRITE TESTS PASSED              ';
  RAISE NOTICE ' (ROLLBACK follows; zero rows or roles persisted) ';
  RAISE NOTICE '=================================================';
END
$$;

ROLLBACK;
