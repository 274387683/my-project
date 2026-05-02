import { SeedExpansionProductConfig, SeedExpansionState } from '../types/seedExpansion';

const dedupeTerms = (terms: string[]): string[] =>
  terms.filter((term, index) => term.length > 0 && terms.indexOf(term) === index);

const normalizeProductKey = (product: string): string =>
  product.trim().toLowerCase().replace(/\s+/g, ' ');

export const createEmptySeedExpansionProduct = (): SeedExpansionProductConfig => ({
  seeds: [],
  intent: [],
  standards: [],
  applications: [],
  specs: [],
  exclusions: [],
});

export const createDefaultSeedExpansionProduct = (
  product: string
): SeedExpansionProductConfig => {
  const normalized = normalizeProductKey(product);

  if (
    normalized === 'rockwool' ||
    normalized === 'rock wool' ||
    normalized === '岩棉' ||
    normalized === '矿棉' ||
    normalized === '矿物棉'
  ) {
    return {
      seeds: [
        'rock wool',
        'rockwool',
        'stone wool',
        'mineral wool',
        'rock wool insulation',
        'rockwool insulation',
        'stone wool insulation',
        'mineral wool insulation',
        'rock wool board',
        'rockwool board',
        'mineral wool board',
        'rock wool insulation board',
        'rockwool insulation board',
        'mineral wool insulation board',
        'rock wool slab',
        'rockwool slab',
        'mineral wool slab',
        'rock wool blanket',
        'rockwool blanket',
        'mineral wool blanket',
      ],
      intent: [
        'supplier',
        'manufacturer',
        'factory',
        'exporter',
        'company',
        'brand',
        'wholesale',
        'bulk',
        'oem',
        'price',
        'cost',
        'for sale',
      ],
      standards: [
        'astm',
        'en',
        'iso',
        'fire class',
        'bs',
        'din',
        'ce',
        'ul',
        'class a',
        'non combustible',
        'fireproof',
        'acoustic rating',
      ],
      applications: [
        'pipe insulation',
        'duct insulation',
        'roof insulation',
        'facade insulation',
        'wall insulation',
        'external wall insulation',
        'cavity wall insulation',
        'curtain wall insulation',
        'sandwich panel insulation',
        'hvac insulation',
        'industrial insulation',
        'building insulation',
        'acoustic insulation',
        'soundproof insulation',
        'thermal insulation',
        'fire stopping',
      ],
      specs: [
        'density',
        'fire rating',
        'thermal conductivity',
        'foil faced',
        'faced',
        'unfaced',
        'board',
        'slab',
        'blanket',
        'panel',
        'rigid',
        'semi rigid',
        'water repellent',
        'high density',
        '100mm',
        '50mm',
      ],
      exclusions: ['diy', 'coupon', 'free', 'ammo'],
    };
  }

  if (
    normalized === 'fiberglass' ||
    normalized === 'glass wool' ||
    normalized === '玻璃棉' ||
    normalized === '玻纤' ||
    normalized === '玻璃纤维'
  ) {
    return {
      seeds: [
        'fiberglass',
        'glass wool',
        'glass fiber',
        'fiberglass insulation',
        'glass wool insulation',
        'glass fiber insulation',
        'fiberglass board',
        'glass wool board',
        'fiberglass blanket',
        'glass wool blanket',
        'fiberglass roll',
        'glass wool roll',
        'fiberglass duct wrap',
        'glass wool duct wrap',
      ],
      intent: [
        'supplier',
        'manufacturer',
        'factory',
        'exporter',
        'company',
        'wholesale',
        'bulk',
        'oem',
        'price',
        'cost',
        'for sale',
      ],
      standards: [
        'astm',
        'en',
        'iso',
        'fire class',
        'bs',
        'ce',
        'ul',
        'class 0',
        'class a',
        'non combustible',
        'acoustic rating',
      ],
      applications: [
        'pipe insulation',
        'duct insulation',
        'attic insulation',
        'hvac insulation',
        'wall insulation',
        'roof insulation',
        'metal building insulation',
        'acoustic insulation',
        'soundproof insulation',
        'thermal insulation',
        'duct wrap',
        'air conditioning insulation',
      ],
      specs: [
        'density',
        'r value',
        'thermal conductivity',
        'fsk faced',
        'foil faced',
        'kraft faced',
        'unfaced',
        'board',
        'blanket',
        'roll',
        'pipe section',
        '50mm',
        '100mm',
      ],
      exclusions: ['diy', 'coupon', 'free', 'ammo'],
    };
  }

  if (
    normalized === 'aluminum jacketing' ||
    normalized === 'aluminium jacketing' ||
    normalized === '铝皮' ||
    normalized === '铝护套' ||
    normalized === '铝板护皮'
  ) {
    return {
      seeds: [
        'aluminum jacketing',
        'aluminium jacketing',
        'metal jacketing',
        'aluminum insulation jacketing',
        'aluminium insulation jacketing',
        'insulation jacketing',
        'aluminum cladding',
        'aluminium cladding',
        'pipe jacketing',
        'aluminum roll jacketing',
      ],
      intent: [
        'supplier',
        'manufacturer',
        'factory',
        'exporter',
        'company',
        'wholesale',
        'bulk',
        'oem',
        'price',
        'cost',
        'for sale',
      ],
      standards: [
        'cui',
        'pfmb',
        'astm',
        'stucco embossed',
        'polykraft',
        'moisture barrier',
      ],
      applications: [
        'pipe insulation',
        'tank insulation',
        'equipment insulation',
        'vessel insulation',
        'industrial insulation',
        'outdoor insulation',
        'mechanical insulation',
        'pipeline insulation',
      ],
      specs: [
        'embossed',
        'polyfilm moisture barrier',
        'thickness',
        'z-lock',
        'smooth',
        'stucco embossed',
        'polykraft',
        'coil',
        'roll',
        '0.4mm',
        '0.5mm',
        '0.6mm',
      ],
      exclusions: ['ammo', 'car wrap', 'cheap', 'coupon'],
    };
  }

  return createEmptySeedExpansionProduct();
};

export const createInitialSeedExpansionState = (
  defaultProducts: string[] = []
): SeedExpansionState => ({
  products: defaultProducts.reduce<Record<string, SeedExpansionProductConfig>>((acc, product) => {
    acc[product] = createDefaultSeedExpansionProduct(product);
    return acc;
  }, {}),
});

export const hydrateSeedExpansionState = (
  state: SeedExpansionState,
  defaultProducts: string[] = []
): SeedExpansionState => {
  const productNames = dedupeTerms([...Object.keys(state.products), ...defaultProducts]);

  const products = productNames.reduce<Record<string, SeedExpansionProductConfig>>((acc, product) => {
    const existing = state.products[product] || createEmptySeedExpansionProduct();
    const defaults = createDefaultSeedExpansionProduct(product);

    acc[product] = {
      seeds: dedupeTerms([...existing.seeds, ...defaults.seeds]),
      intent: dedupeTerms([...existing.intent, ...defaults.intent]),
      standards: dedupeTerms([...existing.standards, ...defaults.standards]),
      applications: dedupeTerms([...existing.applications, ...defaults.applications]),
      specs: dedupeTerms([...existing.specs, ...defaults.specs]),
      exclusions: dedupeTerms([...existing.exclusions, ...defaults.exclusions]),
    };

    return acc;
  }, {});

  return {
    products,
  };
};
