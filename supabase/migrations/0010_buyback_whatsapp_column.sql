-- RePart BD — OPTIONAL Additive Migration 0010 (Dedicated WhatsApp Contact Column)
-- NOT APPLIED to staging or production. Awaiting explicit user approval.
--
-- Why needed:
--   public.buyback_requests currently has contact_phone and contact_email, but no separate
--   contact_whatsapp column. Rather than overloading an unrelated column, this additive migration
--   adds a nullable contact_whatsapp column that falls back to contact_phone when left blank.
--
-- RLS implications:
--   Existing row-level policies on public.buyback_requests already scope INSERT/SELECT/UPDATE
--   by user_id = auth.uid() or public.is_staff(). No policy weakening is required.
--
-- Staging verification steps (before applying to production):
--   1. Run this file in staging Supabase SQL Editor.
--   2. Insert/update a test buyback_requests row with contact_whatsapp = NULL and with a valid
--      BD mobile number (e.g. '01412345678'), confirming invalid strings are rejected by CHECK.
--   3. After staging passes and the user approves, apply to production and wire contact_whatsapp
--      into src/lib/buyback/validation.ts, actions.ts, queries.ts, SellElectronicsForm.tsx, and
--      AdminBuybackDetailClient.tsx.

ALTER TABLE public.buyback_requests
  ADD COLUMN IF NOT EXISTS contact_whatsapp TEXT CHECK (
    contact_whatsapp IS NULL
    OR contact_whatsapp ~ '^(?:\+?88)?01[3-9]\d{8}$'
  );
