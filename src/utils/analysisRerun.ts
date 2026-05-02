/**
 * Analysis Re-run Utilities
 * Functions for re-running keyword analysis with updated lexicon
 */

import { KeywordAnalysisResult } from '../types/keywordAnalysis';
import { KeywordAnalysisInput, SharedLexicon, ProductLexicon } from '../types/keywordAnalysis';
import { RuleLexiconState } from '../types/ruleLexicon';
import { analyzeKeyword } from './keywordAnalyzer';

/**
 * Re-run analysis on existing results with current lexicon
 * Preserves: workspace, source, createdAt timestamp
 * Recomputes: bizScore, productMatch, fitTag, lexiconRecommendation, reason, shortReason
 */
export const rerunAnalysis = (
  result: KeywordAnalysisResult,
  sharedLexicon: SharedLexicon,
  productLexicon: ProductLexicon,
  ruleLexicon?: RuleLexiconState
): KeywordAnalysisResult => {
  // Create input for re-analysis
  const input: KeywordAnalysisInput = {
    keyword: result.keyword,
    product: result.product,
    searchVolume: result.searchVolume ?? null,
    searchVolumeLabel: result.searchVolumeLabel ?? null,
    searchVolumeState: result.searchVolumeState ?? 'pending',
    competitionLabel: result.competitionLabel ?? null,
    cpcLabel: result.cpcLabel ?? null,
    sharedLexicon,
    productLexicon,
    ruleLexicon,
  };

  // Run fresh analysis
  const freshAnalysis = analyzeKeyword(input);

  // Merge: preserve original metadata, update computed fields
  const rerunResult: KeywordAnalysisResult = {
    ...freshAnalysis,
    source: result.source, // Preserve original source
    timestamp: new Date(), // Update timestamp for re-analysis
  };

  return rerunResult;
};

/**
 * Re-run analysis on multiple results
 */
export const rerunAnalysisBatch = (
  results: KeywordAnalysisResult[],
  sharedLexicon: SharedLexicon,
  productLexicon: ProductLexicon | ((product: string) => ProductLexicon),
  ruleLexicon?: RuleLexiconState
): KeywordAnalysisResult[] => {
  return results.map((result) => {
    const resolvedProductLexicon =
      typeof productLexicon === 'function'
        ? productLexicon(result.product)
        : productLexicon;

    return rerunAnalysis(result, sharedLexicon, resolvedProductLexicon, ruleLexicon);
  });
};

/**
 * Check if re-analysis would change any results
 * Useful for showing a "changes detected" indicator
 */
export const detectAnalysisChanges = (
  originalResults: KeywordAnalysisResult[],
  rerunResults: KeywordAnalysisResult[]
): { hasChanges: boolean; changedCount: number } => {
  if (originalResults.length !== rerunResults.length) {
    return { hasChanges: true, changedCount: originalResults.length };
  }

  let changedCount = 0;
  for (let i = 0; i < originalResults.length; i++) {
    const orig = originalResults[i];
    const rerun = rerunResults[i];

    // Check if any computed field changed
    if (
      orig.bizScore !== rerun.bizScore ||
      orig.productMatch !== rerun.productMatch ||
      orig.fitTag !== rerun.fitTag ||
      orig.lexiconRecommendation !== rerun.lexiconRecommendation ||
      orig.reason !== rerun.reason
    ) {
      changedCount++;
    }
  }

  return { hasChanges: changedCount > 0, changedCount };
};
