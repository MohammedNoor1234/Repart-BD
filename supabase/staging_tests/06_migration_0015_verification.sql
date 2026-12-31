-- RePart BD — Migration 0015 Verification Script (SQL Editor Safe)
-- Run ONLY in Staging (mgpzvnqutyhgoqpphwig) AFTER applying 0015_trash_bin.sql.
-- Wrapped in BEGIN; ... ROLLBACK; so zero test mutations persist.

BEGIN;

DO $$
DECLARE
  v_col_count INTEGER;
  v_idx_count INTEGER;
  v_chk_exists BOOLEAN;
  v_excluded_count INTEGER;
  v_prod_id UUID;
BEGIN
  -- 1. Verify soft-delete columns exist on all 3 supported tables.
  SELECT COUNT(*) INTO v_col_count
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name IN ('products', 'buyback_requests', 'part_requests')
    AND column_name IN ('deleted_at', 'deleted_by', 'delete_reason');

  IF v_col_count <> 9 THEN
    RAISE EXCEPTION 'Expected 9 soft-delete columns across 3 tables, found %', v_col_count;
  END IF;

  -- 2. Verify financial/legal tables were NOT given Trash Bin soft-delete columns.
  SELECT COUNT(*) INTO v_excluded_count
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name IN ('orders', 'payments', 'refunds', 'seller_payouts', 'loyalty_ledger', 'audit_logs')
    AND column_name IN ('deleted_at', 'deleted_by', 'delete_reason');

  IF v_excluded_count <> 0 THEN
    RAISE EXCEPTION 'Financial/audit tables must not contain Trash Bin columns, found %', v_excluded_count;
  END IF;

  -- 3. Verify partial indexes exist.
  SELECT COUNT(*) INTO v_idx_count
  FROM pg_indexes
  WHERE schemaname = 'public'
    AND indexname IN (
      'idx_products_deleted_at',
      'idx_buyback_requests_deleted_at',
      'idx_part_requests_deleted_at'
    );

  IF v_idx_count <> 3 THEN
    RAISE EXCEPTION 'Expected 3 partial deleted_at indexes, found %', v_idx_count;
  END IF;

  -- 4. Verify chk_products_trashed_not_published exists and rejects trashed published products.
  SELECT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.products'::regclass
      AND conname = 'chk_products_trashed_not_published'
  ) INTO v_chk_exists;

  IF NOT v_chk_exists THEN
    RAISE EXCEPTION 'Missing constraint chk_products_trashed_not_published on public.products';
  END IF;

  SELECT id INTO v_prod_id FROM public.products LIMIT 1;
  IF v_prod_id IS NOT NULL THEN
    BEGIN
      UPDATE public.products
      SET status = 'published', deleted_at = NOW()
      WHERE id = v_prod_id;
      RAISE EXCEPTION 'Constraint chk_products_trashed_not_published failed to reject trashed published product';
    EXCEPTION
      WHEN check_violation THEN
        NULL; -- Expected pass
    END;
  END IF;
END $$;

ROLLBACK;
