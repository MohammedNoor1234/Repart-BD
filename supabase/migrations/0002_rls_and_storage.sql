-- RePart BD — Row Level Security (RLS), Role Helpers & Storage Policies

-- ============================================================================
-- 1. SERVER-VERIFIED ROLE HELPER FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.has_role(target_role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
      AND ur.role = target_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
      AND ur.role IN ('admin', 'technician')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role('admin');
$$;

-- ============================================================================
-- 2. ENABLE RLS ON ALL APPLICATION TABLES
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buyback_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buyback_request_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buyback_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovered_components ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_compatibility ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.part_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refund_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. PROFILES, ROLES & ADDRESSES
-- ============================================================================

CREATE POLICY "Users read own profile or staff reads all"
  ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.is_staff());

CREATE POLICY "Users update own profile"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY "Users read own roles or admin reads all"
  ON public.user_roles FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Only admins manage roles"
  ON public.user_roles FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Users manage own addresses"
  ON public.addresses FOR ALL
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- ============================================================================
-- 4. PUBLIC CATALOG, TAXONOMY & CMS
-- ============================================================================

CREATE POLICY "Public read active device categories"
  ON public.device_categories FOR SELECT
  USING (is_active = TRUE OR public.is_staff());

CREATE POLICY "Admins manage device categories"
  ON public.device_categories FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read brands"
  ON public.brands FOR SELECT
  USING (is_active = TRUE OR public.is_staff());

CREATE POLICY "Admins manage brands"
  ON public.brands FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read device models"
  ON public.device_models FOR SELECT
  USING (TRUE);

CREATE POLICY "Admins manage device models"
  ON public.device_models FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read active product categories"
  ON public.product_categories FOR SELECT
  USING (is_active = TRUE OR public.is_staff());

CREATE POLICY "Admins manage product categories"
  ON public.product_categories FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read published products or staff reads all"
  ON public.products FOR SELECT
  USING (status = 'published' OR public.is_staff());

CREATE POLICY "Staff manage products"
  ON public.products FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Public read published product images"
  ON public.product_images FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND (p.status = 'published' OR public.is_staff())
    )
  );

CREATE POLICY "Staff manage product images"
  ON public.product_images FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Public read product compatibility"
  ON public.product_compatibility FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND (p.status = 'published' OR public.is_staff())
    )
  );

CREATE POLICY "Staff manage product compatibility"
  ON public.product_compatibility FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Public read published FAQs"
  ON public.faqs FOR SELECT
  USING (is_published = TRUE OR public.is_admin());

CREATE POLICY "Admins manage FAQs"
  ON public.faqs FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read site settings"
  ON public.site_settings FOR SELECT
  USING (TRUE);

CREATE POLICY "Admins manage site settings"
  ON public.site_settings FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read published content pages"
  ON public.content_pages FOR SELECT
  USING (is_published = TRUE OR public.is_admin());

CREATE POLICY "Admins manage content pages"
  ON public.content_pages FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- 5. BUYBACK WORKFLOW & RESTRICTED INSPECTION / RECOVERY
-- ============================================================================

CREATE POLICY "Customers view own buyback requests; staff views all"
  ON public.buyback_requests FOR SELECT
  USING (user_id = auth.uid() OR public.is_staff());

CREATE POLICY "Authenticated users create own buyback requests"
  ON public.buyback_requests FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND user_id = auth.uid());

CREATE POLICY "Staff update buyback requests"
  ON public.buyback_requests FOR UPDATE
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Owners and staff view buyback images"
  ON public.buyback_request_images FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.buyback_requests br
      WHERE br.id = buyback_request_id AND (br.user_id = auth.uid() OR public.is_staff())
    )
  );

CREATE POLICY "Owners upload buyback images"
  ON public.buyback_request_images FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.buyback_requests br
      WHERE br.id = buyback_request_id AND (br.user_id = auth.uid() OR public.is_staff())
    )
  );

CREATE POLICY "Owners and staff view quotations"
  ON public.quotations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.buyback_requests br
      WHERE br.id = buyback_request_id AND (br.user_id = auth.uid() OR public.is_staff())
    )
  );

CREATE POLICY "Staff manage quotations"
  ON public.quotations FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Owners and staff view quotation decisions"
  ON public.quotation_decisions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.buyback_requests br
      WHERE br.id = buyback_request_id AND (br.user_id = auth.uid() OR public.is_staff())
    )
  );

CREATE POLICY "Owners record decision on own quotation"
  ON public.quotation_decisions FOR INSERT
  WITH CHECK (
    decided_by = auth.uid() AND
    EXISTS (
      SELECT 1 FROM public.buyback_requests br
      WHERE br.id = buyback_request_id AND br.user_id = auth.uid()
    )
  );

CREATE POLICY "Owners and staff view buyback status history"
  ON public.buyback_status_history FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.buyback_requests br
      WHERE br.id = buyback_request_id AND (br.user_id = auth.uid() OR public.is_staff())
    )
  );

CREATE POLICY "Staff manage buyback status history"
  ON public.buyback_status_history FOR INSERT
  WITH CHECK (public.is_staff() OR EXISTS (
    SELECT 1 FROM public.buyback_requests br
    WHERE br.id = buyback_request_id AND br.user_id = auth.uid()
  ));

-- Restricted internal operations: Inspections, Receipts, Recovery, Inventory Movements, Audit Logs
CREATE POLICY "Staff only device receipts"
  ON public.device_receipts FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Staff only device inspections"
  ON public.device_inspections FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Staff only recovery records"
  ON public.recovery_records FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Staff only recovered components"
  ON public.recovered_components FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Staff only inventory movements"
  ON public.inventory_movements FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Admins only audit logs"
  ON public.audit_logs FOR SELECT
  USING (public.is_admin());

-- ============================================================================
-- 6. CARTS, ORDERS, PAYMENTS, SHIPMENTS & REFUNDS
-- ============================================================================

CREATE POLICY "Users manage own cart"
  ON public.carts FOR ALL
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users manage own cart items"
  ON public.cart_items FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
  );

CREATE POLICY "Users view own orders; staff views all"
  ON public.orders FOR SELECT
  USING (user_id = auth.uid() OR public.is_staff());

CREATE POLICY "Users create own orders"
  ON public.orders FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Staff update orders"
  ON public.orders FOR UPDATE
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Users view own order items; staff views all"
  ON public.order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.is_staff())
    )
  );

CREATE POLICY "Users and staff view relevant payments"
  ON public.payments FOR SELECT
  USING (
    public.is_staff()
    OR (order_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid()))
    OR (buyback_request_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.buyback_requests br WHERE br.id = buyback_request_id AND br.user_id = auth.uid()))
  );

CREATE POLICY "Staff manage payments"
  ON public.payments FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Users and staff view relevant shipments"
  ON public.shipments FOR SELECT
  USING (
    public.is_staff()
    OR (order_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid()))
    OR (buyback_request_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.buyback_requests br WHERE br.id = buyback_request_id AND br.user_id = auth.uid()))
  );

CREATE POLICY "Staff manage shipments"
  ON public.shipments FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Users view own refunds; staff views all"
  ON public.refunds FOR SELECT
  USING (requested_by = auth.uid() OR public.is_staff());

CREATE POLICY "Users request refund on own order"
  ON public.refunds FOR INSERT
  WITH CHECK (
    requested_by = auth.uid() AND
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
  );

CREATE POLICY "Only admins update refunds"
  ON public.refunds FOR UPDATE
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Users view own refund items; staff views all"
  ON public.refund_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.refunds r
      WHERE r.id = refund_id AND (r.requested_by = auth.uid() OR public.is_staff())
    )
  );

CREATE POLICY "Users view own order status history; staff views all"
  ON public.order_status_history FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.is_staff())
    )
  );

-- ============================================================================
-- 7. PART REQUESTS, PARTNERS, CONTACT MESSAGES & NOTIFICATIONS
-- ============================================================================

CREATE POLICY "Users view own part requests; staff views all"
  ON public.part_requests FOR SELECT
  USING (user_id = auth.uid() OR public.is_staff());

CREATE POLICY "Anyone authenticated or public route creates part requests"
  ON public.part_requests FOR INSERT
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());

CREATE POLICY "Staff manage part requests"
  ON public.part_requests FOR UPDATE
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Users view own partner applications; staff views all"
  ON public.partner_applications FOR SELECT
  USING (user_id = auth.uid() OR public.is_staff());

CREATE POLICY "Public submit partner applications"
  ON public.partner_applications FOR INSERT
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());

CREATE POLICY "Staff manage partner applications"
  ON public.partner_applications FOR UPDATE
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Public submit contact messages"
  ON public.contact_messages FOR INSERT
  WITH CHECK (TRUE);

CREATE POLICY "Staff view and manage contact messages"
  ON public.contact_messages FOR SELECT
  USING (public.is_staff());

CREATE POLICY "Staff update contact messages"
  ON public.contact_messages FOR UPDATE
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Users read and mark own notifications"
  ON public.notifications FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users update own notifications"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- 8. STORAGE BUCKETS & POLICIES (Supabase Storage)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('product-images', 'product-images', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('buyback-photos', 'buyback-photos', FALSE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('inspection-evidence', 'inspection-evidence', FALSE, 8388608, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- Product images: public read, staff write
CREATE POLICY "Public view product images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'product-images');

CREATE POLICY "Staff upload product images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'product-images' AND public.is_staff());

CREATE POLICY "Staff delete product images"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'product-images' AND public.is_staff());

-- Buyback photos: private bucket scoped to user folder (<user_id>/...) or staff
CREATE POLICY "Users read own buyback photos or staff reads all"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'buyback-photos'
    AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_staff())
  );

CREATE POLICY "Users upload own buyback photos"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'buyback-photos'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Inspection evidence: strictly staff only
CREATE POLICY "Staff only inspection evidence"
  ON storage.objects FOR ALL
  USING (bucket_id = 'inspection-evidence' AND public.is_staff())
  WITH CHECK (bucket_id = 'inspection-evidence' AND public.is_staff());
