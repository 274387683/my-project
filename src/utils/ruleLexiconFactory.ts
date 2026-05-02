import {
  ProductRuleLexicon,
  RuleLexiconState,
  SharedRuleLexicon,
} from '../types/ruleLexicon';

const dedupeTerms = (terms: string[]): string[] =>
  terms.filter((term, index) => term.length > 0 && terms.indexOf(term) === index);

export const createEmptySharedRuleLexicon = (): SharedRuleLexicon => ({
  watch: [],
  reject: [],
});

export const createEmptyProductRuleLexicon = (): ProductRuleLexicon => ({
});

export const createDefaultSharedRuleLexicon = (): SharedRuleLexicon => ({
  watch: ['installation', 'application', 'insulation'],
  reject: ['free', 'coupon', 'diy', 'craft', 'hobby'],
});

export const createDefaultProductRuleLexicon = (): ProductRuleLexicon =>
  createEmptyProductRuleLexicon();

export const createInitialRuleLexiconState = (
  defaultProducts: string[] = ['rockwool', 'fiberglass']
): RuleLexiconState => ({
  shared: createDefaultSharedRuleLexicon(),
  products: defaultProducts.reduce<Record<string, ProductRuleLexicon>>((acc, product) => {
    acc[product] = createDefaultProductRuleLexicon();
    return acc;
  }, {}),
});

export const hydrateRuleLexiconState = (
  state: RuleLexiconState,
  defaultProducts: string[] = []
): RuleLexiconState => {
  const defaultShared = createDefaultSharedRuleLexicon();
  const legacyShared = state.shared as SharedRuleLexicon & Record<string, string[] | undefined>;
  const shared = (Object.keys(defaultShared) as Array<keyof SharedRuleLexicon>).reduce(
    (acc, key) => {
      const currentValues = legacyShared[key] || [];
      acc[key] = dedupeTerms([...defaultShared[key], ...currentValues]);
      return acc;
    },
    {} as SharedRuleLexicon
  );

  const productNames = dedupeTerms([
    ...Object.keys(state.products),
    ...defaultProducts,
  ]);

  const products = productNames.reduce<Record<string, ProductRuleLexicon>>((acc, product) => {
    acc[product] = createDefaultProductRuleLexicon();
    return acc;
  }, {});

  return {
    shared,
    products,
  };
};
