export type AppRole = 'customer' | 'technician' | 'admin';

export type ConditionGrade = 'A' | 'B' | 'C' | 'D' | 'E';

export type TestStatus =
  | 'tested_working'
  | 'partially_tested'
  | 'untested'
  | 'failed_donor'
  | 'recycling_only';

export type ProductStatus = 'draft' | 'published' | 'archived';

export type BuybackStatus =
  | 'submitted'
  | 'under_review'
  | 'initial_quoted'
  | 'awaiting_shipment'
  | 'in_transit_to_hub'
  | 'received'
  | 'inspecting'
  | 'final_offered'
  | 'offer_accepted'
  | 'offer_rejected'
  | 'payment_processing'
  | 'paid'
  | 'return_in_progress'
  | 'returned'
  | 'recovered'
  | 'closed'
  | 'cancelled';

export type OrderStatus =
  | 'pending_confirmation'
  | 'confirmed'
  | 'processing'
  | 'ready_for_delivery'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'return_requested'
  | 'returned'
  | 'refund_pending'
  | 'refunded';

export type RefundStatus =
  | 'requested'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'return_in_progress'
  | 'refund_processing'
  | 'refunded'
  | 'closed';

export type PaymentMethod =
  | 'cash_on_delivery'
  | 'manual_bkash'
  | 'manual_nagad'
  | 'manual_bank_transfer'
  | 'cash_pickup';

export type ShippingResponsibility = 'business' | 'customer' | 'shared';

export interface ProductCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  isFeatured: boolean;
}

export interface ProductSummary {
  id: string;
  sku: string;
  slug: string;
  name: string;
  categoryName: string;
  categorySlug: string;
  brandName: string | null;
  brandSlug?: string | null;
  priceBdt: number;
  stockQty: number;
  minStockThreshold?: number;
  conditionGrade: ConditionGrade;
  testStatus: TestStatus;
  testNotes: string;
  knownDefects: string;
  warrantyDays: number;
  returnEligible: boolean;
  compatibilityUncertain: boolean;
  shortDescription: string;
  isFeatured: boolean;
  isRecentDrop?: boolean;
  publishedAt?: string | null;
  modelName?: string;
  productType?: string;
  primaryImageUrl: string | null;
  createdAt?: string;
}

export interface ProductImageItem {
  id: string;
  url: string;
  altText: string;
  isPrimary: boolean;
}

export interface ProductCompatibilityItem {
  id: string;
  brandName: string;
  modelName: string;
  notes: string;
}

export interface ProductDetail extends ProductSummary {
  description: string;
  shippingInfo: string;
  specifications?: Record<string, string>;
  features?: string;
  additionalNotes?: string;
  images: ProductImageItem[];
  compatibility: ProductCompatibilityItem[];
}

export interface BrandSummary {
  name: string;
  slug: string;
}

export interface ProfileSummary {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  preferredLocale: 'en' | 'bn';
  accountStatus: 'active' | 'suspended';
  createdAt: string;
}

export interface BuybackListRow {
  id: string;
  referenceCode: string;
  brandName: string;
  modelName: string;
  conditionSummary: string;
  expectedPriceBdt: number | null;
  status: BuybackStatus;
  contactName: string;
  contactPhone: string;
  powersOn: boolean;
  createdAt: string;
  latestOfferBdt: number | null;
  latestOfferStage: string | null;
  latestOfferStatus: string | null;
}

export interface FaqEntry {
  id: string;
  category: string;
  question: string;
  answer: string;
  sortOrder: number;
}

export interface BrandSettings {
  name: string;
  tagline: string;
  supportingMessage: string;
  supportEmail: string;
  supportPhone: string;
  hubAddress: string;
  operatingHours: string;
}

export interface ShippingRules {
  dhakaFlatBdt: number;
  outsideDhakaFlatBdt: number;
  freeShippingThresholdBdt: number;
}
