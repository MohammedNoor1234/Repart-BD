-- RePart BD — Partner Applications RLS & Internal Notes Hardening
-- Fixes security gaps identified during Milestone 4 live RLS testing without modifying migrations 0001–0004.

-- ============================================================================
-- 1. HARDEN INSERT POLICY (PREVENT FORGED STATUS, REVIEWER & ADMIN NOTES)
-- ============================================================================

DROP POLICY IF EXISTS "Public submit partner applications" ON public.partner_applications;
CREATE POLICY "Public submit partner applications"
  ON public.partner_applications FOR INSERT
  WITH CHECK (
    (user_id IS NULL OR user_id = auth.uid())
    AND status = 'pending'
    AND reviewed_by IS NULL
    AND (admin_notes IS NULL OR admin_notes = '')
  );

-- ============================================================================
-- 2. RESTRICT INTERNAL REVIEW COLUMNS (admin_notes, reviewed_by) FROM CLIENTS
-- ============================================================================
-- PostgreSQL RLS is row-level only, so owning customers could previously read
-- internal staff columns via direct PostgREST SELECT queries.
-- Restrict SELECT on anon/authenticated to applicant-safe columns only.
-- Staff server code verifies auth.isStaff and reads/updates internal fields via service_role.

REVOKE SELECT ON public.partner_applications FROM PUBLIC, anon, authenticated;

GRANT SELECT (
  id,
  user_id,
  business_name,
  contact_person,
  phone,
  email,
  location,
  repair_categories,
  estimated_monthly_demand,
  additional_info,
  contact_consent,
  status,
  created_at,
  updated_at
) ON public.partner_applications TO anon, authenticated;

-- Existing row-level policies remain enforced:
--   SELECT: user_id = auth.uid() OR public.is_staff()
--   UPDATE: public.is_staff()
--   INSERT: hardened policy above
