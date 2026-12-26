-- RePart BD — Initial PostgreSQL Schema Migration (Week 1 Foundation)
-- Covers identity/roles, catalog, buyback workflow, recovery, orders, refunds, CMS, and audit logs.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. ENUMS & DOMAIN TYPES
-- ============================================================================

CREATE TYPE public.app_role AS ENUM ('customer', 'technician', 'admin');

CREATE TYPE public.condition_grade AS ENUM ('A', 'B', 'C', 'D', 'E');

CREATE TYPE public.test_status AS ENUM (
  'tested_working',
  'partially_tested',
  'untested',
  'failed_donor',
  'recycling_only'
);

CREATE TYPE public.product_status AS ENUM ('draft', 'published', 'archived');

CREATE TYPE public.buyback_status AS ENUM (
  'submitted',
  'under_review',
  'initial_quoted',
  'awaiting_shipment',
  'in_transit_to_hub',
  'received',
  'inspecting',
  'final_offered',
  'offer_accepted',
  'offer_rejected',
  'payment_processing',
  'paid',
  'return_in_progress',
  'returned',
  'recovered',
  'closed',
  'cancelled'
);

CREATE TYPE public.quotation_stage AS ENUM ('initial', 'final');
CREATE TYPE public.quotation_status AS ENUM ('pending', 'accepted', 'rejected', 'expired', 'superseded');
CREATE TYPE public.pickup_preference AS ENUM ('pickup', 'dropoff', 'courier');

CREATE TYPE public.order_status AS ENUM (
  'pending_confirmation',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'return_requested',
  'returned',
  'refund_pending',
  'refunded'
);

CREATE TYPE public.payment_method AS ENUM (
  'cash_on_delivery',
  'manual_bkash',
  'manual_nagad',
  'manual_bank_transfer',
  'cash_pickup'
);

CREATE TYPE public.payment_status AS ENUM ('pending', 'processing', 'paid', 'failed', 'cancelled');

CREATE TYPE public.shipping_responsibility AS ENUM ('business', 'customer', 'shared');

CREATE TYPE public.refund_status AS ENUM (
  'requested',
  'under_review',
  'approved',
  'rejected',
  'return_in_progress',
  'refund_processing',
  'refunded',
  'closed'
);

CREATE TYPE public.inventory_movement_type AS ENUM (
  'recovery_in',
  'manual_adjustment',
  'order_deduction',
  'order_restore',
  'return_restock',
  'damaged_writeoff'
);

-- ============================================================================
-- 2. UTILITY FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 3. IDENTITY, ROLES & ADDRESSES
-- ============================================================================

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT,
  email TEXT,
  preferred_locale TEXT NOT NULL DEFAULT 'en' CHECK (preferred_locale IN ('en', 'bn')),
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'customer',
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role)
);

CREATE TABLE public.addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home',
  recipient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  division TEXT NOT NULL,
  district TEXT NOT NULL,
  area TEXT NOT NULL,
  street_address TEXT NOT NULL,
  postal_code TEXT,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-create profile and default 'customer' role upon Supabase Auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'customer')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 4. TAXONOMY: DEVICE CATEGORIES, BRANDS & MODELS
-- ============================================================================

CREATE TABLE public.device_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  icon_name TEXT NOT NULL DEFAULT 'cpu',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.brands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.device_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.device_categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  model_code TEXT,
  release_year INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (brand_id, name)
);

-- ============================================================================
-- 5. BUYBACK WORKFLOW & RECOVERY
-- ============================================================================

CREATE TABLE public.buyback_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  category_id UUID NOT NULL REFERENCES public.device_categories(id),
  brand_id UUID REFERENCES public.brands(id) ON DELETE SET NULL,
  brand_name TEXT NOT NULL,
  model_name TEXT NOT NULL,
  approximate_age TEXT,
  condition_summary TEXT NOT NULL,
  fault_description TEXT NOT NULL,
  powers_on BOOLEAN NOT NULL DEFAULT FALSE,
  missing_parts TEXT,
  expected_price_bdt NUMERIC(12, 2) CHECK (expected_price_bdt IS NULL OR expected_price_bdt >= 0),
  pickup_preference public.pickup_preference NOT NULL DEFAULT 'pickup',
  contact_name TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  contact_email TEXT,
  collection_address TEXT NOT NULL,
  ownership_confirmed BOOLEAN NOT NULL DEFAULT FALSE CHECK (ownership_confirmed = TRUE),
  policy_accepted BOOLEAN NOT NULL DEFAULT FALSE CHECK (policy_accepted = TRUE),
  data_wipe_acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  tracking_token_hash TEXT,
  status public.buyback_status NOT NULL DEFAULT 'submitted',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.buyback_request_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buyback_request_id UUID NOT NULL REFERENCES public.buyback_requests(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  caption TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.quotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buyback_request_id UUID NOT NULL REFERENCES public.buyback_requests(id) ON DELETE CASCADE,
  stage public.quotation_stage NOT NULL,
  offered_amount_bdt NUMERIC(12, 2) NOT NULL CHECK (offered_amount_bdt >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'BDT',
  quotation_notes TEXT NOT NULL DEFAULT '',
  change_explanation TEXT,
  inspection_summary TEXT,
  shipping_responsibility public.shipping_responsibility NOT NULL DEFAULT 'business',
  valid_until TIMESTAMPTZ,
  status public.quotation_status NOT NULL DEFAULT 'pending',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.quotation_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id UUID NOT NULL UNIQUE REFERENCES public.quotations(id) ON DELETE CASCADE,
  buyback_request_id UUID NOT NULL REFERENCES public.buyback_requests(id) ON DELETE CASCADE,
  decision TEXT NOT NULL CHECK (decision IN ('accepted', 'rejected')),
  decided_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  rejection_reason TEXT,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.buyback_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buyback_request_id UUID NOT NULL REFERENCES public.buyback_requests(id) ON DELETE CASCADE,
  from_status public.buyback_status,
  to_status public.buyback_status NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.device_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buyback_request_id UUID NOT NULL UNIQUE REFERENCES public.buyback_requests(id) ON DELETE CASCADE,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  receipt_method public.pickup_preference NOT NULL,
  courier_or_collector TEXT,
  tracking_reference TEXT,
  package_condition TEXT NOT NULL DEFAULT 'Intact',
  received_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Strictly admin/technician-only inspection records (protects serial/IMEI and internal verification)
CREATE TABLE public.device_inspections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buyback_request_id UUID NOT NULL UNIQUE REFERENCES public.buyback_requests(id) ON DELETE CASCADE,
  inspector_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  inspected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  received_condition TEXT NOT NULL,
  physical_damage TEXT NOT NULL DEFAULT '',
  power_status TEXT NOT NULL,
  functional_test_results TEXT NOT NULL DEFAULT '',
  missing_components TEXT NOT NULL DEFAULT '',
  restricted_device_identifier TEXT,
  ownership_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ownership_verification_notes TEXT NOT NULL DEFAULT '',
  battery_safety_ok BOOLEAN NOT NULL DEFAULT TRUE,
  estimated_salvage_notes TEXT NOT NULL DEFAULT '',
  inspection_notes TEXT NOT NULL DEFAULT '',
  evidence_paths JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.recovery_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buyback_request_id UUID NOT NULL UNIQUE REFERENCES public.buyback_requests(id) ON DELETE RESTRICT,
  inspector_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  recovery_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  acquisition_cost_bdt NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (acquisition_cost_bdt >= 0),
  recovery_labor_cost_bdt NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (recovery_labor_cost_bdt >= 0),
  purchase_verified BOOLEAN NOT NULL DEFAULT FALSE CHECK (purchase_verified = TRUE),
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 6. PRODUCT CATALOG & INVENTORY
-- ============================================================================

CREATE TABLE public.product_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category_id UUID NOT NULL REFERENCES public.product_categories(id),
  brand_id UUID REFERENCES public.brands(id) ON DELETE SET NULL,
  price_bdt NUMERIC(12, 2) NOT NULL CHECK (price_bdt >= 0),
  stock_qty INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  reserved_qty INTEGER NOT NULL DEFAULT 0 CHECK (reserved_qty >= 0),
  min_stock_threshold INTEGER NOT NULL DEFAULT 2 CHECK (min_stock_threshold >= 0),
  condition_grade public.condition_grade NOT NULL DEFAULT 'C',
  test_status public.test_status NOT NULL DEFAULT 'untested',
  test_notes TEXT NOT NULL DEFAULT '',
  known_defects TEXT NOT NULL DEFAULT '',
  warranty_days INTEGER NOT NULL DEFAULT 0 CHECK (warranty_days >= 0),
  return_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  compatibility_uncertain BOOLEAN NOT NULL DEFAULT FALSE,
  short_description TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  shipping_info TEXT NOT NULL DEFAULT 'Standard courier delivery across Bangladesh (2-5 business days).',
  status public.product_status NOT NULL DEFAULT 'draft',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  source_buyback_id UUID REFERENCES public.buyback_requests(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.recovered_components (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recovery_record_id UUID NOT NULL REFERENCES public.recovery_records(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  component_name TEXT NOT NULL,
  category_id UUID REFERENCES public.product_categories(id) ON DELETE SET NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  condition_grade public.condition_grade NOT NULL,
  test_status public.test_status NOT NULL,
  test_notes TEXT NOT NULL DEFAULT '',
  allocated_cost_bdt NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (allocated_cost_bdt >= 0),
  added_to_inventory BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.product_compatibility (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  brand_name TEXT NOT NULL,
  model_name TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE public.inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  movement_type public.inventory_movement_type NOT NULL,
  quantity_delta INTEGER NOT NULL,
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  unit_cost_bdt NUMERIC(12, 2),
  source_buyback_id UUID REFERENCES public.buyback_requests(id) ON DELETE SET NULL,
  reference_id UUID,
  reason TEXT NOT NULL DEFAULT '',
  performed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 7. PART REQUESTS & REPAIR SHOP PARTNERSHIPS
-- ============================================================================

CREATE TABLE public.part_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  part_name TEXT NOT NULL,
  category_name TEXT NOT NULL,
  brand_model TEXT NOT NULL,
  specification TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  max_budget_bdt NUMERIC(12, 2) CHECK (max_budget_bdt IS NULL OR max_budget_bdt >= 0),
  notes TEXT NOT NULL DEFAULT '',
  contact_name TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  contact_email TEXT,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (
    status IN ('submitted', 'reviewing', 'sourcing', 'quoted', 'fulfilled', 'unavailable', 'closed')
  ),
  admin_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.partner_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  business_name TEXT NOT NULL,
  contact_person TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  location TEXT NOT NULL,
  repair_categories TEXT[] NOT NULL DEFAULT '{}',
  estimated_monthly_demand TEXT NOT NULL DEFAULT '',
  additional_info TEXT NOT NULL DEFAULT '',
  contact_consent BOOLEAN NOT NULL DEFAULT FALSE CHECK (contact_consent = TRUE),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'under_review', 'approved', 'rejected')),
  admin_notes TEXT NOT NULL DEFAULT '',
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 8. CARTS, ORDERS, PAYMENTS, SHIPMENTS & REFUNDS
-- ============================================================================

CREATE TABLE public.carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (cart_id, product_id)
);

CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT,
  shipping_address_snapshot JSONB NOT NULL,
  delivery_method TEXT NOT NULL DEFAULT 'standard_courier',
  delivery_instructions TEXT NOT NULL DEFAULT '',
  subtotal_bdt NUMERIC(12, 2) NOT NULL CHECK (subtotal_bdt >= 0),
  delivery_fee_bdt NUMERIC(12, 2) NOT NULL CHECK (delivery_fee_bdt >= 0),
  total_bdt NUMERIC(12, 2) NOT NULL CHECK (total_bdt >= 0),
  actual_shipping_cost_bdt NUMERIC(12, 2) CHECK (actual_shipping_cost_bdt IS NULL OR actual_shipping_cost_bdt >= 0),
  status public.order_status NOT NULL DEFAULT 'pending_confirmation',
  policy_accepted BOOLEAN NOT NULL DEFAULT FALSE CHECK (policy_accepted = TRUE),
  policy_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  sku_snapshot TEXT NOT NULL,
  name_snapshot TEXT NOT NULL,
  condition_grade_snapshot public.condition_grade NOT NULL,
  test_status_snapshot public.test_status NOT NULL,
  unit_price_bdt NUMERIC(12, 2) NOT NULL CHECK (unit_price_bdt >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total_bdt NUMERIC(12, 2) NOT NULL CHECK (line_total_bdt >= 0)
);

CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payable_type TEXT NOT NULL CHECK (payable_type IN ('order', 'buyback')),
  order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
  buyback_request_id UUID REFERENCES public.buyback_requests(id) ON DELETE CASCADE,
  payment_method public.payment_method NOT NULL,
  amount_bdt NUMERIC(12, 2) NOT NULL CHECK (amount_bdt >= 0),
  status public.payment_status NOT NULL DEFAULT 'pending',
  manual_reference TEXT,
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  paid_at TIMESTAMPTZ,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (payable_type = 'order' AND order_id IS NOT NULL AND buyback_request_id IS NULL) OR
    (payable_type = 'buyback' AND buyback_request_id IS NOT NULL AND order_id IS NULL)
  )
);

CREATE TABLE public.shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shippable_type TEXT NOT NULL CHECK (shippable_type IN ('order', 'buyback_inbound', 'buyback_return')),
  order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
  buyback_request_id UUID REFERENCES public.buyback_requests(id) ON DELETE CASCADE,
  courier_name TEXT NOT NULL DEFAULT '',
  tracking_number TEXT NOT NULL DEFAULT '',
  shipping_responsibility public.shipping_responsibility NOT NULL DEFAULT 'customer',
  charged_to_customer_bdt NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (charged_to_customer_bdt >= 0),
  actual_cost_bdt NUMERIC(12, 2) CHECK (actual_cost_bdt IS NULL OR actual_cost_bdt >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'packed', 'dispatched', 'in_transit', 'delivered', 'returned', 'failed')
  ),
  dispatched_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  notes TEXT NOT NULL DEFAULT '',
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  requested_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reason_category TEXT NOT NULL,
  customer_notes TEXT NOT NULL DEFAULT '',
  eligible_max_bdt NUMERIC(12, 2) NOT NULL CHECK (eligible_max_bdt >= 0),
  requested_amount_bdt NUMERIC(12, 2) NOT NULL CHECK (requested_amount_bdt >= 0 AND requested_amount_bdt <= eligible_max_bdt),
  approved_amount_bdt NUMERIC(12, 2) CHECK (approved_amount_bdt IS NULL OR (approved_amount_bdt >= 0 AND approved_amount_bdt <= eligible_max_bdt)),
  shipping_responsibility public.shipping_responsibility NOT NULL DEFAULT 'customer',
  return_shipping_cost_bdt NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (return_shipping_cost_bdt >= 0),
  return_tracking_number TEXT,
  status public.refund_status NOT NULL DEFAULT 'requested',
  admin_decision TEXT,
  admin_notes TEXT NOT NULL DEFAULT '',
  decided_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  decided_at TIMESTAMPTZ,
  refunded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.refund_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  refund_id UUID NOT NULL REFERENCES public.refunds(id) ON DELETE CASCADE,
  order_item_id UUID NOT NULL REFERENCES public.order_items(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity > 0)
);

CREATE TABLE public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  from_status public.order_status,
  to_status public.order_status NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 9. CMS, SUPPORT, NOTIFICATIONS & AUDIT LOGS
-- ============================================================================

CREATE TABLE public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'replied', 'archived')),
  admin_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.faqs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL DEFAULT 'General',
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.site_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.content_pages (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  body_markdown TEXT NOT NULL,
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  event_type TEXT NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  old_values JSONB,
  new_values JSONB,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 10. INDEXES & UPDATED_AT TRIGGERS
-- ============================================================================

CREATE INDEX idx_buyback_requests_user ON public.buyback_requests(user_id);
CREATE INDEX idx_buyback_requests_status ON public.buyback_requests(status);
CREATE INDEX idx_buyback_requests_created ON public.buyback_requests(created_at DESC);

CREATE INDEX idx_products_status_featured ON public.products(status, is_featured);
CREATE INDEX idx_products_category ON public.products(category_id);
CREATE INDEX idx_products_grade_test ON public.products(condition_grade, test_status);
CREATE INDEX idx_products_price ON public.products(price_bdt);

CREATE INDEX idx_orders_user ON public.orders(user_id);
CREATE INDEX idx_orders_status ON public.orders(status);
CREATE INDEX idx_orders_created ON public.orders(created_at DESC);

CREATE INDEX idx_inventory_movements_product ON public.inventory_movements(product_id, created_at DESC);
CREATE INDEX idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id, created_at DESC);

CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_addresses_updated BEFORE UPDATE ON public.addresses FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_device_categories_updated BEFORE UPDATE ON public.device_categories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_buyback_requests_updated BEFORE UPDATE ON public.buyback_requests FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_quotations_updated BEFORE UPDATE ON public.quotations FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_device_inspections_updated BEFORE UPDATE ON public.device_inspections FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_product_categories_updated BEFORE UPDATE ON public.product_categories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_products_updated BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_part_requests_updated BEFORE UPDATE ON public.part_requests FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_partner_applications_updated BEFORE UPDATE ON public.partner_applications FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_carts_updated BEFORE UPDATE ON public.carts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_cart_items_updated BEFORE UPDATE ON public.cart_items FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_orders_updated BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_payments_updated BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_shipments_updated BEFORE UPDATE ON public.shipments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_refunds_updated BEFORE UPDATE ON public.refunds FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_faqs_updated BEFORE UPDATE ON public.faqs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
