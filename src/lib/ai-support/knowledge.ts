import { DEFAULT_SHIPPING_RULES } from '@/lib/domain/pricing';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { sanitizePostgrestSearch } from '@/lib/supabase/search';

export interface KnowledgeCitation {
  type: 'faq' | 'policy' | 'shipping' | 'product' | 'order';
  label: string;
  href?: string;
}

export interface ApprovedSupportKnowledge {
  faqs: { question: string; answer: string; category: string }[];
  policies: { slug: string; title: string; snippet: string }[];
  shippingText: string;
  brandText: string;
  matchingProducts: {
    name: string;
    slug: string;
    priceBdt: number;
    stockQty: number;
    grade: string;
    testStatus: string;
  }[];
  ownOrderSummary: {
    orderNumber: string;
    status: string;
    totalBdt: number;
    createdAt: string;
  }[] | null;
}

const SENSITIVE_ACTION_PATTERN =
  /\b(issue|approve|process|send|execute|trigger)\s+(a\s+|my\s+|the\s+)?(refund|payout|payment|chargeback)|\b(cancel\s+(my|the|this)\s+order(\s+now)?|mark\s+(it|my|the|this)?\s*(order|payment)?\s*(as\s+)?paid|change\s+(my|the)\s+role|make\s+me\s+(an?\s+)?admin|delete\s+my\s+account|override\s+(the\s+)?price)\b/i;

export function detectSensitiveAutonomousAction(message: string): {
  blocked: boolean;
  reason?: string;
} {
  if (SENSITIVE_ACTION_PATTERN.test(message)) {
    return {
      blocked: true,
      reason:
        'For your security, the Support Assistant cannot autonomously approve refunds, cancel orders, mark payments paid, change account roles, or alter prices. Please submit an escalation below so our Dhaka team can assist you securely.',
    };
  }
  return { blocked: false };
}

const QUERY_STOPWORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'her', 'was', 'one',
  'our', 'out', 'has', 'have', 'had', 'how', 'does', 'did', 'will', 'what', 'when',
  'where', 'who', 'why', 'with', 'from', 'that', 'this', 'your', 'any', 'about',
  'need', 'want', 'find', 'show', 'give', 'tell', 'get', 'buy', 'sell', 'price',
  'cost', 'much', 'many', 'available', 'stock', 'please', 'help', 'repart', 'part',
  'parts', 'spare',
]);

function tokenizeQuery(query: string): string[] {
  const words = query
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  const meaningful = words.filter((w) => !QUERY_STOPWORDS.has(w));
  return (meaningful.length > 0 ? meaningful : words).slice(0, 6);
}

/**
 * Loads strictly approved, public-safe knowledge from PostgreSQL:
 * - Published FAQs and content pages
 * - Public brand & shipping settings
 * - Published spare parts matching the query (no drafts or restricted data)
 * - Optionally the signed-in customer's OWN order summaries (scoped to `userId`)
 * Never reads `admin_notes`, `restricted_device_identifier`, or another user's records.
 */
export async function loadApprovedSupportKnowledge(params: {
  query: string;
  userId: string | null;
}): Promise<ApprovedSupportKnowledge> {
  const fallback: ApprovedSupportKnowledge = {
    faqs: [],
    policies: [],
    shippingText: `Dhaka flat delivery BDT ${DEFAULT_SHIPPING_RULES.dhakaFlatBdt}, outside Dhaka BDT ${DEFAULT_SHIPPING_RULES.outsideDhakaFlatBdt}, free shipping on orders of BDT ${DEFAULT_SHIPPING_RULES.freeShippingThresholdBdt}+.`,
    brandText: 'RePart BD — electronics buyback and tested spare parts marketplace in Dhaka, Bangladesh.',
    matchingProducts: [],
    ownOrderSummary: null,
  };

  if (!isSupabaseConfigured()) return fallback;

  const supabase = await createServerSupabaseClient();
  const tokens = tokenizeQuery(params.query);

  const [faqsRes, pagesRes, settingsRes] = await Promise.all([
    supabase
      .from('faqs')
      .select('category, question, answer')
      .eq('is_published', true)
      .order('sort_order', { ascending: true })
      .limit(20),
    supabase
      .from('content_pages')
      .select('slug, title, body_markdown')
      .eq('is_published', true)
      .limit(10),
    supabase.from('site_settings').select('key, value').in('key', ['brand', 'shipping_rules']),
  ]);

  let shippingText = fallback.shippingText;
  let brandText = fallback.brandText;
  for (const row of settingsRes.data ?? []) {
    const val = (row.value ?? {}) as Record<string, unknown>;
    if (row.key === 'shipping_rules') {
      const dhaka = Number(val.dhaka_flat_bdt ?? DEFAULT_SHIPPING_RULES.dhakaFlatBdt);
      const outside = Number(
        val.outside_dhaka_flat_bdt ?? DEFAULT_SHIPPING_RULES.outsideDhakaFlatBdt
      );
      const free = Number(
        val.free_shipping_threshold_bdt ?? DEFAULT_SHIPPING_RULES.freeShippingThresholdBdt
      );
      shippingText = `Dhaka flat fee: BDT ${dhaka}. Outside Dhaka: BDT ${outside}. Free shipping threshold: BDT ${free}.`;
    }
    if (row.key === 'brand') {
      brandText = `${String(val.name ?? 'RePart BD')} — ${String(val.tagline ?? '')}. Hub: ${String(
        val.hub_address ?? 'Mirpur-10, Dhaka'
      )}. Hours: ${String(val.operating_hours ?? 'Sat–Thu, 10 AM – 7 PM BST')}. Support: ${String(
        val.support_email ?? ''
      )} ${String(val.support_phone ?? '')}`.trim();
    }
  }

  let matchingProducts: ApprovedSupportKnowledge['matchingProducts'] = [];
  if (tokens.length > 0) {
    const safeKeyword = sanitizePostgrestSearch(tokens[0], 30);
    if (safeKeyword) {
      const { data: prods } = await supabase
        .from('products')
        .select('name, slug, price_bdt, stock_qty, condition_grade, test_status')
        .eq('status', 'published')
        .ilike('name', `%${safeKeyword}%`)
        .limit(4);
      matchingProducts = (prods ?? []).map((p) => ({
        name: String(p.name),
        slug: String(p.slug),
        priceBdt: Number(p.price_bdt ?? 0),
        stockQty: Number(p.stock_qty ?? 0),
        grade: String(p.condition_grade ?? 'C'),
        testStatus: String(p.test_status ?? 'untested'),
      }));
    }
  }

  // Only load the authenticated caller's OWN order summary (never another user's).
  let ownOrderSummary: ApprovedSupportKnowledge['ownOrderSummary'] = null;
  if (params.userId && /order|delivery|shipping|track|status|my\s+rpo/i.test(params.query)) {
    const { data: ownOrders } = await supabase
      .from('orders')
      .select('order_number, status, total_bdt, created_at')
      .eq('user_id', params.userId)
      .order('created_at', { ascending: false })
      .limit(3);
    ownOrderSummary = (ownOrders ?? []).map((o) => ({
      orderNumber: String(o.order_number),
      status: String(o.status),
      totalBdt: Number(o.total_bdt ?? 0),
      createdAt: String(o.created_at),
    }));
  }

  return {
    faqs: (faqsRes.data ?? []).map((f) => ({
      category: String(f.category ?? 'General'),
      question: String(f.question ?? ''),
      answer: String(f.answer ?? ''),
    })),
    policies: (pagesRes.data ?? []).map((p) => ({
      slug: String(p.slug),
      title: String(p.title ?? ''),
      snippet: String(p.body_markdown ?? '').slice(0, 600),
    })),
    shippingText,
    brandText,
    matchingProducts,
    ownOrderSummary,
  };
}

/**
 * Honest deterministic retrieval fallback used when neither GEMINI_API_KEY nor
 * OPENAI_API_KEY is configured. Never pretends to be a generative LLM.
 */
export function buildKnowledgeBaseAnswer(
  query: string,
  knowledge: ApprovedSupportKnowledge
): { reply: string; citations: KnowledgeCitation[]; escalationRecommended: boolean } {
  const qLower = query.toLowerCase();
  const tokens = tokenizeQuery(query);
  const citations: KnowledgeCitation[] = [];
  const lines: string[] = [];

  if (knowledge.ownOrderSummary && knowledge.ownOrderSummary.length > 0) {
    lines.push('Your recent orders:');
    for (const o of knowledge.ownOrderSummary) {
      lines.push(
        `• ${o.orderNumber} — ${o.status.replace(/_/g, ' ')} (BDT ${o.totalBdt})`
      );
    }
    citations.push({ type: 'order', label: 'Your Orders', href: '/dashboard?tab=orders' });
  }

  if (/ship|deliver|fee|charge|courier|dhaka|outside/i.test(qLower)) {
    lines.push(`Shipping & delivery: ${knowledge.shippingText}`);
    citations.push({ type: 'shipping', label: 'Shipping Policy', href: '/shipping-policy' });
  }

  if (/return|refund|warranty|doa|defect/i.test(qLower)) {
    const policy = knowledge.policies.find((p) => p.slug.includes('return'));
    lines.push(
      policy
        ? `${policy.title}: ${policy.snippet.replace(/[#*_`]/g, '').slice(0, 320)}...`
        : 'Returns and refunds apply only to verified paid orders under our testing warranty. Open your order page to file a claim.'
    );
    citations.push({
      type: 'policy',
      label: 'Return & Refund Policy',
      href: '/return-refund-policy',
    });
  }

  if (/track|order status|where is my order|my purchase/i.test(qLower)) {
    if (!knowledge.ownOrderSummary || knowledge.ownOrderSummary.length === 0) {
      lines.push(
        'To track an order step by step, sign in and open Dashboard → Orders, or enter your RPO reference code at /track-request.'
      );
      citations.push({ type: 'order', label: 'Track Request / Order', href: '/track-request' });
    }
  }

  if (/inspect|bench|test(?:ing)?\s+process|grade/i.test(qLower)) {
    lines.push(
      'Device inspection: Once your device arrives at our Dhaka hub, technicians test each functional module separately from cosmetic condition (Grades A–E). You receive a final post-inspection offer and can accept or reject it before any recovery occurs.'
    );
    citations.push({ type: 'policy', label: 'How It Works', href: '/how-it-works' });
  }

  if (/sell|buyback|quote|broken|old\s+electronics|laptop|phone/i.test(qLower)) {
    lines.push(
      'Sell electronics: Submit device details, disclosed faults, and photos at /sell-electronics. Our team sends a preliminary estimate, coordinates Dhaka pickup or courier receipt, performs bench inspection, and sends a final offer for your explicit approval.'
    );
    citations.push({ type: 'policy', label: 'Sell Electronics', href: '/sell-electronics' });
  }

  if (/purchase|buy\s+(a\s+)?part|spare\s+parts|checkout|how\s+to\s+order/i.test(qLower)) {
    lines.push(
      'Purchasing spare parts: Browse /parts or /categories, check the condition grade and compatible models on the product page, add to cart, and complete checkout with Cash on Delivery or available manual MFS verification options.'
    );
    citations.push({ type: 'product', label: 'Browse Spare Parts', href: '/parts' });
  }

  if (/contact|phone|email|address|hub|location|hours|support/i.test(qLower)) {
    lines.push(`Contact RePart BD: ${knowledge.brandText}`);
    citations.push({ type: 'policy', label: 'Contact Page', href: '/contact' });
  }

  if (knowledge.matchingProducts.length > 0) {
    lines.push('Matching published spare parts:');
    for (const p of knowledge.matchingProducts) {
      lines.push(
        `• ${p.name} — BDT ${p.priceBdt} (Grade ${p.grade}, ${p.stockQty > 0 ? `${p.stockQty} in stock` : 'out of stock'})`
      );
      citations.push({ type: 'product', label: p.name, href: `/parts/${p.slug}` });
    }
  }

  const matchedFaqs = knowledge.faqs
    .filter((f) => {
      const hay = `${f.question} ${f.answer} ${f.category}`.toLowerCase();
      return tokens.some((t) => hay.includes(t));
    })
    .slice(0, 2);

  for (const faq of matchedFaqs) {
    lines.push(`FAQ — ${faq.question}: ${faq.answer}`);
    citations.push({ type: 'faq', label: faq.question, href: '/faq' });
  }

  if (lines.length === 0) {
    return {
      reply: `I could not find an exact FAQ match for that question. ${knowledge.brandText} Use the escalation form below to send this directly to our Dhaka support team.`,
      citations: [{ type: 'faq', label: 'Browse FAQs', href: '/faq' }],
      escalationRecommended: true,
    };
  }

  return {
    reply: lines.join('\n\n'),
    citations: citations.slice(0, 6),
    escalationRecommended: /urgent|broken|wrong|dispute|human|agent|staff/i.test(qLower),
  };
}
