-- RePart BD — Additive Extension Migration 0015 (Trash Bin & 5-Day Soft-Delete Retention)
-- DRAFT ONLY — DO NOT APPLY TO STAGING OR PRODUCTION WITHOUT EXPLICIT APPROVAL.
-- Does NOT modify already-applied migrations 0001–0014.
--
-- Scope:
--   Adds soft-delete metadata (`deleted_at`, `deleted_by`, `delete_reason`) to:
--     - public.products
--     - public.buyback_requests
--     - public.part_requests
--
-- Financial & legal records (`orders`, `payments`, `refunds`, `seller_payouts`,
-- `loyalty_ledger`, `audit_logs`) are intentionally EXCLUDED from Trash Bin deletion
-- to preserve financial integrity and audit compliance.

BEGIN;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS delete_reason TEXT NOT NULL DEFAULT '';

ALTER TABLE public.buyback_requests
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS delete_reason TEXT NOT NULL DEFAULT '';

ALTER TABLE public.part_requests
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS delete_reason TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_products_deleted_at
  ON public.products (deleted_at)
  WHERE deleted_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_buyback_requests_deleted_at
  ON public.buyback_requests (deleted_at)
  WHERE deleted_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_part_requests_deleted_at
  ON public.part_requests (deleted_at)
  WHERE deleted_at IS NOT NULL;

-- Ensure trashed products can never remain publicly readable as 'published'.
ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS chk_products_trashed_not_published;
ALTER TABLE public.products
  ADD CONSTRAINT chk_products_trashed_not_published CHECK (
    deleted_at IS NULL OR status <> 'published'
  );

NOTIFY pgrst, 'reload schema';

COMMIT;
