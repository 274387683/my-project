import { appDataRepository } from './dataRepository';
import { AnalysisExclusionState, createEmptyAnalysisExclusionState } from '../types/analysisExclusions';
import { KeywordAnalysisResult } from '../types/keywordAnalysis';

export const normalizeAnalysisExclusionValue = (value: string) =>
  value.trim().toLowerCase().replace(/\s+/g, ' ');

const normalizeKeywordList = (keywords: string[]) =>
  Array.from(
    new Set(
      keywords
        .map((keyword) => normalizeAnalysisExclusionValue(keyword))
        .filter(Boolean)
    )
  );

export const loadAnalysisExclusions = (): AnalysisExclusionState =>
  appDataRepository.loadAnalysisExclusions() || createEmptyAnalysisExclusionState();

export const isIgnoredProduct = (product: string, state = loadAnalysisExclusions()) =>
  state.ignoredProducts.includes(normalizeAnalysisExclusionValue(product));

export const isIgnoredKeyword = (
  product: string,
  keyword: string,
  state = loadAnalysisExclusions()
) => {
  const productKey = normalizeAnalysisExclusionValue(product);
  const keywordKey = normalizeAnalysisExclusionValue(keyword);
  return (state.ignoredKeywordsByProduct[productKey] || []).includes(keywordKey);
};

export const filterIgnoredAnalysisResults = (
  results: KeywordAnalysisResult[],
  state = loadAnalysisExclusions()
) =>
  results.filter(
    (result) =>
      !isIgnoredProduct(result.product, state) &&
      !isIgnoredKeyword(result.product, result.keyword, state)
  );

export const saveAnalysisExclusions = (state: AnalysisExclusionState) => {
  appDataRepository.saveAnalysisExclusions({
    ignoredProducts: normalizeKeywordList(state.ignoredProducts),
    ignoredKeywordsByProduct: Object.fromEntries(
      Object.entries(state.ignoredKeywordsByProduct).map(([product, keywords]) => [
        normalizeAnalysisExclusionValue(product),
        normalizeKeywordList(keywords),
      ])
    ),
  });
};

export const addIgnoredKeywords = (product: string, keywords: string[]) => {
  const normalizedKeywords = normalizeKeywordList(keywords);
  if (normalizedKeywords.length === 0) {
    return loadAnalysisExclusions();
  }

  const current = loadAnalysisExclusions();
  const productKey = normalizeAnalysisExclusionValue(product);
  const existing = current.ignoredKeywordsByProduct[productKey] || [];

  const nextState: AnalysisExclusionState = {
    ...current,
    ignoredKeywordsByProduct: {
      ...current.ignoredKeywordsByProduct,
      [productKey]: normalizeKeywordList([...existing, ...normalizedKeywords]),
    },
  };

  saveAnalysisExclusions(nextState);
  return nextState;
};

export const addIgnoredProduct = (product: string) => {
  const productKey = normalizeAnalysisExclusionValue(product);
  const current = loadAnalysisExclusions();
  const nextState: AnalysisExclusionState = {
    ...current,
    ignoredProducts: normalizeKeywordList([...current.ignoredProducts, productKey]),
  };

  saveAnalysisExclusions(nextState);
  return nextState;
};
