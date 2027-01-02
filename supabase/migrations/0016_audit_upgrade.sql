-- ============================================================================
-- Migration 0016: Full Audit Upgrade (Additive & Non-Destructive)
-- RePart BD — Dual-Realm Hardening, Rich Products, Recent Drops, Categories,
--             Part Request Reference Images, Order Ready-for-Delivery Status,
--             and Persistent Deduplicated Admin Notifications.
--
-- SAFETY:
--   - Does NOT modify migrations 0001–0015.
--   - Does NOT delete, truncate, or reset any existing records.
--   - `ALTER TYPE ... ADD VALUE` runs outside the transaction block below
--     for broad PostgreSQL / Supabase SQL Editor compatibility.
-- ============================================================================

ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'ready_for_delivery' AFTER 'processing';

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Profiles: persist optional WhatsApp number collected at signup
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS whatsapp_number TEXT;

-- Keep handle_new_user() strictly assigning 'customer' while copying phone & whatsapp_number
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone, whatsapp_number)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email,
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'phone', '')), ''),
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'whatsapp_number', '')), '')
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'customer')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Products: richer metadata, independent Recent Drops toggle, preserved published_at
-- ----------------------------------------------------------------------------
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS model_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS product_type TEXT NOT NULL DEFAULT 'spare_part',
  ADD COLUMN IF NOT EXISTS specifications JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS features TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS additional_notes TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS is_recent_drop BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;

-- Backfill published_at once for already-published rows (never overwrites existing timestamps)
UPDATE public.products
SET published_at = COALESCE(published_at, created_at)
WHERE status = 'published' AND published_at IS NULL;

-- Preserve original published_at on normal edits; only stamp when transitioning to published for first time
CREATE OR REPLACE FUNCTION public.preserve_product_published_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'published' AND NEW.published_at IS NULL THEN
    NEW.published_at := COALESCE(OLD.published_at, NOW());
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_products_preserve_published_at ON public.products;
CREATE TRIGGER trg_products_preserve_published_at
  BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.preserve_product_published_at();

-- Ensure top-level "Others" category exists safely
INSERT INTO public.product_categories (name, slug, description, sort_order, is_featured, is_active)
VALUES (
  'Others',
  'others',
  'General electronics, miscellaneous components, and custom hardware categories.',
  99,
  FALSE,
  TRUE
)
ON CONFLICT (slug) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. Part Requests: optional customer reference image path
-- ----------------------------------------------------------------------------
ALTER TABLE public.part_requests
  ADD COLUMN IF NOT EXISTS reference_image_path TEXT;

-- ----------------------------------------------------------------------------
-- 4. Persistent Deduplicated Admin Notifications (DB-backed, RLS-isolated)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL CHECK (
    category IN (
      'order',
      'part_request',
      'buyback',
      'repair',
      'message',
      'partner',
      'dispute',
      'seller'
    )
  ),
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  href TEXT NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  read_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_notifications_unread
  ON public.admin_notifications(is_read, category, created_at DESC);

ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff read admin notifications" ON public.admin_notifications;
CREATE POLICY "Staff read admin notifications"
  ON public.admin_notifications FOR SELECT
  USING (public.is_staff());

DROP POLICY IF EXISTS "Staff mark admin notifications read" ON public.admin_notifications;
CREATE POLICY "Staff mark admin notifications read"
  ON public.admin_notifications FOR UPDATE
  USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- Direct client inserts/deletes are denied; triggers populate securely via SECURITY DEFINER.
REVOKE INSERT, DELETE ON public.admin_notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE (is_read, read_at, read_by) ON public.admin_notifications TO authenticated;

CREATE OR REPLACE FUNCTION public.enqueue_admin_notification(
  p_event_key TEXT,
  p_category TEXT,
  p_title TEXT,
  p_body TEXT,
  p_href TEXT,
  p_entity_type TEXT,
  p_entity_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.admin_notifications (
    event_key, category, title, body, href, entity_type, entity_id
  )
  VALUES (
    p_event_key, p_category, p_title, COALESCE(p_body, ''), p_href, p_entity_type, p_entity_id
  )
  ON CONFLICT (event_key) DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.enqueue_admin_notification(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID)
  FROM PUBLIC, anon, authenticated;

-- Trigger helpers (deduplicated via entity id)
CREATE OR REPLACE FUNCTION public.trg_notify_admin_new_order()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.enqueue_admin_notification(
    'order:new:' || NEW.id::text,
    'order',
    'New Order ' || COALESCE(NEW.order_number, ''),
    'Awaiting confirmation · Total BDT ' || COALESCE(NEW.total_bdt::text, '0'),
    '/admin/orders/' || NEW.id::text,
    'order',
    NEW.id
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_notify_admin_new_buyback()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.enqueue_admin_notification(
    'buyback:new:' || NEW.id::text,
    'buyback',
    'New Sell Request ' || COALESCE(NEW.reference_code, ''),
    trim(COALESCE(NEW.brand_name, '') || ' ' || COALESCE(NEW.model_name, '')),
    '/admin/buybacks/' || NEW.id::text,
    'buyback_request',
    NEW.id
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_notify_admin_new_part_request()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.enqueue_admin_notification(
    'part_request:new:' || NEW.id::text,
    'part_request',
    'New Part Request: ' || COALESCE(NEW.part_name, 'Part'),
    COALESCE(NEW.brand_model, '') || ' (' || COALESCE(NEW.category_name, '') || ')',
    '/admin/part-requests',
    'part_request',
    NEW.id
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_notify_admin_new_repair()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.enqueue_admin_notification(
    'repair:new:' || NEW.id::text,
    'repair',
    'New Repair Booking ' || COALESCE(NEW.reference_code, ''),
    trim(COALESCE(NEW.brand_name, '') || ' ' || COALESCE(NEW.model_name, '')),
    '/admin/repairs/' || NEW.id::text,
    'repair_job',
    NEW.id
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_notify_admin_new_contact()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.enqueue_admin_notification(
    'contact:new:' || NEW.id::text,
    'message',
    'New Contact Message: ' || COALESCE(NEW.subject, 'Inquiry'),
    COALESCE(NEW.name, ''),
    '/admin/messages',
    'contact_message',
    NEW.id
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_notify_admin_new_customer_chat()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.sender_role = 'customer' THEN
    PERFORM public.enqueue_admin_notification(
      'chat:msg:' || NEW.id::text,
      'message',
      'New Customer Message',
      left(COALESCE(NEW.body, ''), 120),
      '/admin/messages',
      'conversation_thread',
      NEW.thread_id
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_admin_notif_order ON public.orders;
CREATE TRIGGER trg_admin_notif_order
  AFTER INSERT ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.trg_notify_admin_new_order();

DROP TRIGGER IF EXISTS trg_admin_notif_buyback ON public.buyback_requests;
CREATE TRIGGER trg_admin_notif_buyback
  AFTER INSERT ON public.buyback_requests
  FOR EACH ROW EXECUTE FUNCTION public.trg_notify_admin_new_buyback();

DROP TRIGGER IF EXISTS trg_admin_notif_part_request ON public.part_requests;
CREATE TRIGGER trg_admin_notif_part_request
  AFTER INSERT ON public.part_requests
  FOR EACH ROW EXECUTE FUNCTION public.trg_notify_admin_new_part_request();

DROP TRIGGER IF EXISTS trg_admin_notif_repair ON public.repair_jobs;
CREATE TRIGGER trg_admin_notif_repair
  AFTER INSERT ON public.repair_jobs
  FOR EACH ROW EXECUTE FUNCTION public.trg_notify_admin_new_repair();

DROP TRIGGER IF EXISTS trg_admin_notif_contact ON public.contact_messages;
CREATE TRIGGER trg_admin_notif_contact
  AFTER INSERT ON public.contact_messages
  FOR EACH ROW EXECUTE FUNCTION public.trg_notify_admin_new_contact();

DROP TRIGGER IF EXISTS trg_admin_notif_chat ON public.conversation_messages;
CREATE TRIGGER trg_admin_notif_chat
  AFTER INSERT ON public.conversation_messages
  FOR EACH ROW EXECUTE FUNCTION public.trg_notify_admin_new_customer_chat();

-- ----------------------------------------------------------------------------
-- 5. Performance Indexes for Homepage, Search & Soft-Delete Queries
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_products_published_featured
  ON public.products(published_at DESC NULLS LAST, created_at DESC)
  WHERE status = 'published' AND is_featured = TRUE AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_products_published_recent_drop
  ON public.products(published_at DESC NULLS LAST, created_at DESC)
  WHERE status = 'published' AND is_recent_drop = TRUE AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_products_published_active
  ON public.products(published_at DESC NULLS LAST, created_at DESC)
  WHERE status = 'published' AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_products_model_name
  ON public.products(lower(model_name));

CREATE INDEX IF NOT EXISTS idx_orders_status_created
  ON public.orders(status, created_at DESC);

NOTIFY pgrst, 'reload schema';

COMMIT;
