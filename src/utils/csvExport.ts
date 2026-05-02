/**
 * CSV Export Utilities
 * Functions for exporting keyword analysis results to CSV format
 */

import { KeywordAnalysisResult } from '../types/keywordAnalysis';

/**
 * Convert analysis results to CSV string
 */
export const exportResultsToCSV = (results: KeywordAnalysisResult[]): string => {
  if (results.length === 0) {
    return '';
  }

  // CSV headers
  const headers = [
    'Keyword',
    'Product',
    'Relevance Score',
    'Relevance Level',
    'Relevance Reason',
    'Search Volume',
    'Competition',
    'CPC',
    'Market Priority',
    'Market Signal',
    'Biz Score',
    'Rating',
    'Product Match',
    'Fit Tag',
    'Lexicon Recommendation',
    'Reason',
    'Short Reason',
    'Source',
    'Timestamp',
  ];

  // Escape CSV values
  const escapeCSV = (value: string | number | undefined): string => {
    if (value === undefined || value === null) return '';
    const str = String(value);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  // Build rows
  const rows = results.map((result) => [
    escapeCSV(result.keyword),
    escapeCSV(result.product),
    escapeCSV(result.relevanceScore ?? ''),
    escapeCSV(result.relevanceLevel ?? ''),
    escapeCSV(result.relevanceReason ?? ''),
    escapeCSV(result.searchVolumeLabel ?? result.searchVolume ?? ''),
    escapeCSV(result.competitionLabel ?? ''),
    escapeCSV(result.cpcLabel ?? ''),
    escapeCSV(result.marketPriority ?? ''),
    escapeCSV(result.marketSignal ?? ''),
    result.bizScore,
    escapeCSV(getStarLabel(result.bizScore)),
    escapeCSV(result.productMatch),
    escapeCSV(result.fitTag),
    escapeCSV(result.lexiconRecommendation),
    escapeCSV(result.reason),
    escapeCSV(result.shortReason),
    escapeCSV(result.source),
    result.timestamp.toISOString(),
  ]);

  // Combine headers and rows
  const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');

  return csv;
};

const getStarCount = (score: number): number => {
  if (score >= 85) return 5;
  if (score >= 70) return 4;
  if (score >= 55) return 3;
  if (score >= 40) return 2;
  return 1;
};

const getStarLabel = (score: number): string => {
  const filled = getStarCount(score);
  return '★'.repeat(filled) + '☆'.repeat(5 - filled);
};

/**
 * Download CSV file
 */
export const downloadCSV = (csv: string, filename: string = 'keyword-analysis.csv'): void => {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);

  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

/**
 * Export results to CSV and trigger download
 */
export const exportAndDownloadResults = (
  results: KeywordAnalysisResult[],
  filename?: string
): void => {
  const csv = exportResultsToCSV(results);
  if (csv) {
    downloadCSV(csv, filename);
  }
};
