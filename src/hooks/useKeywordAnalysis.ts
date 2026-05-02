/**
 * useKeywordAnalysis Hook
 * React hook for keyword analysis with state management
 */

import { useCallback, useEffect, useState } from 'react';
import {
  KeywordAnalysisInput,
  KeywordAnalysisResult,
  FitTag,
  ProductMatch,
  LexiconRecommendation,
} from '../types/keywordAnalysis';
import { analyzeKeyword, analyzeKeywords, filterResults } from '../utils/keywordAnalyzer';
import { APP_DATA_IMPORTED_EVENT, appDataRepository } from '../utils/dataRepository';
import { filterIgnoredAnalysisResults } from '../utils/analysisExclusions';

interface UseKeywordAnalysisOptions {
  autoAnalyze?: boolean;
}

interface UseKeywordAnalysisReturn {
  // State
  result: KeywordAnalysisResult | null;
  results: KeywordAnalysisResult[];
  isLoading: boolean;
  error: string | null;

  // Operations
  analyze: (input: KeywordAnalysisInput) => void;
  analyzeBatch: (
    keywords: Array<{
      keyword: string;
      searchVolume?: number | null;
      searchVolumeLabel?: string | null;
      searchVolumeState?: 'pending' | 'attempted_empty' | 'loaded';
      competitionLabel?: string | null;
      cpcLabel?: string | null;
    }>,
    input: Omit<
      KeywordAnalysisInput,
      | 'keyword'
      | 'searchVolume'
      | 'searchVolumeLabel'
      | 'searchVolumeState'
      | 'competitionLabel'
      | 'cpcLabel'
    >
  ) => void;
  clear: () => void;
  clearResults: () => void;
  setResults: (results: KeywordAnalysisResult[]) => void;

  // Filtering
  filter: (options: {
    minScore?: number;
    maxScore?: number;
    fitTags?: FitTag[];
    productMatches?: ProductMatch[];
    recommendations?: LexiconRecommendation[];
  }) => KeywordAnalysisResult[];

  // Getters
  getHighScores: (threshold?: number) => KeywordAnalysisResult[];
  getByFitTag: (tag: FitTag) => KeywordAnalysisResult[];
  getByRecommendation: (rec: LexiconRecommendation) => KeywordAnalysisResult[];
}

const formatFallbackGroupTitle = (product: string) =>
  product
    .trim()
    .split(/[\s\-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');

const hydrateGroupTitle = (result: KeywordAnalysisResult): KeywordAnalysisResult => ({
  ...result,
  groupTitle: result.groupTitle || {
    title: formatFallbackGroupTitle(result.product),
    confidence: 'low',
    rationale: '旧结果缺少自动组标题，已回退到产品名',
    signals: [
      {
        category: 'core',
        label: formatFallbackGroupTitle(result.product),
        normalizedLabel: result.product.trim().toLowerCase(),
        source: 'fallback',
      },
    ],
  },
});

/**
 * Main keyword analysis hook
 */
export function useKeywordAnalysis(
  options?: UseKeywordAnalysisOptions
): UseKeywordAnalysisReturn {
  const sanitizeResults = useCallback(
    (nextResults: KeywordAnalysisResult[]) =>
      filterIgnoredAnalysisResults(nextResults).map(hydrateGroupTitle),
    []
  );
  const [results, setResults] = useState<KeywordAnalysisResult[]>(
    () => sanitizeResults(appDataRepository.loadAnalysisResults() || [])
  );
  const [result, setResult] = useState<KeywordAnalysisResult | null>(() => {
    const persisted = sanitizeResults(appDataRepository.loadAnalysisResults() || []);
    return persisted[0] || null;
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mergeResults = useCallback(
    (
      previous: KeywordAnalysisResult[],
      incoming: KeywordAnalysisResult[]
    ): KeywordAnalysisResult[] => {
      const next = [...previous];
      const indexByKey = new Map(
        previous.map((result, index) => [`${result.product}::${result.keyword}`, index])
      );

      for (const result of incoming) {
        const key = `${result.product}::${result.keyword}`;
        const existingIndex = indexByKey.get(key);

        if (existingIndex === undefined) {
          indexByKey.set(key, next.length);
          next.push(result);
          continue;
        }

        next[existingIndex] = result;
      }

      return sanitizeResults(next);
    },
    [sanitizeResults]
  );

  useEffect(() => {
    appDataRepository.saveAnalysisResults(results);
  }, [results]);

  useEffect(() => {
    const handleDataImported = () => {
      const importedResults = sanitizeResults(appDataRepository.loadAnalysisResults() || []);
      setResults(importedResults);
      setResult(importedResults[0] || null);
    };

    window.addEventListener(APP_DATA_IMPORTED_EVENT, handleDataImported);
    return () => {
      window.removeEventListener(APP_DATA_IMPORTED_EVENT, handleDataImported);
    };
  }, []);

  // Analyze single keyword
  const analyze = useCallback((input: KeywordAnalysisInput) => {
    setIsLoading(true);
    setError(null);

    try {
      const analysisResult = analyzeKeyword(input);
      const filteredResults = sanitizeResults([analysisResult]);
      if (filteredResults.length === 0) {
        setResult(null);
        return;
      }

      setResult(filteredResults[0]);
      // Also add to batch results
      setResults((prev) => sanitizeResults([...prev, analysisResult]));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      setIsLoading(false);
    }
  }, [sanitizeResults]);

  // Analyze multiple keywords
  const analyzeBatch = useCallback(
    (
      keywords: Array<{
        keyword: string;
        searchVolume?: number | null;
        searchVolumeLabel?: string | null;
        searchVolumeState?: 'pending' | 'attempted_empty' | 'loaded';
        competitionLabel?: string | null;
        cpcLabel?: string | null;
      }>,
      input: Omit<
        KeywordAnalysisInput,
        | 'keyword'
        | 'searchVolume'
        | 'searchVolumeLabel'
        | 'searchVolumeState'
        | 'competitionLabel'
        | 'cpcLabel'
      >
    ) => {
      setIsLoading(true);
      setError(null);

      try {
        const batchResults = sanitizeResults(analyzeKeywords(keywords, input));
        setResults((prev) => mergeResults(prev, batchResults));
        if (batchResults.length > 0) {
          setResult(batchResults[0]);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Batch analysis failed');
      } finally {
        setIsLoading(false);
      }
    },
    [mergeResults, sanitizeResults]
  );

  // Clear all results
  const clear = useCallback(() => {
    setResult(null);
    setResults([]);
    setError(null);
  }, []);

  // Clear batch results only
  const clearResults = useCallback(() => {
    setResults([]);
    setResult(null);
  }, []);

  const replaceResults = useCallback((nextResults: KeywordAnalysisResult[]) => {
    const filteredResults = sanitizeResults(nextResults);
    setResults(filteredResults);
    setResult(filteredResults[0] || null);
  }, [sanitizeResults]);

  // Filter results
  const filter = useCallback(
    (options: {
      minScore?: number;
      maxScore?: number;
      fitTags?: FitTag[];
      productMatches?: ProductMatch[];
      recommendations?: LexiconRecommendation[];
    }) => {
      return filterResults(results, options);
    },
    [results]
  );

  // Get high-scoring results
  const getHighScores = useCallback(
    (threshold = 60) => {
      return results.filter((r) => r.bizScore >= threshold);
    },
    [results]
  );

  // Get results by fit tag
  const getByFitTag = useCallback(
    (tag: FitTag) => {
      return results.filter((r) => r.fitTag === tag);
    },
    [results]
  );

  // Get results by recommendation
  const getByRecommendation = useCallback(
    (rec: LexiconRecommendation) => {
      return results.filter((r) => r.lexiconRecommendation === rec);
    },
    [results]
  );

  return {
    result,
    results,
    isLoading,
    error,
    analyze,
    analyzeBatch,
    clear,
    clearResults,
    setResults: replaceResults,
    filter,
    getHighScores,
    getByFitTag,
    getByRecommendation,
  };
}
