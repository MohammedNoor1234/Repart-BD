-- RePart BD — Additive Migration 0011 (Two-Way Customer ↔ Admin Messaging — HARDENED)
-- UNAPPLIED DRAFT — DO NOT run on staging or production without explicit user approval.
--
-- Security model (hardened after Batch 4 review):
--   1. Customers can SELECT own threads and messages only (user_id = auth.uid()).
--   2. Customers CANNOT UPDATE thread status, last_message_at, or ANY message row directly.
--   3. Customers CANNOT flip is_read_by_staff; staff CANNOT forge is_read_by_customer.
--   4. Read-state updates go solely through SECURITY DEFINER RPC mark_thread_messages_read().
--   5. Thread status changes (open/closed) go solely through SECURITY DEFINER RPC set_conversation_thread_status() (staff only).
--   6. BEFORE INSERT trigger validates entity_type/entity_id consistency, enforces ownership of
--      referenced orders/buyback_requests at the DB layer, and derives entity_reference server-side.
--   7. BEFORE INSERT trigger on conversation_messages bumps last_message_at automatically.
--   8. Historical messages are immutable (no UPDATE/DELETE grants to PUBLIC/anon/authenticated).
--   9. Internal staff admin_notes stay in their existing tables and are NEVER copied here.
--
-- Staging verification steps (after explicit user approval):
--   1. Apply this SQL in staging Supabase SQL Editor.
--   2. As Customer A: create thread linked to own order, reply, confirm cannot link Customer B order
--      or forge entity_reference via direct PostgREST INSERT.
--   3. As Customer A: confirm direct UPDATE on conversation_threads.status and
--      conversation_messages.is_read_by_staff both fail with 42501 permission denied.
--   4. As Customer A: call mark_thread_messages_read(thread_id) and confirm only
--      is_read_by_customer flips on staff replies (is_read_by_staff untouched).
--   5. As Staff: reply as sender_role='staff', confirm unread counts and
--      set_conversation_thread_status(thread_id, 'closed') work; confirm Customer A gets 42501 on status RPC.
--   6. Only after staging passes and user approves, apply to production.

CREATE TABLE IF NOT EXISTS public.conversation_threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL DEFAULT 'general' CHECK (
    entity_type IN ('general', 'order', 'buyback')
  ),
  entity_id UUID,
  entity_reference TEXT,
  subject TEXT NOT NULL CHECK (char_length(trim(subject)) >= 4 AND char_length(subject) <= 140),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_conv_thread_entity_consistency CHECK (
    (entity_type = 'general' AND entity_id IS NULL AND entity_reference IS NULL)
    OR (entity_type IN ('order', 'buyback') AND entity_id IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.conversation_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id UUID NOT NULL REFERENCES public.conversation_threads(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('customer', 'staff')),
  body TEXT NOT NULL CHECK (char_length(trim(body)) >= 2 AND char_length(body) <= 2000),
  is_read_by_customer BOOLEAN NOT NULL DEFAULT FALSE,
  is_read_by_staff BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_conv_threads_user
  ON public.conversation_threads(user_id, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_conv_threads_status
  ON public.conversation_threads(status, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_conv_threads_entity
  ON public.conversation_threads(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_conv_messages_thread
  ON public.conversation_messages(thread_id, created_at ASC);

DROP TRIGGER IF EXISTS trg_conversation_threads_updated ON public.conversation_threads;
CREATE TRIGGER trg_conversation_threads_updated
  BEFORE UPDATE ON public.conversation_threads
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- DB-LEVEL VALIDATION & TIMESTAMP TRIGGERS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.validate_conversation_thread_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ref TEXT;
BEGIN
  IF NEW.entity_type = 'general' THEN
    IF NEW.entity_id IS NOT NULL OR NEW.entity_reference IS NOT NULL THEN
      RAISE EXCEPTION 'General conversations cannot reference an order or buyback entity'
        USING ERRCODE = '22023';
    END IF;
    NEW.entity_reference := NULL;
    RETURN NEW;
  END IF;

  IF NEW.entity_id IS NULL THEN
    RAISE EXCEPTION 'Referenced entity_id is required for % conversations', NEW.entity_type
      USING ERRCODE = '22023';
  END IF;

  IF NEW.entity_type = 'order' THEN
    SELECT o.order_number INTO v_ref
    FROM public.orders o
    WHERE o.id = NEW.entity_id
      AND o.user_id = NEW.user_id;
    IF v_ref IS NULL THEN
      RAISE EXCEPTION 'Referenced order does not belong to thread owner'
        USING ERRCODE = '42501';
    END IF;
    NEW.entity_reference := v_ref;
    RETURN NEW;
  END IF;

  IF NEW.entity_type = 'buyback' THEN
    SELECT b.reference_code INTO v_ref
    FROM public.buyback_requests b
    WHERE b.id = NEW.entity_id
      AND b.user_id = NEW.user_id;
    IF v_ref IS NULL THEN
      RAISE EXCEPTION 'Referenced buyback request does not belong to thread owner'
        USING ERRCODE = '42501';
    END IF;
    NEW.entity_reference := v_ref;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Unsupported conversation entity_type: %', NEW.entity_type
    USING ERRCODE = '22023';
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_conversation_thread_insert ON public.conversation_threads;
CREATE TRIGGER trg_validate_conversation_thread_insert
  BEFORE INSERT ON public.conversation_threads
  FOR EACH ROW EXECUTE FUNCTION public.validate_conversation_thread_insert();

CREATE OR REPLACE FUNCTION public.touch_conversation_thread_on_message()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.conversation_threads
  SET last_message_at = NEW.created_at
  WHERE id = NEW.thread_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_touch_conversation_thread_on_message ON public.conversation_messages;
CREATE TRIGGER trg_touch_conversation_thread_on_message
  AFTER INSERT ON public.conversation_messages
  FOR EACH ROW EXECUTE FUNCTION public.touch_conversation_thread_on_message();

-- ============================================================================
-- SCOPED RPCs (NO DIRECT UPDATE GRANTS ON TABLES FOR AUTHENTICATED)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.mark_thread_messages_read(p_thread_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_owner UUID;
  v_is_staff BOOLEAN := public.is_staff();
  v_updated INTEGER := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT user_id INTO v_owner
  FROM public.conversation_threads
  WHERE id = p_thread_id;

  IF v_owner IS NULL THEN
    RAISE EXCEPTION 'Conversation not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_is_staff THEN
    UPDATE public.conversation_messages
    SET is_read_by_staff = TRUE
    WHERE thread_id = p_thread_id
      AND sender_role = 'customer'
      AND is_read_by_staff = FALSE;
    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RETURN v_updated;
  END IF;

  IF v_owner = v_uid THEN
    UPDATE public.conversation_messages
    SET is_read_by_customer = TRUE
    WHERE thread_id = p_thread_id
      AND sender_role = 'staff'
      AND is_read_by_customer = FALSE;
    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RETURN v_updated;
  END IF;

  RAISE EXCEPTION 'Not authorized to access this conversation' USING ERRCODE = '42501';
END;
$$;

CREATE OR REPLACE FUNCTION public.set_conversation_thread_status(
  p_thread_id UUID,
  p_status TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_staff() THEN
    RAISE EXCEPTION 'Staff privileges required to change thread status' USING ERRCODE = '42501';
  END IF;

  IF p_status NOT IN ('open', 'closed') THEN
    RAISE EXCEPTION 'Invalid thread status: %', p_status USING ERRCODE = '22023';
  END IF;

  UPDATE public.conversation_threads
  SET status = p_status
  WHERE id = p_thread_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conversation not found' USING ERRCODE = 'P0002';
  END IF;

  RETURN p_status;
END;
$$;

REVOKE ALL PRIVILEGES ON FUNCTION public.mark_thread_messages_read(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_thread_messages_read(UUID) TO authenticated;

REVOKE ALL PRIVILEGES ON FUNCTION public.set_conversation_thread_status(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_conversation_thread_status(UUID, TEXT) TO authenticated;

-- ============================================================================
-- STRICT RLS & LEAST-PRIVILEGE GRANTS (ZERO DIRECT UPDATE/DELETE FOR CLIENTS)
-- ============================================================================

ALTER TABLE public.conversation_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_messages ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.conversation_threads FROM PUBLIC, anon, authenticated;
REVOKE ALL PRIVILEGES ON TABLE public.conversation_messages FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT ON TABLE public.conversation_threads TO authenticated;
GRANT SELECT, INSERT ON TABLE public.conversation_messages TO authenticated;

DROP POLICY IF EXISTS "Customers view own threads; staff view all" ON public.conversation_threads;
CREATE POLICY "Customers view own threads; staff view all"
  ON public.conversation_threads FOR SELECT
  USING (user_id = auth.uid() OR public.is_staff());

DROP POLICY IF EXISTS "Customers create own threads" ON public.conversation_threads;
CREATE POLICY "Customers create own threads"
  ON public.conversation_threads FOR INSERT
  WITH CHECK (user_id = auth.uid() AND status = 'open');

DROP POLICY IF EXISTS "Staff update thread status; owners touch timestamp" ON public.conversation_threads;

DROP POLICY IF EXISTS "Thread participants and staff read messages" ON public.conversation_messages;
CREATE POLICY "Thread participants and staff read messages"
  ON public.conversation_messages FOR SELECT
  USING (
    public.is_staff()
    OR EXISTS (
      SELECT 1 FROM public.conversation_threads t
      WHERE t.id = conversation_messages.thread_id
        AND t.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Customers post to own thread; staff post as staff" ON public.conversation_messages;
CREATE POLICY "Customers post to own thread; staff post as staff"
  ON public.conversation_messages FOR INSERT
  WITH CHECK (
    sender_id = auth.uid()
    AND (
      (
        sender_role = 'customer'
        AND is_read_by_customer = TRUE
        AND is_read_by_staff = FALSE
        AND EXISTS (
          SELECT 1 FROM public.conversation_threads t
          WHERE t.id = conversation_messages.thread_id
            AND t.user_id = auth.uid()
            AND t.status = 'open'
        )
      )
      OR (
        sender_role = 'staff'
        AND is_read_by_staff = TRUE
        AND is_read_by_customer = FALSE
        AND public.is_staff()
      )
    )
  );

DROP POLICY IF EXISTS "Participants update read flags" ON public.conversation_messages;
