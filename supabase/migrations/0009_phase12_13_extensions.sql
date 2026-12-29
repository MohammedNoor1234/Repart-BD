-- RePart BD — Additive Extension Migration 0009 (Phases 12 & 13)
-- NOT applied to production automatically. Does NOT modify migrations 0001–0008.
--
-- Scope:
--   1. Optional indexed gateway tracking columns on public.payments (bKash/Nagad/idempotency).
--   2. Optional indexed courier tracking columns on public.shipments (Steadfast/Pathao).
--   3. public.payment_webhook_events replay-protection ledger (service_role only).
--   4. public.repair_jobs table for repair assignment & partner/technician tracking (RLS enforced).
--
-- Application compatibility note:
--   Existing Phase 12 payment/courier code degrades cleanly when 0009 has not yet been applied
--   (storing references inside existing payments.manual_reference/notes and shipments.courier_name/tracking_number),
--   while Repair Jobs displays a clear migration-pending notice until 0009 is applied.

-- ============================================================================
-- 1. PAYMENTS — GATEWAY METADATA & IDEMPOTENCY COLUMNS (ADDITIVE)
-- ============================================================================

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS provider TEXT CHECK (
    provider IS NULL OR provider IN ('bkash', 'nagad', 'manual_bkash', 'manual_nagad', 'manual_bank_transfer', 'cash_on_delivery', 'cash_pickup')
  ),
  ADD COLUMN IF NOT EXISTS provider_payment_id TEXT,
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
  ADD COLUMN IF NOT EXISTS webhook_verified_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_idempotency_key
  ON public.payments (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_payments_provider_payment_id
  ON public.payments (provider, provider_payment_id)
  WHERE provider_payment_id IS NOT NULL;

-- ============================================================================
-- 2. SHIPMENTS — COURIER PROVIDER METADATA COLUMNS (ADDITIVE)
-- ============================================================================

ALTER TABLE public.shipments
  ADD COLUMN IF NOT EXISTS courier_provider TEXT CHECK (
    courier_provider IS NULL OR courier_provider IN ('steadfast', 'pathao', 'manual')
  ),
  ADD COLUMN IF NOT EXISTS consignment_id TEXT,
  ADD COLUMN IF NOT EXISTS last_synced_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_shipments_courier_consignment
  ON public.shipments (courier_provider, consignment_id)
  WHERE consignment_id IS NOT NULL;

-- ============================================================================
-- 3. PAYMENT WEBHOOK EVENTS — REPLAY & DUPLICATE PROTECTION (SERVICE_ROLE ONLY)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.payment_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL CHECK (provider IN ('bkash', 'nagad')),
  event_id TEXT NOT NULL,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  payload_hash TEXT NOT NULL,
  processing_status TEXT NOT NULL DEFAULT 'processed' CHECK (
    processing_status IN ('processed', 'ignored', 'failed')
  ),
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider, event_id)
);

ALTER TABLE public.payment_webhook_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.payment_webhook_events FROM PUBLIC, anon, authenticated;

-- No anon/authenticated policies: strictly accessed by verified server webhook routes via service_role.

-- ============================================================================
-- 4. REPAIR JOBS — TECHNICIAN & PARTNER ASSIGNMENT TRACKING (PHASE 13)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.repair_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  buyback_request_id UUID REFERENCES public.buyback_requests(id) ON DELETE SET NULL,
  partner_application_id UUID REFERENCES public.partner_applications(id) ON DELETE SET NULL,
  assigned_technician_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  device_summary TEXT NOT NULL,
  issue_description TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  estimated_cost_bdt NUMERIC(12, 2) CHECK (estimated_cost_bdt IS NULL OR estimated_cost_bdt >= 0),
  final_cost_bdt NUMERIC(12, 2) CHECK (final_cost_bdt IS NULL OR final_cost_bdt >= 0),
  status TEXT NOT NULL DEFAULT 'intake' CHECK (
    status IN (
      'intake',
      'diagnosing',
      'awaiting_parts',
      'assigned_partner',
      'in_repair',
      'qa_testing',
      'ready',
      'completed',
      'cancelled'
    )
  ),
  diagnosis_notes TEXT NOT NULL DEFAULT '',
  customer_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_repair_jobs_status ON public.repair_jobs(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_repair_jobs_user ON public.repair_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_repair_jobs_partner ON public.repair_jobs(partner_application_id);
CREATE INDEX IF NOT EXISTS idx_repair_jobs_tech ON public.repair_jobs(assigned_technician_id);

DROP TRIGGER IF EXISTS trg_repair_jobs_updated ON public.repair_jobs;
CREATE TRIGGER trg_repair_jobs_updated
  BEFORE UPDATE ON public.repair_jobs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.repair_jobs ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.repair_jobs FROM PUBLIC, anon, authenticated;

-- Customers can read ONLY non-internal columns on their own repair jobs.
GRANT SELECT (
  id,
  reference_code,
  user_id,
  device_summary,
  issue_description,
  estimated_cost_bdt,
  final_cost_bdt,
  status,
  customer_notes,
  created_at,
  updated_at
) ON TABLE public.repair_jobs TO authenticated;

-- Staff (admin/technician) read and manage full rows via RLS policies below.
GRANT INSERT, UPDATE ON TABLE public.repair_jobs TO authenticated;

DROP POLICY IF EXISTS "Customers view own repair jobs; staff view all" ON public.repair_jobs;
CREATE POLICY "Customers view own repair jobs; staff view all"
  ON public.repair_jobs FOR SELECT
  USING (user_id = auth.uid() OR public.is_staff());

DROP POLICY IF EXISTS "Staff insert repair jobs" ON public.repair_jobs;
CREATE POLICY "Staff insert repair jobs"
  ON public.repair_jobs FOR INSERT
  WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Staff update repair jobs" ON public.repair_jobs;
CREATE POLICY "Staff update repair jobs"
  ON public.repair_jobs FOR UPDATE
  USING (public.is_staff())
  WITH CHECK (public.is_staff());
