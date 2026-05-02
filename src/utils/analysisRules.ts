/**
 * Keyword Analysis Rules
 * Business rules and patterns for keyword evaluation
 */

/**
 * B2B intent keywords and patterns
 */
export const B2B_INTENT_PATTERNS = {
  high: [
    'specification',
    'performance',
    'installation',
    'compliance',
    'standard',
    'certification',
    'thermal',
    'fire',
    'acoustic',
    'industrial',
    'commercial',
    'construction',
    'building',
    'manufacturing',
    'supplier',
    'distributor',
    'bulk',
    'wholesale',
  ],
  medium: [
    'insulation',
    'pipe',
    'quality',
    'durability',
    'efficiency',
    'cost',
    'sustainability',
    'eco',
    'green',
    'rating',
    'test',
    'application',
  ],
  low: [
    'home',
    'residential',
    'retail',
    'consumer',
    'discount',
    'sale',
    'buy',
  ],
};

/**
 * Precision indicators (specificity of keyword)
 */
export const PRECISION_PATTERNS = {
  high: [
    // Technical specs
    /\d+[a-z%°]/, // Contains numbers with units
    /\b(kg|m3|w|kpa|mpa|db|°c)\b/i,
    // Standards
    /\b(iso|en|astm|bs|din)\b/i,
    // Compound technical terms
    /[-_](fiber|fibre|wool|board|blanket|roll)/i,
  ],
  medium: [
    // Application-specific
    /\b(pipe|furnace|pipeline|duct|boiler|equipment|engine|insulation)\b/i,
    // Material descriptions
    /\b(mineral|rock|synthetic|ceramic)\b/i,
  ],
  low: [
    // Generic terms
    /\b(material|product|good|thing|item|stuff)\b/i,
  ],
};

/**
 * Application scenario keywords
 */
export const SCENARIO_KEYWORDS = {
  industrial: [
    'pipe',
    'furnace',
    'boiler',
    'pipeline',
    'equipment',
    'machinery',
    'kiln',
    'reactor',
  ],
  construction: [
    'building',
    'wall',
    'roof',
    'attic',
    'crawl',
    'cavity',
    'facade',
  ],
  hvac: [
    'pipe insulation',
    'duct',
    'hvac',
    'air',
    'ventilation',
    'cooling',
    'heating',
    'thermal',
  ],
  marine: [
    'ship',
    'vessel',
    'marine',
    'offshore',
    'subsea',
  ],
  automotive: [
    'engine',
    'exhaust',
    'engine',
    'vehicle',
    'muffler',
  ],
};

/**
 * Compliance and spec keywords
 */
export const COMPLIANCE_KEYWORDS = {
  standards: [
    'iso',
    'en',
    'astm',
    'bs',
    'din',
    'jis',
    'nfpa',
  ],
  certifications: [
    'certified',
    'approved',
    'registered',
    'listed',
    'tested',
  ],
  specs: [
    'fire rating',
    'melting point',
    'density',
    'conductivity',
    'tensile',
    'compressive',
    'shear',
  ],
  compliance: [
    'usg',
    'rohs',
    'ce',
    'fda',
    'osha',
    'epa',
  ],
};

/**
 * Product-specific keywords
 */
export const PRODUCT_SPECIFIC = {
  rockwool: [
    'rockwool',
    'rock wool',
    'mineral wool',
    'rock fiber',
    'basalt',
    'stone',
  ],
  fiberglass: [
    'fiberglass',
    'fibre glass',
    'glass wool',
    'glass fiber',
    'gfr',
  ],
};

/**
 * High-value keywords (premium scoring)
 */
export const HIGH_VALUE_KEYWORDS = [
  'insulation',
  'pipe',
  'specification',
  'performance',
  'thermal',
  'fire',
  'acoustic',
  'industrial',
  'commercial',
  'compliance',
  'certification',
];

/**
 * Watch-list keywords (interesting but not immediately valuable)
 */
export const WATCH_LIST_KEYWORDS = [
  'emerging',
  'innovative',
  'advanced',
  'smart',
  'digital',
  'iot',
  'ai',
  'sustainable',
];

/**
 * Reject keywords (poor fit)
 */
export const REJECT_KEYWORDS = [
  'home depot',
  'lowes',
  'amazon',
  'cheapest',
  'discount',
  'free',
  'coupon',
  'diy',
  'hobby',
  'craft',
];

/**
 * Keyword categories
 */
export const KEYWORD_CATEGORIES = {
  b2b_specific: 'B2B Specific',
  technical: 'Technical',
  application: 'Application',
  compliance: 'Compliance',
  product: 'Product',
  market: 'Market',
  generic: 'Generic',
};

export const normalizeProductLookupKey = (product: string): string =>
  product.toLowerCase().replace(/[\s\-_]+/g, '');

export const getProductSpecificTerms = (product: string): string[] => {
  const normalizedKey = normalizeProductLookupKey(product);
  const matchedEntry = Object.entries(PRODUCT_SPECIFIC).find(
    ([key]) => normalizeProductLookupKey(key) === normalizedKey
  );

  const derivedTerms = [
    product.toLowerCase(),
    product.toLowerCase().replace(/-/g, ' '),
    product.toLowerCase().replace(/\s+/g, ''),
  ].filter((term, index, array) => term.length > 0 && array.indexOf(term) === index);

  return [...(matchedEntry?.[1] || []), ...derivedTerms].filter(
    (term, index, array) => array.indexOf(term) === index
  );
};
