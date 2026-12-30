import type { ProductSummary } from '@/types/domain';

export interface SubcategoryDef {
  slug: string;
  name: string;
  description: string;
  keywords: string[];
  /** Optional fallback when matching "Other" inside a category */
  isOther?: boolean;
}

export interface CategoryTaxonomyDef {
  slug: string;
  name: string;
  description: string;
  /** Keywords matched against real product_categories.name/slug or product name/description */
  categoryKeywords: string[];
  subcategories: SubcategoryDef[];
}

/**
 * Pure taxonomy mapping layer over existing public.product_categories & public.products.
 * Creates NO duplicate category tables/columns and NEVER fabricates products.
 */
export const CATEGORY_TAXONOMY: readonly CategoryTaxonomyDef[] = [
  {
    slug: 'mobile-phone-parts',
    name: 'Mobile Phone Parts',
    description:
      'Displays, batteries, motherboards, cameras, charging ports, speakers, and other recovered smartphone modules.',
    categoryKeywords: ['phone', 'mobile', 'smartphone', 'iphone', 'samsung', 'xiaomi', 'android'],
    subcategories: [
      {
        slug: 'displays',
        name: 'Displays',
        description: 'OEM OLED/LCD screens, touch digitizers, and frame assemblies.',
        keywords: ['display', 'screen', 'lcd', 'oled', 'amoled', 'digitizer', 'touch'],
      },
      {
        slug: 'batteries',
        name: 'Batteries',
        description: 'Tested replacement smartphone battery packs.',
        keywords: ['battery', 'batteries', 'cell'],
      },
      {
        slug: 'motherboards',
        name: 'Motherboards',
        description: 'Logic boards and donor mainboards for phone repair.',
        keywords: ['motherboard', 'logic board', 'mainboard', 'pcb', 'board'],
      },
      {
        slug: 'cameras',
        name: 'Cameras',
        description: 'Rear, ultrawide, telephoto, and front camera modules.',
        keywords: ['camera', 'lens', 'sensor'],
      },
      {
        slug: 'charging-ports',
        name: 'Charging Ports',
        description: 'USB-C, Lightning, micro-USB sub-boards and charging flex cables.',
        keywords: ['charging port', 'usb-c', 'usb c', 'lightning', 'sub-board', 'subboard', 'port', 'flex'],
      },
      {
        slug: 'speakers',
        name: 'Speakers',
        description: 'Earpiece speakers, loudspeakers, and ringer modules.',
        keywords: ['speaker', 'earpiece', 'ringer', 'buzzer'],
      },
      {
        slug: 'other',
        name: 'Other',
        description: 'Buttons, SIM trays, housings, vibration motors, and miscellaneous phone parts.',
        keywords: ['housing', 'tray', 'button', 'vibrat', 'antenna', 'other'],
        isOther: true,
      },
    ],
  },
  {
    slug: 'laptop-desktop',
    name: 'Laptop & Desktop',
    description:
      'RAM, SSD, HDD, motherboards, laptop displays, keyboards, chargers, and cooling fans for PCs and ultrabooks.',
    categoryKeywords: [
      'laptop',
      'desktop',
      'pc',
      'computer',
      'ram',
      'memory',
      'storage',
      'ssd',
      'hdd',
      'keyboard',
      'charger',
      'power',
      'cooling',
      'fan',
      'motherboard',
      'display',
    ],
    subcategories: [
      {
        slug: 'ram',
        name: 'RAM',
        description: 'DDR3, DDR4, DDR5 SO-DIMM and desktop memory modules.',
        keywords: ['ram', 'ddr3', 'ddr4', 'ddr5', 'dimm', 'sodimm', 'so-dimm', 'memory'],
      },
      {
        slug: 'ssd',
        name: 'SSD',
        description: 'NVMe M.2 and 2.5-inch SATA solid-state drives.',
        keywords: ['ssd', 'nvme', 'm.2', 'solid state', 'solid-state'],
      },
      {
        slug: 'hdd',
        name: 'HDD',
        description: '2.5-inch laptop and 3.5-inch desktop hard disk drives.',
        keywords: ['hdd', 'hard drive', 'hard disk', 'sata hdd'],
      },
      {
        slug: 'motherboards',
        name: 'Motherboards',
        description: 'Laptop system boards, desktop motherboards, and donor boards.',
        keywords: ['motherboard', 'mainboard', 'system board', 'logic board', 'donor board'],
      },
      {
        slug: 'laptop-displays',
        name: 'Laptop Displays',
        description: 'eDP/LVDS laptop LCD and IPS panels with connector notes.',
        keywords: ['display', 'panel', 'screen', 'lcd', 'ips', 'edp', 'lvds'],
      },
      {
        slug: 'keyboards',
        name: 'Keyboards',
        description: 'Replacement laptop keyboard assemblies and palmrest units.',
        keywords: ['keyboard', 'palmrest', 'keycap'],
      },
      {
        slug: 'chargers',
        name: 'Chargers',
        description: 'OEM AC adapters, barrel/USB-C laptop chargers, and power supplies.',
        keywords: ['charger', 'adapter', 'ac adapter', 'psu', 'power supply', 'brick'],
      },
      {
        slug: 'cooling-fans',
        name: 'Cooling Fans',
        description: 'CPU/GPU blowers, heatsink assemblies, and case cooling fans.',
        keywords: ['fan', 'cooling', 'heatsink', 'cooler', 'thermal'],
      },
    ],
  },
  {
    slug: 'tv-monitor',
    name: 'TV & Monitor',
    description:
      'LED panels, power boards, main boards, display components, and related monitor/TV spare parts.',
    categoryKeywords: ['tv', 'television', 'monitor', 'panel', 'backlight', 't-con', 'tcon'],
    subcategories: [
      {
        slug: 'led-panels',
        name: 'LED Panels',
        description: 'Replacement LED/LCD monitor and television display panels.',
        keywords: ['led panel', 'lcd panel', 'panel', 'backlight', 'strip'],
      },
      {
        slug: 'power-boards',
        name: 'Power Boards',
        description: 'TV and monitor SMPS power supply boards.',
        keywords: ['power board', 'smps', 'power supply', 'psu'],
      },
      {
        slug: 'main-boards',
        name: 'Main Boards',
        description: 'TV logic/main boards, HDMI controller boards, and scalar boards.',
        keywords: ['main board', 'mainboard', 'logic board', 'scalar', 'motherboard'],
      },
      {
        slug: 'display-components',
        name: 'Display Components',
        description: 'T-CON boards, LVDS ribbons, stands, and inverter assemblies.',
        keywords: ['t-con', 'tcon', 'lvds', 'inverter', 'ribbon', 'stand'],
      },
      {
        slug: 'other',
        name: 'Other',
        description: 'IR sensors, speakers, buttons, and miscellaneous TV/monitor parts.',
        keywords: ['remote', 'sensor', 'speaker', 'bezel', 'other'],
        isOther: true,
      },
    ],
  },
  {
    slug: 'home-appliance',
    name: 'Home Appliance',
    description: 'Recovered spare parts for refrigerators, washing machines, and household appliances.',
    categoryKeywords: ['appliance', 'refrigerator', 'fridge', 'washing', 'washer', 'ac', 'air conditioner'],
    subcategories: [
      {
        slug: 'refrigerator',
        name: 'Refrigerator',
        description: 'Control PCBs, thermostats, relays, fans, and sensors for refrigerators.',
        keywords: ['refrigerator', 'fridge', 'compressor', 'thermostat', 'defrost'],
      },
      {
        slug: 'washing-machine',
        name: 'Washing Machine',
        description: 'Drain pumps, inlet valves, motors, control boards, and door locks.',
        keywords: ['washing', 'washer', 'drain pump', 'inlet valve', 'door lock'],
      },
      {
        slug: 'other',
        name: 'Other',
        description: 'Microwave, fan, UPS, and other household appliance components.',
        keywords: ['microwave', 'ups', 'inverter', 'appliance', 'other'],
        isOther: true,
      },
    ],
  },
  {
    slug: 'other-electronics',
    name: 'Other Electronics',
    description: 'Networking hardware, audio modules, cables/connectors, and general electronics parts.',
    categoryKeywords: ['network', 'router', 'audio', 'cable', 'connector', 'other', 'misc', 'general'],
    subcategories: [
      {
        slug: 'networking',
        name: 'Networking',
        description: 'Routers, switches, PoE injectors, antennas, and Wi-Fi cards.',
        keywords: ['network', 'router', 'wifi', 'wi-fi', 'switch', 'ethernet', 'antenna', 'poe'],
      },
      {
        slug: 'audio',
        name: 'Audio',
        description: 'Amplifiers, DACs, speakers, microphones, and audio jack modules.',
        keywords: ['audio', 'speaker', 'amp', 'amplifier', 'mic', 'microphone', 'dac', 'sound'],
      },
      {
        slug: 'cables-connectors',
        name: 'Cables/Connectors',
        description: 'OEM power leads, flex ribbons, HDMI/DisplayPort, and board connectors.',
        keywords: ['cable', 'connector', 'adapter', 'hdmi', 'displayport', 'wire', 'cord', 'plug'],
      },
      {
        slug: 'other',
        name: 'Other',
        description: 'Miscellaneous verified electronic components and accessories.',
        keywords: ['other', 'misc'],
        isOther: true,
      },
    ],
  },
];

export function findCategoryTaxonomy(slug: string): CategoryTaxonomyDef | null {
  return CATEGORY_TAXONOMY.find((c) => c.slug === slug) ?? null;
}

export function findSubcategoryTaxonomy(
  categorySlug: string,
  subcategorySlug: string
): { category: CategoryTaxonomyDef; subcategory: SubcategoryDef } | null {
  const category = findCategoryTaxonomy(categorySlug);
  if (!category) return null;
  const subcategory = category.subcategories.find((s) => s.slug === subcategorySlug);
  if (!subcategory) return null;
  return { category, subcategory };
}

function productHaystack(product: ProductSummary): string {
  return [
    product.name,
    product.sku,
    product.categoryName,
    product.categorySlug,
    product.brandName ?? '',
    product.shortDescription,
  ]
    .join(' ')
    .toLowerCase();
}

export function productMatchesCategory(
  product: ProductSummary,
  category: CategoryTaxonomyDef
): boolean {
  const catText = `${product.categorySlug} ${product.categoryName}`.toLowerCase();
  const fullText = productHaystack(product);

  // Direct slug match when database uses matching category slugs
  if (product.categorySlug === category.slug) return true;

  // For Laptop & Desktop, exclude explicitly mobile/TV/appliance items
  if (category.slug === 'laptop-desktop') {
    if (/\b(phone|mobile|smartphone|iphone|refrigerator|washing machine|tv)\b/.test(catText)) {
      return false;
    }
  }

  return category.categoryKeywords.some((kw) => catText.includes(kw) || fullText.includes(kw));
}

export function productMatchesSubcategory(
  product: ProductSummary,
  category: CategoryTaxonomyDef,
  subcategory: SubcategoryDef
): boolean {
  if (!productMatchesCategory(product, category)) return false;
  const hay = productHaystack(product);

  if (subcategory.isOther) {
    const matchedSpecific = category.subcategories
      .filter((s) => !s.isOther)
      .some((s) => s.keywords.some((kw) => hay.includes(kw)));
    return !matchedSpecific;
  }

  return subcategory.keywords.some((kw) => hay.includes(kw));
}

export function filterProductsByTaxonomy(
  products: ProductSummary[],
  category: CategoryTaxonomyDef,
  subcategory?: SubcategoryDef
): ProductSummary[] {
  if (subcategory) {
    return products.filter((p) => productMatchesSubcategory(p, category, subcategory));
  }
  return products.filter((p) => productMatchesCategory(p, category));
}
