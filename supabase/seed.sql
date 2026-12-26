-- RePart BD — Development Seed Data (Safe, realistic Bangladeshi electronics catalog & CMS defaults)
-- Do not seed fake customer passwords or fabricated reviews.

INSERT INTO public.device_categories (name, slug, description, icon_name, sort_order) VALUES
  ('Smartphones', 'smartphones', 'Damaged, locked-out, or unused Android and iOS handsets with recoverable displays, batteries, cameras, and boards.', 'smartphone', 1),
  ('Laptops', 'laptops', 'Old or faulty notebooks for RAM, NVMe/SATA storage, cooling fans, keyboards, hinges, and LCD panel recovery.', 'laptop', 2),
  ('Monitors & Displays', 'monitors-displays', 'Desktop monitors with broken panels or power-board faults for T-Con, power supply, and stand recovery.', 'monitor', 3),
  ('Desktop PCs & Components', 'desktop-pcs', 'Power supplies, motherboards, GPUs, heatsinks, and cooling units.', 'cpu', 4),
  ('Networking & Routers', 'networking-routers', 'Wi-Fi routers, ONUs, switches, and power adapters.', 'wifi', 5),
  ('Printers & Peripherals', 'printers-peripherals', 'Laser/inkjet printers, scanners, mechanical keyboards, and UPS units.', 'printer', 6)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.product_categories (name, slug, description, sort_order, is_featured) VALUES
  ('Laptop Memory (RAM)', 'laptop-ram', 'DDR3, DDR4, and DDR5 SO-DIMM modules tested with MemTest86.', 1, TRUE),
  ('Storage Drives (SSD / HDD)', 'storage-drives', 'SATA and NVMe SSDs with recorded SMART health metrics.', 2, TRUE),
  ('Displays & Touch Panels', 'displays-panels', 'Original pulled laptop LCDs and smartphone display assemblies.', 3, TRUE),
  ('Batteries & Power Adapters', 'batteries-adapters', 'OEM laptop chargers, power boards, and tested battery packs.', 4, TRUE),
  ('Cooling Fans & Heatsinks', 'cooling-heatsinks', 'Pulled OEM laptop blowers, copper heatpipes, and desktop fans.', 5, FALSE),
  ('Donor Boards & ICs', 'donor-boards', 'Faulty logic boards and power ICs clearly marked for micro-soldering technicians.', 6, TRUE)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.brands (name, slug) VALUES
  ('Dell', 'dell'),
  ('HP', 'hp'),
  ('Lenovo', 'lenovo'),
  ('Samsung', 'samsung'),
  ('Xiaomi', 'xiaomi'),
  ('Asus', 'asus'),
  ('TP-Link', 'tp-link'),
  ('Kingston', 'kingston')
ON CONFLICT (slug) DO NOTHING;

-- Sample Products (explicitly transparent about Grade A-E and test_status)
INSERT INTO public.products (
  sku, slug, name, category_id, brand_id, price_bdt, stock_qty, min_stock_threshold,
  condition_grade, test_status, test_notes, known_defects, warranty_days, return_eligible,
  compatibility_uncertain, short_description, description, status, is_featured
)
SELECT
  'RPB-RAM-001',
  'samsung-8gb-ddr4-3200-sodimm',
  'Samsung 8GB DDR4-3200 SO-DIMM Laptop RAM (Pulled OEM)',
  (SELECT id FROM public.product_categories WHERE slug = 'laptop-ram'),
  (SELECT id FROM public.brands WHERE slug = 'samsung'),
  1650.00, 12, 3,
  'A', 'tested_working',
  'Passed 2 full passes of MemTest86 v10 with 0 errors on test bench Lenovo ThinkPad T14 Gen 2.',
  '',
  7, TRUE, FALSE,
  'Original OEM pulled 8GB DDR4 3200MHz laptop memory stick.',
  'Recovered from a corporate laptop with a cracked chassis. Contacts cleaned with isopropyl alcohol and verified at full 3200 MT/s dual-channel stability.',
  'published', TRUE
WHERE NOT EXISTS (SELECT 1 FROM public.products WHERE sku = 'RPB-RAM-001');

INSERT INTO public.products (
  sku, slug, name, category_id, brand_id, price_bdt, stock_qty, min_stock_threshold,
  condition_grade, test_status, test_notes, known_defects, warranty_days, return_eligible,
  compatibility_uncertain, short_description, description, status, is_featured
)
SELECT
  'RPB-SSD-002',
  'kingston-256gb-nvme-m2-ssd',
  'Kingston 256GB M.2 2280 NVMe PCIe Gen3 SSD',
  (SELECT id FROM public.product_categories WHERE slug = 'storage-drives'),
  (SELECT id FROM public.brands WHERE slug = 'kingston'),
  2100.00, 6, 2,
  'A', 'tested_working',
  'SMART health 94%, 14 TBW recorded, CrystalDiskMark sequential read 2100 MB/s. Securely wiped before listing.',
  '',
  7, TRUE, FALSE,
  'Tested NVMe SSD with 94% remaining SMART health.',
  'Pulled from an office Dell Latitude 5420. Securely erased using NVMe format; partition table clean and ready for OS installation.',
  'published', TRUE
WHERE NOT EXISTS (SELECT 1 FROM public.products WHERE sku = 'RPB-SSD-002');

INSERT INTO public.products (
  sku, slug, name, category_id, brand_id, price_bdt, stock_qty, min_stock_threshold,
  condition_grade, test_status, test_notes, known_defects, warranty_days, return_eligible,
  compatibility_uncertain, short_description, description, status, is_featured
)
SELECT
  'RPB-LCD-003',
  'dell-latitude-5400-14-fhd-ips-panel',
  'Dell Latitude 5400 14.0" FHD IPS 30-Pin Display Panel',
  (SELECT id FROM public.product_categories WHERE slug = 'displays-panels'),
  (SELECT id FROM public.brands WHERE slug = 'dell'),
  3400.00, 3, 1,
  'B', 'tested_working',
  'Backlight, 1920x1080 resolution, eDP 30-pin connector, and color uniformity verified on test laptop.',
  'One minor 4mm hairline surface scuff near bottom-left bezel; invisible during normal bright usage.',
  5, TRUE, TRUE,
  'Pulled 14-inch matte IPS panel with one minor cosmetic scuff.',
  'Verify your laptop uses a non-touch 30-pin eDP bottom-right connector before ordering. Compatibility varies across sub-revisions.',
  'published', TRUE
WHERE NOT EXISTS (SELECT 1 FROM public.products WHERE sku = 'RPB-LCD-003');

INSERT INTO public.products (
  sku, slug, name, category_id, brand_id, price_bdt, stock_qty, min_stock_threshold,
  condition_grade, test_status, test_notes, known_defects, warranty_days, return_eligible,
  compatibility_uncertain, short_description, description, status, is_featured
)
SELECT
  'RPB-PWR-004',
  'lenovo-65w-usb-c-oem-adapter',
  'Lenovo 65W USB-C Original Laptop Charger Adapter',
  (SELECT id FROM public.product_categories WHERE slug = 'batteries-adapters'),
  (SELECT id FROM public.brands WHERE slug = 'lenovo'),
  1350.00, 9, 3,
  'A', 'tested_working',
  'Load-tested across 5V/9V/15V/20V USB-PD profiles for 30 minutes under 65W dummy load.',
  '',
  7, TRUE, FALSE,
  'Original Lenovo USB-C PD charger without AC power cord (cloverleaf cable optional).',
  'Recovered from decommissioned office ThinkPads. Genuine Delta/Chicony OEM unit, not a third-party clone.',
  'published', TRUE
WHERE NOT EXISTS (SELECT 1 FROM public.products WHERE sku = 'RPB-PWR-004');

INSERT INTO public.products (
  sku, slug, name, category_id, brand_id, price_bdt, stock_qty, min_stock_threshold,
  condition_grade, test_status, test_notes, known_defects, warranty_days, return_eligible,
  compatibility_uncertain, short_description, description, status, is_featured
)
SELECT
  'RPB-FAN-005',
  'hp-elitebook-840-g6-cooling-fan',
  'HP EliteBook 840 G5/G6 OEM CPU Cooling Fan',
  (SELECT id FROM public.product_categories WHERE slug = 'cooling-heatsinks'),
  (SELECT id FROM public.brands WHERE slug = 'hp'),
  850.00, 4, 2,
  'C', 'untested',
  'Visual inspection complete; blades spin freely without bearing rattle. Electrical PWM tachometer test not yet performed.',
  'Sold explicitly untested (Grade C) with 3-day DOA exchange eligibility.',
  3, TRUE, TRUE,
  'Untested OEM cooling fan assembly — sold transparently as Grade C.',
  'Pulled cleanly from an HP EliteBook 840 G6 with motherboard failure. Compare screw mounting ears and 4-pin connector orientation before purchase.',
  'published', FALSE
WHERE NOT EXISTS (SELECT 1 FROM public.products WHERE sku = 'RPB-FAN-005');

INSERT INTO public.products (
  sku, slug, name, category_id, brand_id, price_bdt, stock_qty, min_stock_threshold,
  condition_grade, test_status, test_notes, known_defects, warranty_days, return_eligible,
  compatibility_uncertain, short_description, description, status, is_featured
)
SELECT
  'RPB-DNR-006',
  'xiaomi-redmi-note-10-pro-donor-board',
  'Xiaomi Redmi Note 10 Pro Faulty Donor Motherboard (No Power)',
  (SELECT id FROM public.product_categories WHERE slug = 'donor-boards'),
  (SELECT id FROM public.brands WHERE slug = 'xiaomi'),
  950.00, 2, 1,
  'D', 'failed_donor',
  'Bench power supply shows 0.42A primary short before boot. PMIC, audio IC, connectors, and RF shields intact.',
  'Does not power on. Sold strictly as a Grade D donor board for micro-soldering parts harvesting; no warranty or returns.',
  0, FALSE, FALSE,
  'Grade D donor board for repair technicians and micro-soldering labs.',
  'Intended strictly for repair shops harvesting connectors, SMD passives, PMICs, or FPC sockets. Previously erased/unusable storage.',
  'published', TRUE
WHERE NOT EXISTS (SELECT 1 FROM public.products WHERE sku = 'RPB-DNR-006');

-- Compatibility entries
INSERT INTO public.product_compatibility (product_id, brand_name, model_name, notes)
SELECT p.id, 'Dell', 'Latitude 5400 / 5410', '30-pin eDP non-touch variant'
FROM public.products p
WHERE p.sku = 'RPB-LCD-003'
  AND NOT EXISTS (SELECT 1 FROM public.product_compatibility pc WHERE pc.product_id = p.id);

-- FAQs
INSERT INTO public.faqs (category, question, answer, sort_order) VALUES
  ('Selling Devices', 'How does RePart BD decide the buyback price for my broken device?', 'We issue a preliminary estimate based on the model, condition, and faults you submit. After receiving your device at our Dhaka hub and completing a physical inspection, we send a final offer explaining any adjustments. You decide whether to accept or reject.', 1),
  ('Selling Devices', 'What happens if I reject the final buyback offer?', 'If you reject the final offer, we do not process or harvest your device. Return shipping is handled strictly according to the return-shipping policy you reviewed and accepted before shipping.', 2),
  ('Privacy & Safety', 'Do I need to share my device password or PIN?', 'No. Never submit passwords, PINs, or banking credentials. Before sending a device, remove SIM cards and SD cards, back up your files, and factory-reset the device if it still powers on.', 3),
  ('Buying Parts', 'Are all spare parts tested before listing?', 'No—and we never claim they are. Every listing displays both a Condition Grade (A to E) and an explicit Test Status (Tested Working, Partially Tested, Untested, Faulty/Donor, or Recycling Only) along with technician test notes.', 4),
  ('Orders & Delivery', 'What payment methods are currently supported?', 'RePart BD supports Cash on Delivery (COD) and manually verified bKash, Nagad, or bank transfer references. Automated online payment gateways are not active in this version.', 5)
ON CONFLICT DO NOTHING;

-- Site Settings (CMS)
INSERT INTO public.site_settings (key, value) VALUES
  ('brand', '{
    "name": "RePart BD",
    "tagline": "Old Electronics. Useful Parts. Less Waste.",
    "supporting_message": "Give old electronics a second chance. Sell your unused or damaged devices and discover reusable spare parts for repair, maintenance, and refurbishment.",
    "support_email": "support@repartbd.example",
    "support_phone": "+880 1700-000000",
    "hub_address": "House 14, Road 6, Mirpur-10, Dhaka 1216, Bangladesh",
    "operating_hours": "Saturday – Thursday, 10:00 AM – 7:00 PM BST"
  }'::jsonb),
  ('shipping_rules', '{
    "dhaka_flat_bdt": 70,
    "outside_dhaka_flat_bdt": 130,
    "free_shipping_threshold_bdt": 5000,
    "policy_notes": "Delivery fees are calculated from verified database rules before checkout."
  }'::jsonb),
  ('payment_methods', '{
    "cash_on_delivery": true,
    "manual_bkash": true,
    "manual_nagad": true,
    "manual_bank_transfer": true
  }'::jsonb),
  ('condition_grades', '{
    "A": {"label": "Grade A — Tested Working", "description": "Tested and working under the recorded test procedure."},
    "B": {"label": "Grade B — Working with Disclosed Defect", "description": "Working, but with a clearly documented cosmetic or minor issue."},
    "C": {"label": "Grade C — Untested", "description": "Not fully tested; sold explicitly as untested."},
    "D": {"label": "Grade D — Faulty / Donor", "description": "Not suitable for normal working-part resale; suitable for disclosed donor harvesting."},
    "E": {"label": "Grade E — Recycling Only", "description": "Not for ordinary resale; requires appropriate recycling or handling."}
  }'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Editable CMS Content Pages
INSERT INTO public.content_pages (slug, title, subtitle, body_markdown, seo_title, seo_description) VALUES
  ('about', 'About RePart BD', 'Extending hardware lifespans across Bangladesh through transparent component recovery.', 'RePart BD is an electronics recovery and spare-parts marketplace built for Bangladesh. Instead of letting broken laptops, phones, and monitors sit idle in drawers or end up in unsafe informal e-waste dumps, we evaluate damaged devices, transparently grade recoverable components, and supply repair technicians and everyday users with honest spare parts.', 'About Us | RePart BD', 'Learn how RePart BD recovers reusable electronic spare parts across Bangladesh.'),
  ('how-it-works', 'How RePart BD Works', 'Two transparent workflows: selling damaged devices and sourcing graded parts.', '### Selling Old or Damaged Electronics\n1. Submit your device details and photos.\n2. Receive an initial estimate (subject to inspection).\n3. Ship or drop off your device after reviewing return-shipping rules.\n4. Approve or reject the final post-inspection offer.\n\n### Buying Spare Parts\n1. Filter by category, brand, condition grade (A–E), and test status.\n2. Review technician notes and compatibility warnings.\n3. Order with Cash on Delivery or manual MFS verification.', 'How It Works | RePart BD', 'Step-by-step guide to selling damaged electronics and buying graded spare parts.'),
  ('privacy-policy', 'Privacy & Data Handling Policy', 'Minimal data collection and responsible electronics wipe practices.', 'RePart BD collects only the contact, delivery, and device metadata required to fulfill buyback requests and spare-part orders. We never ask for device passwords, PINs, OTPs, or banking credentials. Restricted device identifiers recorded during inspection are accessible only to authorized personnel.', 'Privacy Policy | RePart BD', 'How RePart BD protects customer privacy and handles used device data.'),
  ('terms', 'Terms of Service', 'Platform rules for sellers, buyers, and repair shop partners.', 'All buyback quotations begin as non-binding estimates until physical inspection at our facility. Final ownership transfers only after a customer explicitly accepts the final offer and payment is processed. Product grades and test statuses reflect actual inspection records.', 'Terms of Service | RePart BD', 'Terms governing RePart BD buyback and spare parts transactions.'),
  ('shipping-policy', 'Shipping & Collection Policy', 'Transparent delivery fees and buyback shipping responsibility.', 'Standard spare-part delivery is BDT 70 inside Dhaka and BDT 130 nationwide across Bangladesh (free over BDT 5,000). For buyback shipments, return shipping responsibility if a final offer is rejected is explicitly disclosed prior to dispatch and depends on whether the device matched its submitted description.', 'Shipping Policy | RePart BD', 'Delivery charges, courier timelines, and buyback shipping rules.'),
  ('return-refund-policy', 'Return & Refund Policy', 'Clear condition-based return eligibility and manual refund review.', 'Grade A and Grade B parts carry the stated testing window warranty unless noted otherwise. Grade D donor boards and Grade E recycling lots are non-returnable. Approved refunds are processed manually after inspection and never exceed the eligible paid item amount.', 'Return & Refund Policy | RePart BD', 'Eligibility, shipping responsibility, and refund process at RePart BD.')
ON CONFLICT (slug) DO NOTHING;
