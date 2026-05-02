/**
 * Lexicon Factory Utilities
 * Helper functions to create and initialize lexicon structures
 */

import {
  SharedLexicon,
  ProductLexicon,
  LexiconState,
  LexiconItem,
} from '../types/lexicon';

export const ALUMINUM_JACKETING_PRODUCT = 'aluminum jacketing';
export const ROCKWOOL_PRODUCT = 'rockwool';
export const FIBERGLASS_PRODUCT = 'fiberglass';

const ROCKWOOL_PRESET: Record<keyof ProductLexicon, string[]> = {
  core: [
    'rockwool',
    'rock wool',
    'mineral wool',
    'stone wool',
    'rock fiber',
    'basalt wool',
    'rock wool insulation',
    'rockwool insulation',
    'rockwool board',
    'rock wool board',
    'rockwool blanket',
    'rock wool blanket',
    'rockwool pipe section',
    'rock wool pipe section',
    'mineral wool board',
    'mineral wool blanket',
    'mineral wool pipe insulation',
  ],
  standards: [
    'astm',
    'en',
    'iso',
    'fire class',
    'fire resistance',
    'non combustible',
    'acoustic rating',
    'thermal insulation standard',
  ],
  applications: [
    'pipe insulation',
    'duct insulation',
    'duct wrap',
    'hvac insulation',
    'wall insulation',
    'roof insulation',
    'facade insulation',
    'curtain wall insulation',
    'partition insulation',
    'ceiling insulation',
    'floor insulation',
    'boiler insulation',
    'furnace insulation',
    'kiln insulation',
    'equipment insulation',
    'industrial insulation',
    'marine insulation',
    'firestop insulation',
  ],
  specs: [
    'density',
    'thermal conductivity',
    'compressive strength',
    'water repellent',
    'hydrophobic',
    'melting point',
    'fire rating',
    'acoustic insulation',
    'sound absorption',
    'foil faced rockwool',
    'wire mesh rockwool blanket',
    'rockwool slab',
    'rockwool roll',
    'high density rockwool board',
  ],
};

const FIBERGLASS_PRESET: Record<keyof ProductLexicon, string[]> = {
  core: [
    'fiberglass',
    'fibreglass',
    'glass wool',
    'glass fiber',
    'glass fibre',
    'fiberglass insulation',
    'glass wool insulation',
    'fiberglass blanket',
    'fiberglass batt',
    'fiberglass roll',
    'glass wool blanket',
    'glass wool board',
    'fiberglass board',
    'fiberglass pipe insulation',
    'glass wool pipe insulation',
  ],
  standards: [
    'astm',
    'en',
    'iso',
    'fire class',
    'thermal insulation standard',
    'acoustic insulation standard',
    'low thermal conductivity',
  ],
  applications: [
    'pipe insulation',
    'duct insulation',
    'duct wrap',
    'hvac insulation',
    'roof insulation',
    'wall insulation',
    'ceiling insulation',
    'attic insulation',
    'metal building insulation',
    'equipment insulation',
    'industrial insulation',
    'commercial insulation',
    'acoustic insulation',
    'air conditioning insulation',
  ],
  specs: [
    'density',
    'thermal conductivity',
    'r value',
    'nrc',
    'fire rating',
    'sound absorption',
    'foil faced fiberglass',
    'fsk faced insulation',
    'kraft faced fiberglass',
    'unfaced fiberglass',
    'water repellent',
    'lightweight insulation',
    'glass wool roll',
    'glass wool batt',
  ],
};

const ALUMINUM_JACKETING_PRESET: Record<keyof ProductLexicon, string[]> = {
  core: [
    'aluminum jacketing',
    'aluminium jacketing',
    'metal jacketing',
    'aluminum metal jacketing',
    'insulation jacketing',
    'aluminum insulation jacketing',
    'aluminium insulation jacketing',
    'aluminum roll jacketing',
    'metal roll jacketing',
    'aluminum cut and roll jacketing',
    'aluminum roll jacketing with polyfilm moisture barrier',
    'aluminum jacket',
    'aluminium jacket',
  ],
  standards: [
    'cui prevention',
    'corrosion under insulation',
    'moisture barrier',
    'drainage performance',
    'damage resistance',
    'uv protection',
    'corrosion protection',
  ],
  applications: [
    'pipe insulation jacketing',
    'aluminum jacket for pipe insulation',
    'aluminum jacket pipe insulation',
    'aluminum insulation jacket for pipe',
    'metal jacketing for pipe insulation',
    'metal pipe jacketing',
    'pipe insulation cladding',
    'aluminum cladding for pipe insulation',
    'aluminium cladding for pipe insulation',
    'aluminum duct jacketing',
    'ductwork aluminum jacket',
    'insulation cladding',
    'insulation cladding material',
  ],
  specs: [
    'aluminum embossed sheet',
    'embossed aluminum',
    'embossed sheet metal',
    'stucco embossed aluminum sheets',
    'stucco embossed aluminum jacketing',
    'stucco embossed aluminum jacket',
    'embossed aluminum insulation jacketing',
    'aluminum stucco embossed sheet',
    'aluminum stucco embossed',
    'polyfilm moisture barrier',
    'pfmb',
    'aluminum insulation jacket thickness',
    'insulation cladding thickness',
    'aluminium cladding sheet specification for insulation',
    'aluminium cladding sheet for insulation',
    'z-lock aluminum jacket',
    '016 aluminum jacketing',
    'aluminum jacket size chart',
    'aluminum jacketing size chart',
    'aluminum jacket data sheet',
    'stucco aluminium cladding data sheet',
    'metal jacketing chart',
  ],
};

const normalizeProductKey = (product: string): string =>
  product.trim().toLowerCase().replace(/\s+/g, ' ');

const createItems = (labels: string[]): LexiconItem[] =>
  labels.map((label) => createLexiconItem(label, { score: 0 }));

const mergeLexiconItems = (existing: LexiconItem[], defaults: LexiconItem[]): LexiconItem[] => {
  const merged = [...existing];
  const existingLabels = new Set(
    existing.map((item) => item.label.trim().toLowerCase())
  );

  defaults.forEach((item) => {
    const normalized = item.label.trim().toLowerCase();
    if (!existingLabels.has(normalized)) {
      merged.push(item);
      existingLabels.add(normalized);
    }
  });

  return merged;
};

/**
 * Create an empty shared lexicon template
 */
export const createEmptySharedLexicon = (): SharedLexicon => ({
  intent: [],
  standards: [],
  applications: [],
  specs: [],
});

/**
 * Create an empty product lexicon template
 */
export const createEmptyProductLexicon = (): ProductLexicon => ({
  core: [],
  standards: [],
  applications: [],
  specs: [],
});

export const createDefaultProductLexicon = (product: string): ProductLexicon => {
  const normalizedProduct = normalizeProductKey(product);

  if (normalizedProduct === ROCKWOOL_PRODUCT || normalizedProduct === 'rock wool') {
    return {
      core: createItems(ROCKWOOL_PRESET.core),
      standards: createItems(ROCKWOOL_PRESET.standards),
      applications: createItems(ROCKWOOL_PRESET.applications),
      specs: createItems(ROCKWOOL_PRESET.specs),
    };
  }

  if (normalizedProduct === FIBERGLASS_PRODUCT || normalizedProduct === 'glass wool') {
    return {
      core: createItems(FIBERGLASS_PRESET.core),
      standards: createItems(FIBERGLASS_PRESET.standards),
      applications: createItems(FIBERGLASS_PRESET.applications),
      specs: createItems(FIBERGLASS_PRESET.specs),
    };
  }

  if (normalizedProduct !== ALUMINUM_JACKETING_PRODUCT) {
    return createEmptyProductLexicon();
  }

  return {
    core: createItems(ALUMINUM_JACKETING_PRESET.core),
    standards: createItems(ALUMINUM_JACKETING_PRESET.standards),
    applications: createItems(ALUMINUM_JACKETING_PRESET.applications),
    specs: createItems(ALUMINUM_JACKETING_PRESET.specs),
  };
};

/**
 * Create initial lexicon state with default products
 */
export const createInitialLexiconState = (
  defaultProducts: string[] = ['rockwool', 'fiberglass']
): LexiconState => {
  const state: LexiconState = {
    shared: createEmptySharedLexicon(),
    products: {},
  };

  defaultProducts.forEach((product) => {
    state.products[product] = createDefaultProductLexicon(product);
  });

  return state;
};

export const hydrateLexiconState = (
  state: LexiconState,
  defaultProducts: string[] = [],
  includeMissingProducts: boolean = true
): LexiconState => {
  const productNames = Array.from(new Set([
    ...Object.keys(state.products),
    ...(includeMissingProducts ? defaultProducts : []),
  ]));

  const products = productNames.reduce<LexiconState['products']>((acc, product) => {
    const existing = state.products[product] || createEmptyProductLexicon();
    const defaults = createDefaultProductLexicon(product);

    acc[product] = {
      core: mergeLexiconItems(existing.core || [], defaults.core),
      standards: mergeLexiconItems(existing.standards || [], defaults.standards),
      applications: mergeLexiconItems(existing.applications || [], defaults.applications),
      specs: mergeLexiconItems(existing.specs || [], defaults.specs),
    };

    return acc;
  }, {});

  return {
    ...state,
    products,
  };
};

export const seedProductDefaults = (
  state: LexiconState,
  products: string[]
): LexiconState => {
  const nextProducts = { ...state.products };

  products.forEach((product) => {
    if (!(product in nextProducts)) {
      return;
    }

    const defaults = createDefaultProductLexicon(product);
    nextProducts[product] = {
      core: mergeLexiconItems(nextProducts[product].core, defaults.core),
      standards: mergeLexiconItems(nextProducts[product].standards, defaults.standards),
      applications: mergeLexiconItems(
        nextProducts[product].applications,
        defaults.applications
      ),
      specs: mergeLexiconItems(nextProducts[product].specs, defaults.specs),
    };
  });

  return {
    ...state,
    products: nextProducts,
  };
};

/**
 * Generate a unique ID for lexicon items
 */
export const generateItemId = (prefix: string = 'item'): string => {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * Create a new lexicon item with defaults
 */
export const createLexiconItem = (
  label: string,
  options?: Partial<LexiconItem>
): LexiconItem => ({
  id: options?.id || generateItemId(),
  label,
  description: options?.description,
  score: options?.score ?? 0,
  metadata: options?.metadata ? { ...options.metadata } : undefined,
});

/**
 * Clone a lexicon item
 */
export const cloneLexiconItem = (item: LexiconItem): LexiconItem => ({
  ...item,
  id: generateItemId(),
  metadata: item.metadata ? { ...item.metadata } : undefined,
});

/**
 * Merge items from shared lexicon into product lexicon
 * Returns product items while preserving product-specific data
 */
export const mergeSharedItemsIntoProduct = (
  productItems: LexiconItem[],
  sharedItems: LexiconItem[]
): LexiconItem[] => {
  const productMap = new Map(productItems.map((item) => [item.label, item]));
  const merged: LexiconItem[] = [];

  // Add all shared items, but override with product-specific versions if available
  sharedItems.forEach((sharedItem) => {
    const productItem = productMap.get(sharedItem.label);
    if (productItem) {
      merged.push(productItem);
      productMap.delete(sharedItem.label);
    } else {
      merged.push(cloneLexiconItem(sharedItem));
    }
  });

  // Add any product-specific items not in shared
  productMap.forEach((item) => {
    merged.push(item);
  });

  return merged;
};

/**
 * Validate if a product exists in the lexicon state
 */
export const productExists = (state: LexiconState, productName: string): boolean => {
  return productName in state.products;
};

/**
 * Get all available product names
 */
export const getAvailableProducts = (state: LexiconState): string[] => {
  return Object.keys(state.products);
};
