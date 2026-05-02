export interface AnalysisExclusionState {
  ignoredProducts: string[];
  ignoredKeywordsByProduct: Record<string, string[]>;
}

export const createEmptyAnalysisExclusionState = (): AnalysisExclusionState => ({
  ignoredProducts: [],
  ignoredKeywordsByProduct: {},
});
