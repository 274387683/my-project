/**
 * Lexicon Candidates Component
 * Review reusable phrases extracted from analyzed keywords before adding them to lexicons
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useCandidateContext } from '../context/CandidateContext';
import { useLexicon } from '../context/LexiconContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { Candidate, CandidateTarget, LexiconCategory } from '../types/candidates';
import { AdsSyncLatestResponse } from '../types/adsSync';
import { KeywordAnalysisResult } from '../types/keywordAnalysis';
import { LexiconState } from '../types/lexicon';
import { appDataRepository, requestLocalServerBackup } from '../utils/dataRepository';
import { parseSearchVolume } from '../utils/searchVolume';
import styles from './CandidatePool.module.css';

interface CandidateDestination {
  target: CandidateTarget;
  category: LexiconCategory;
}

interface DestinationOption extends CandidateDestination {
  value: string;
  label: string;
}

const DESTINATION_OPTIONS: DestinationOption[] = [
  { value: 'product:core', label: 'Product / Core', target: 'product', category: 'core' },
  { value: 'product:applications', label: 'Product / Applications', target: 'product', category: 'applications' },
  { value: 'product:specs', label: 'Product / Specs', target: 'product', category: 'specs' },
  { value: 'product:standards', label: 'Product / Standards', target: 'product', category: 'standards' },
  { value: 'shared:intent', label: 'Shared / Intent', target: 'shared', category: 'intent' },
  { value: 'shared:applications', label: 'Shared / Applications', target: 'shared', category: 'applications' },
  { value: 'shared:specs', label: 'Shared / Specs', target: 'shared', category: 'specs' },
  { value: 'shared:standards', label: 'Shared / Standards', target: 'shared', category: 'standards' },
];

const ADS_SYNC_BASE_URL = import.meta.env.VITE_SYNC_SERVER_URL || 'http://localhost:3001';

const toDestinationValue = (destination: CandidateDestination) =>
  `${destination.target}:${destination.category}`;

const getDestinationOption = (value: string) =>
  DESTINATION_OPTIONS.find((option) => option.value === value) || DESTINATION_OPTIONS[0];

const openGoogleValidation = (keyword: string) => {
  const url = `https://www.google.com/search?q=${encodeURIComponent(keyword)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
};

const getCandidateStatusLabel = (status: Candidate['reviewStatus']) => {
  switch (status) {
    case 'approved':
      return 'In Lexicon';
    case 'rejected':
      return 'Ignored';
    case 'archived':
      return 'Archived';
    case 'pending':
    default:
      return 'Pending';
  }
};

const getCreatedAtLabel = (candidate: Candidate) => {
  if (candidate.analysisData?.reservedAt) {
    return candidate.analysisData.reservedAt;
  }

  return candidate.createdAt.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};

const getDestinationLabelFromOption = (destination: CandidateDestination) =>
  `${destination.target === 'shared' ? 'Shared' : 'Product'} / ${destination.category}`;

const getCandidateDestinationLabel = (candidate: Candidate) =>
  getDestinationLabelFromOption({
    target: candidate.suggestedTarget,
    category: candidate.suggestedCategory,
  });

const getCandidateDestinationDisplay = (candidate: Candidate) =>
  getCandidateDestinationLabel(candidate);

const getSourceCountLabel = (candidate: Candidate) => candidate.analysisData?.sourceCount ?? 1;

const getSourceExamplesLabel = (candidate: Candidate) =>
  candidate.analysisData?.sourceExamples?.join(' / ') || candidate.analysisData?.relevanceReason || '-';

const getAverageRelevanceLabel = (candidate: Candidate) =>
  candidate.analysisData?.avgRelevanceScore ?? candidate.analysisData?.relevanceScore ?? '-';

const getAverageScoreLabel = (candidate: Candidate) =>
  candidate.analysisData?.avgBizScore ?? candidate.analysisData?.bizScore ?? '-';

const getSearchVolumeLabel = (candidate: Candidate) => {
  if (candidate.analysisData?.searchVolumeLabel) {
    return candidate.analysisData.searchVolumeLabel;
  }

  if (typeof candidate.analysisData?.totalSearchVolume === 'number') {
    return `总 ${candidate.analysisData.totalSearchVolume}`;
  }

  if (candidate.analysisData?.searchVolumeState === 'attempted_empty') {
    return '无数据';
  }

  return '待同步';
};

const getSearchVolumeDetail = (candidate: Candidate) =>
  candidate.analysisData?.searchVolumeExamples?.join(' / ') ||
  candidate.analysisData?.searchVolumeLabel ||
  '来源关键词暂无搜索量数据';

const getSearchVolumeBackfill = (
  candidate: Candidate,
  analysisResults: KeywordAnalysisResult[]
) => {
  const sourceKeywords = new Set(
    [
      candidate.keyword,
      ...(candidate.analysisData?.sourceExamples || []),
    ].map((value) => normalizeLabel(value))
  );
  const matchedResults = analysisResults.filter(
    (result) =>
      result.product === candidate.product &&
      sourceKeywords.has(normalizeLabel(result.keyword))
  );
  const volumes = matchedResults
    .map((result) => result.searchVolume)
    .filter((value): value is number => typeof value === 'number');
  const volumeExamples = matchedResults
    .filter((result) => typeof result.searchVolume === 'number' || result.searchVolumeLabel)
    .map((result) => `${result.keyword}: ${result.searchVolumeLabel ?? result.searchVolume}`);
  const competitionLabel =
    matchedResults.find((result) => result.competitionLabel)?.competitionLabel ?? null;
  const cpcLabel = matchedResults.find((result) => result.cpcLabel)?.cpcLabel ?? null;
  const totalSearchVolume =
    volumes.length > 0 ? volumes.reduce((sum, value) => sum + value, 0) : null;
  const maxSearchVolume = volumes.length > 0 ? Math.max(...volumes) : null;
  const searchVolumeLabel =
    totalSearchVolume !== null
      ? `总 ${totalSearchVolume} / 最高 ${maxSearchVolume}`
      : volumeExamples[0] || null;

  return {
    matchedCount: matchedResults.length,
    searchVolume: totalSearchVolume,
    searchVolumeLabel,
    searchVolumeState:
      searchVolumeLabel || totalSearchVolume !== null
        ? 'loaded' as const
        : matchedResults.length > 0
          ? 'attempted_empty' as const
          : 'pending' as const,
    competitionLabel,
    cpcLabel,
    totalSearchVolume,
    maxSearchVolume,
    searchVolumeExamples: volumeExamples.slice(0, 5),
  };
};

type CandidateColumnKey =
  | 'keyword'
  | 'addedAt'
  | 'product'
  | 'sources'
  | 'searchVolume'
  | 'reason'
  | 'destination'
  | 'examples'
  | 'relevance'
  | 'score'
  | 'status'
  | 'actions';

type SummaryFilterKey =
  | 'all'
  | 'pending'
  | 'alreadyInLexicon'
  | 'core'
  | 'applications'
  | 'specs'
  | 'intent'
  | 'ignored';

type SortDirection = 'asc' | 'desc';

interface CandidateSortState {
  key: CandidateColumnKey;
  direction: SortDirection;
}

type CandidateColumnFilters = Partial<Record<CandidateColumnKey, string>>;

const CANDIDATE_COLUMNS: Array<{
  key: CandidateColumnKey;
  label: string;
  width: string;
  defaultWidth: number;
  minWidth: number;
  important?: boolean;
  defaultVisible: boolean;
}> = [
  { key: 'keyword', label: 'Candidate', width: '180px', defaultWidth: 210, minWidth: 150, important: true, defaultVisible: true },
  { key: 'addedAt', label: 'Added At', width: '150px', defaultWidth: 150, minWidth: 120, defaultVisible: true },
  { key: 'product', label: 'Product', width: '100px', defaultWidth: 110, minWidth: 90, defaultVisible: true },
  { key: 'sources', label: '来源数', width: '70px', defaultWidth: 78, minWidth: 64, defaultVisible: true },
  { key: 'searchVolume', label: '搜索量', width: '110px', defaultWidth: 120, minWidth: 86, defaultVisible: true },
  { key: 'reason', label: '推荐原因', width: '250px', defaultWidth: 270, minWidth: 170, defaultVisible: true },
  { key: 'destination', label: '建议入库', width: '120px', defaultWidth: 150, minWidth: 120, defaultVisible: true },
  { key: 'examples', label: '来源例子', width: '220px', defaultWidth: 230, minWidth: 160, defaultVisible: true },
  { key: 'relevance', label: '均相关', width: '80px', defaultWidth: 82, minWidth: 66, defaultVisible: true },
  { key: 'score', label: '均业务', width: '80px', defaultWidth: 82, minWidth: 66, defaultVisible: true },
  { key: 'status', label: 'Status', width: '100px', defaultWidth: 105, minWidth: 86, defaultVisible: true },
  { key: 'actions', label: '操作', width: '260px', defaultWidth: 310, minWidth: 260, defaultVisible: true },
];

const DEFAULT_CANDIDATE_COLUMNS = CANDIDATE_COLUMNS
  .filter((column) => column.defaultVisible)
  .map((column) => column.key);

const CANDIDATE_VISIBLE_COLUMNS_STORAGE_KEY = 'keywordFactory.candidatePool.visibleColumns';
const CANDIDATE_COLUMN_WIDTHS_STORAGE_KEY = 'keywordFactory.candidatePool.columnWidths';

const loadStoredVisibleColumns = () => {
  try {
    const rawValue = window.localStorage.getItem(CANDIDATE_VISIBLE_COLUMNS_STORAGE_KEY);
    if (!rawValue) {
      return new Set(DEFAULT_CANDIDATE_COLUMNS);
    }

    const storedColumns = JSON.parse(rawValue);
    if (!Array.isArray(storedColumns)) {
      return new Set(DEFAULT_CANDIDATE_COLUMNS);
    }

    const availableColumns = new Set(CANDIDATE_COLUMNS.map((column) => column.key));
    const validColumns = storedColumns.filter((column): column is CandidateColumnKey =>
      availableColumns.has(column)
    );
    const importantColumns = CANDIDATE_COLUMNS
      .filter((column) => column.important)
      .map((column) => column.key);

    return new Set([...importantColumns, ...validColumns]);
  } catch (_error) {
    return new Set(DEFAULT_CANDIDATE_COLUMNS);
  }
};

const loadStoredColumnWidths = () => {
  const defaultWidths = CANDIDATE_COLUMNS.reduce(
    (acc, column) => ({ ...acc, [column.key]: column.defaultWidth }),
    {} as Record<CandidateColumnKey, number>
  );

  try {
    const rawValue = window.localStorage.getItem(CANDIDATE_COLUMN_WIDTHS_STORAGE_KEY);
    if (!rawValue) {
      return defaultWidths;
    }

    const storedWidths = JSON.parse(rawValue);
    if (!storedWidths || typeof storedWidths !== 'object') {
      return defaultWidths;
    }

    return CANDIDATE_COLUMNS.reduce((acc, column) => {
      const storedWidth = Number(storedWidths[column.key]);
      return {
        ...acc,
        [column.key]: Number.isFinite(storedWidth)
          ? Math.max(column.minWidth, storedWidth)
          : column.defaultWidth,
      };
    }, {} as Record<CandidateColumnKey, number>);
  } catch (_error) {
    return defaultWidths;
  }
};

const FILTERABLE_COLUMNS = new Set<CandidateColumnKey>([
  'keyword',
  'addedAt',
  'product',
  'sources',
  'searchVolume',
  'reason',
  'destination',
  'examples',
  'relevance',
  'score',
  'status',
]);

const SORTABLE_COLUMNS = new Set<CandidateColumnKey>([
  'keyword',
  'addedAt',
  'product',
  'sources',
  'searchVolume',
  'destination',
  'relevance',
  'score',
  'status',
]);

const normalizeLabel = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');

const getMatchedShortCoreLabel = (candidate: Candidate, lexiconState: LexiconState) => {
  const candidateLabel = normalizeLabel(candidate.keyword);
  const productCore = lexiconState.products[candidate.product]?.core || [];
  const matched = productCore
    .map((item) => normalizeLabel(item.label))
    .filter((label) => label && label !== candidateLabel && candidateLabel.includes(label))
    .sort((a, b) => b.length - a.length)[0];

  return matched || null;
};

const getCandidateEvidenceReason = (candidate: Candidate, lexiconState: LexiconState) => {
  const parts: string[] = [];
  const matchedCore = getMatchedShortCoreLabel(candidate, lexiconState);
  const sourceCount = getSourceCountLabel(candidate);
  const avgRelevance = getAverageRelevanceLabel(candidate);
  const initialDestination = getCandidateDestinationLabel(candidate);
  const initialReasons: string[] = [];

  if (matchedCore) {
    initialReasons.push(`命中短 Core「${matchedCore}」`);
  } else if (candidate.suggestedCategory === 'core') {
    initialReasons.push('未命中现有短 Core，按高频/材料产品结构作为新 Core 待验证');
  }

  initialReasons.push(`来源 ${sourceCount} 条${avgRelevance !== '-' ? `，平均相关 ${avgRelevance}` : ''}`);
  initialReasons.push(`初筛建议 ${initialDestination}`);
  parts.push(`初筛建议：${initialReasons.join('；')}`);

  return Array.from(new Set(parts.filter(Boolean))).join('；');
};

const getValidationDestinationValue = (candidate: Candidate) => {
  return toDestinationValue({
    target: candidate.suggestedTarget,
    category: candidate.suggestedCategory,
  });
};

const getCandidateSearchVolumeValue = (candidate: Candidate) =>
  candidate.analysisData?.totalSearchVolume ??
  candidate.analysisData?.searchVolume ??
  candidate.analysisData?.maxSearchVolume ??
  null;

const getCandidateSortValue = (
  candidate: Candidate,
  columnKey: CandidateColumnKey,
  lexiconState: LexiconState
) => {
  switch (columnKey) {
    case 'keyword':
      return normalizeLabel(candidate.keyword);
    case 'addedAt':
      return candidate.createdAt.getTime();
    case 'product':
      return normalizeLabel(candidate.product);
    case 'sources':
      return getSourceCountLabel(candidate);
    case 'searchVolume':
      return getCandidateSearchVolumeValue(candidate) ?? -1;
    case 'reason':
      return normalizeLabel(getCandidateEvidenceReason(candidate, lexiconState));
    case 'destination':
      return normalizeLabel(getCandidateDestinationDisplay(candidate));
    case 'examples':
      return normalizeLabel(getSourceExamplesLabel(candidate));
    case 'relevance':
      return Number(candidate.analysisData?.avgRelevanceScore ?? candidate.analysisData?.relevanceScore ?? -1);
    case 'score':
      return Number(candidate.analysisData?.avgBizScore ?? candidate.analysisData?.bizScore ?? -1);
    case 'status':
      return normalizeLabel(getCandidateStatusLabel(candidate.reviewStatus));
    case 'actions':
    default:
      return '';
  }
};

const matchesColumnFilter = (
  candidate: Candidate,
  columnKey: CandidateColumnKey,
  filterValue: string,
  lexiconState: LexiconState
) => {
  const value = filterValue.trim();
  if (!value) {
    return true;
  }

  switch (columnKey) {
    case 'keyword':
      return normalizeLabel(candidate.keyword).includes(normalizeLabel(value));
    case 'addedAt':
      return normalizeLabel(getCreatedAtLabel(candidate)).includes(normalizeLabel(value));
    case 'product':
      return value === 'all' || candidate.product === value;
    case 'sources': {
      const minSources = Number(value);
      return Number.isNaN(minSources) || getSourceCountLabel(candidate) >= minSources;
    }
    case 'searchVolume': {
      const volume = getCandidateSearchVolumeValue(candidate);
      if (value === 'loaded') {
        return candidate.analysisData?.searchVolumeState === 'loaded' || volume !== null;
      }
      if (value === 'pending') {
        return !candidate.analysisData?.searchVolumeState || candidate.analysisData.searchVolumeState === 'pending';
      }
      if (value === 'empty') {
        return candidate.analysisData?.searchVolumeState === 'attempted_empty';
      }
      if (value.startsWith('min:')) {
        const minVolume = Number(value.replace('min:', ''));
        return volume !== null && !Number.isNaN(minVolume) && volume >= minVolume;
      }
      return true;
    }
    case 'reason':
      return normalizeLabel(getCandidateEvidenceReason(candidate, lexiconState)).includes(normalizeLabel(value));
    case 'destination':
      return value === 'all' || getValidationDestinationValue(candidate) === value;
    case 'examples':
      return normalizeLabel(getSourceExamplesLabel(candidate)).includes(normalizeLabel(value));
    case 'relevance': {
      const minRelevance = Number(value);
      const relevance = Number(candidate.analysisData?.avgRelevanceScore ?? candidate.analysisData?.relevanceScore ?? -1);
      return Number.isNaN(minRelevance) || relevance >= minRelevance;
    }
    case 'score': {
      const minScore = Number(value);
      const score = Number(candidate.analysisData?.avgBizScore ?? candidate.analysisData?.bizScore ?? -1);
      return Number.isNaN(minScore) || score >= minScore;
    }
    case 'status':
      return value === 'all' || candidate.reviewStatus === value;
    case 'actions':
    default:
      return true;
  }
};

const isCandidateAlreadyInSuggestedLexicon = (
  candidate: Candidate,
  lexiconState: LexiconState
) => {
  return isLabelAlreadyInDestination(candidate.keyword, candidate.product, {
    target: candidate.suggestedTarget,
    category: candidate.suggestedCategory,
  }, lexiconState);
};

const isLabelAlreadyInDestination = (
  label: string,
  product: string,
  destination: CandidateDestination,
  lexiconState: LexiconState
) => {
  const normalizedKeyword = normalizeLabel(label);

  if (destination.target === 'shared') {
    const sharedItems = lexiconState.shared[destination.category as keyof LexiconState['shared']];
    return sharedItems?.some((item) => normalizeLabel(item.label) === normalizedKeyword) ?? false;
  }

  const productLexicon = lexiconState.products[product];
  const productItems =
    productLexicon?.[destination.category as keyof typeof productLexicon] || [];
  return productItems.some((item) => normalizeLabel(item.label) === normalizedKeyword);
};

const matchesSummaryFilter = (
  candidate: Candidate,
  filter: SummaryFilterKey,
  lexiconState: LexiconState
) => {
  switch (filter) {
    case 'pending':
      return candidate.reviewStatus === 'pending';
    case 'alreadyInLexicon':
      return candidate.reviewStatus === 'pending' && isCandidateAlreadyInSuggestedLexicon(candidate, lexiconState);
    case 'core':
      return candidate.suggestedCategory === 'core';
    case 'applications':
      return candidate.suggestedCategory === 'applications';
    case 'specs':
      return candidate.suggestedCategory === 'specs';
    case 'intent':
      return candidate.suggestedCategory === 'intent';
    case 'ignored':
      return candidate.reviewStatus === 'rejected';
    case 'all':
    default:
      return true;
  }
};

interface SummaryCardProps {
  label: string;
  value: number;
  color: string;
  active: boolean;
  onClick: () => void;
}

const SummaryCard: React.FC<SummaryCardProps> = ({
  label,
  value,
  color,
  active,
  onClick,
}) => (
  <button
    type="button"
    className={`${styles.summaryCard} ${active ? styles.summaryCardActive : ''}`}
    onClick={onClick}
  >
    <span className={styles.summaryBubble} style={{ backgroundColor: color }}>
      {value}
    </span>
    <span className={styles.summaryLabel}>{label}</span>
  </button>
);

interface ColumnFilterControlProps {
  columnKey: CandidateColumnKey;
  value: string;
  productOptions: string[];
  onChange: (columnKey: CandidateColumnKey, value: string) => void;
  onClose: () => void;
}

const ColumnFilterControl: React.FC<ColumnFilterControlProps> = ({
  columnKey,
  value,
  productOptions,
  onChange,
  onClose,
}) => {
  if (!FILTERABLE_COLUMNS.has(columnKey)) {
    return null;
  }

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    onChange(columnKey, event.target.value);
  };

  const stopHeaderAction = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
  };

  const clearFilter = () => {
    onChange(columnKey, '');
    onClose();
  };

  if (columnKey === 'product') {
    return (
      <div className={styles.headerFilterPopover} onClick={stopHeaderAction}>
        <select
          className={styles.headerFilterSelect}
          value={value || 'all'}
          onChange={handleChange}
          aria-label="筛选产品"
        >
          <option value="all">全部</option>
          {productOptions.map((product) => (
            <option key={product} value={product}>
              {product}
            </option>
          ))}
        </select>
        <button type="button" className={styles.headerFilterClear} onClick={clearFilter}>
          清空
        </button>
      </div>
    );
  }

  if (columnKey === 'destination') {
    return (
      <div className={styles.headerFilterPopover} onClick={stopHeaderAction}>
        <select
          className={styles.headerFilterSelect}
          value={value || 'all'}
          onChange={handleChange}
          aria-label="筛选入库位置"
        >
          <option value="all">全部</option>
          {DESTINATION_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <button type="button" className={styles.headerFilterClear} onClick={clearFilter}>
          清空
        </button>
      </div>
    );
  }

  if (columnKey === 'searchVolume') {
    return (
      <div className={styles.headerFilterPopover} onClick={stopHeaderAction}>
        <select
          className={styles.headerFilterSelect}
          value={value || 'all'}
          onChange={handleChange}
          aria-label="筛选搜索量"
        >
          <option value="all">全部</option>
          <option value="loaded">有搜索量</option>
          <option value="pending">待同步</option>
          <option value="empty">无数据</option>
          <option value="min:10">≥10</option>
          <option value="min:100">≥100</option>
          <option value="min:1000">≥1000</option>
        </select>
        <button type="button" className={styles.headerFilterClear} onClick={clearFilter}>
          清空
        </button>
      </div>
    );
  }

  if (columnKey === 'status') {
    return (
      <div className={styles.headerFilterPopover} onClick={stopHeaderAction}>
        <select
          className={styles.headerFilterSelect}
          value={value || 'all'}
          onChange={handleChange}
          aria-label="筛选状态"
        >
          <option value="all">全部</option>
          <option value="pending">Pending</option>
          <option value="approved">In Lexicon</option>
          <option value="rejected">Ignored</option>
          <option value="archived">Archived</option>
        </select>
        <button type="button" className={styles.headerFilterClear} onClick={clearFilter}>
          清空
        </button>
      </div>
    );
  }

  const inputType = ['sources', 'relevance', 'score'].includes(columnKey) ? 'number' : 'text';
  const placeholders: Partial<Record<CandidateColumnKey, string>> = {
    keyword: '包含...',
    addedAt: '日期...',
    sources: '≥',
    reason: '包含...',
    examples: '包含...',
    relevance: '≥',
    score: '≥',
  };

  return (
    <div className={styles.headerFilterPopover} onClick={stopHeaderAction}>
      <input
        className={styles.headerFilterInput}
        type={inputType}
        value={value || ''}
        min={inputType === 'number' ? 0 : undefined}
        placeholder={placeholders[columnKey] || '筛选'}
        onChange={handleChange}
        autoFocus
        aria-label={`筛选 ${columnKey}`}
      />
      <button type="button" className={styles.headerFilterClear} onClick={clearFilter}>
        清空
      </button>
    </div>
  );
};

interface CandidateCardProps {
  candidate: Candidate;
  lexiconState: LexiconState;
  onApprove: (candidate: Candidate, reviewNotes: string, destination?: CandidateDestination) => void;
  onReject: (id: string, reviewNotes: string) => void;
  onUndo: (candidate: Candidate) => void;
  onValidate: (candidate: Candidate) => void;
}

const CandidateCard: React.FC<CandidateCardProps> = ({
  candidate,
  lexiconState,
  onApprove,
  onReject,
  onUndo,
  onValidate,
}) => {
  const [notes, setNotes] = useState(candidate.reviewNotes || '');
  const suggestedValue = getValidationDestinationValue(candidate);
  const [destinationValue, setDestinationValue] = useState(
    DESTINATION_OPTIONS.some((option) => option.value === suggestedValue)
      ? suggestedValue
      : DESTINATION_OPTIONS[0].value
  );
  const selectedDestination = getDestinationOption(destinationValue);

  useEffect(() => {
    if (DESTINATION_OPTIONS.some((option) => option.value === suggestedValue)) {
      setDestinationValue(suggestedValue);
    }
  }, [suggestedValue]);

  const approvedDestinationLabel = candidate.approvedDestination
    ? `${candidate.approvedDestination.target === 'shared' ? 'Shared Lexicon' : 'Product Lexicon'} > ${
        candidate.approvedDestination.category.charAt(0).toUpperCase() +
        candidate.approvedDestination.category.slice(1)
      }`
    : null;

  return (
    <div className={`${styles.card} ${styles[`status_${candidate.reviewStatus}`]}`}>
      <div className={styles.cardHeader}>
        <h3 className={styles.keyword}>{candidate.keyword}</h3>
        <span className={styles.badge}>{getCandidateStatusLabel(candidate.reviewStatus)}</span>
      </div>

      <div className={styles.cardMeta}>
        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>Product</span>
          <span className={styles.metaValue}>{candidate.product}</span>
        </div>
        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>Added At</span>
          <span className={styles.metaValue}>{getCreatedAtLabel(candidate)}</span>
        </div>
        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>Current Path</span>
          <span className={styles.metaValue}>{getCandidateDestinationDisplay(candidate)}</span>
        </div>
      </div>

      <div className={styles.cardAnalysis}>
        <p className={styles.reason}>
          <strong>Reason:</strong> {getCandidateEvidenceReason(candidate, lexiconState)}
        </p>
        <div className={styles.analysisData}>
          <span>Sources: {getSourceCountLabel(candidate)}</span>
          <span title={getSearchVolumeDetail(candidate)}>搜索量: {getSearchVolumeLabel(candidate)}</span>
          <span>Avg Relevance: {getAverageRelevanceLabel(candidate)}</span>
          <span>Avg Score: {getAverageScoreLabel(candidate)}</span>
          <span>Examples: {getSourceExamplesLabel(candidate)}</span>
        </div>
      </div>

      <div className={styles.notesSection}>
        <label className={styles.notesLabel}>Review Notes</label>
        <textarea
          className={styles.notesInput}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add review notes..."
        />
      </div>

      {candidate.reviewStatus === 'pending' && (
        <div className={styles.actions}>
          <button
            className={`${styles.button} ${styles.buttonSecondary}`}
            onClick={() => onValidate(candidate)}
          >
            人工验证
          </button>
          <select
            className={styles.cardDestinationSelect}
            value={destinationValue}
            onChange={(event) => setDestinationValue(event.target.value)}
            aria-label="选择入库位置"
          >
            {DESTINATION_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            className={`${styles.button} ${styles.buttonApprove}`}
            onClick={() => {
              onApprove(candidate, notes.trim(), selectedDestination);
              setNotes('');
            }}
          >
            同意
          </button>
          <button
            className={`${styles.button} ${styles.buttonReject}`}
            onClick={() => {
              onReject(candidate.id, notes.trim());
              setNotes('');
            }}
          >
            忽略
          </button>
        </div>
      )}
      {candidate.reviewStatus !== 'pending' && candidate.reviewNotes && (
        <p className={styles.reviewedNotes}>
          <em>{candidate.reviewNotes}</em>
          </p>
        )}
      {approvedDestinationLabel && (
        <p className={styles.destinationNote}>Added to {approvedDestinationLabel}</p>
      )}
      {candidate.reviewStatus !== 'pending' && (
        <button
          type="button"
          className={`${styles.button} ${styles.buttonSecondary}`}
          onClick={() => onUndo(candidate)}
        >
          回撤到待处理
        </button>
      )}
    </div>
  );
};

interface CandidateListItemProps {
  candidate: Candidate;
  lexiconState: LexiconState;
  visibleColumns: Set<CandidateColumnKey>;
  onApprove: (candidate: Candidate, reviewNotes: string, destination?: CandidateDestination) => void;
  onReject: (id: string, reviewNotes: string) => void;
  onUndo: (candidate: Candidate) => void;
  onValidate: (candidate: Candidate) => void;
}

const CandidateListItem: React.FC<CandidateListItemProps> = ({
  candidate,
  lexiconState,
  visibleColumns,
  onApprove,
  onReject,
  onUndo,
  onValidate,
}) => {
  const suggestedValue = getValidationDestinationValue(candidate);
  const [destinationValue, setDestinationValue] = useState(
    DESTINATION_OPTIONS.some((option) => option.value === suggestedValue)
      ? suggestedValue
      : DESTINATION_OPTIONS[0].value
  );
  const isColumnVisible = (column: CandidateColumnKey) => visibleColumns.has(column);
  const selectedDestination = getDestinationOption(destinationValue);
  const isPending = candidate.reviewStatus === 'pending';

  useEffect(() => {
    if (DESTINATION_OPTIONS.some((option) => option.value === suggestedValue)) {
      setDestinationValue(suggestedValue);
    }
  }, [suggestedValue]);

  return (
    <div className={`${styles.listItem} ${styles[`status_${candidate.reviewStatus}`]}`}>
      {isColumnVisible('keyword') && (
        <div className={styles.listCellKeyword}>
          <div className={styles.listKeyword}>{candidate.keyword}</div>
        </div>
      )}
      {isColumnVisible('addedAt') && <div className={styles.listCell}>{getCreatedAtLabel(candidate)}</div>}
      {isColumnVisible('product') && <div className={styles.listCell}>{candidate.product}</div>}
      {isColumnVisible('sources') && <div className={styles.listCell}>{getSourceCountLabel(candidate)}</div>}
      {isColumnVisible('searchVolume') && (
        <div className={styles.listCell} title={getSearchVolumeDetail(candidate)}>
          {getSearchVolumeLabel(candidate)}
        </div>
      )}
      {isColumnVisible('reason') && (
        <div className={styles.listCellReason} title={getCandidateEvidenceReason(candidate, lexiconState)}>
          {getCandidateEvidenceReason(candidate, lexiconState)}
        </div>
      )}
      {isColumnVisible('destination') && (
        <div
          className={styles.listCell}
          title={`初筛建议：${getCandidateDestinationLabel(candidate)}`}
        >
          {getCandidateDestinationDisplay(candidate)}
        </div>
      )}
      {isColumnVisible('examples') && (
        <div className={styles.listCellReason} title={getSourceExamplesLabel(candidate)}>
          {getSourceExamplesLabel(candidate)}
        </div>
      )}
      {isColumnVisible('relevance') && <div className={styles.listCell}>{getAverageRelevanceLabel(candidate)}</div>}
      {isColumnVisible('score') && <div className={styles.listCell}>{getAverageScoreLabel(candidate)}</div>}
      {isColumnVisible('status') && (
        <div className={styles.listCell}>
          <span className={styles.badge}>{getCandidateStatusLabel(candidate.reviewStatus)}</span>
        </div>
      )}
      {isColumnVisible('actions') && (
        <div className={styles.listCellActions}>
          {isPending ? (
            <>
              <button
                type="button"
                className={styles.rowActionButton}
                onClick={() => onValidate(candidate)}
                title="打开 Google 搜索页，人工查看自然结果后再决定是否入库"
              >
                人工验证
              </button>
              <select
                className={styles.rowDestinationSelect}
                value={destinationValue}
                onChange={(event) => setDestinationValue(event.target.value)}
                aria-label="选择入库位置"
              >
                {DESTINATION_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={`${styles.rowActionButton} ${styles.rowApproveButton}`}
                onClick={() => onApprove(candidate, '', selectedDestination)}
                title={`同意并加入 ${selectedDestination.label}`}
              >
                同意
              </button>
              <button
                type="button"
                className={`${styles.rowActionButton} ${styles.rowIgnoreButton}`}
                onClick={() => onReject(candidate.id, '人工忽略')}
              >
                忽略
              </button>
            </>
          ) : (
            <>
              <span className={styles.listActionNote}>
                {candidate.approvedDestination
                  ? `已入 ${getDestinationLabelFromOption(candidate.approvedDestination)}`
                  : getCandidateStatusLabel(candidate.reviewStatus)}
              </span>
              <button
                type="button"
                className={styles.rowActionButton}
                onClick={() => onUndo(candidate)}
              >
                回撤
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export const CandidatePool: React.FC = () => {
  const candidates = useCandidateContext();
  const lexicon = useLexicon();
  const workspace = useWorkspace();
  const [viewMode, setViewMode] = useState<'list' | 'cards'>('list');
  const [summaryFilter, setSummaryFilter] = useState<SummaryFilterKey>('all');
  const [targetFilter, setTargetFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [columnFilters, setColumnFilters] = useState<CandidateColumnFilters>({});
  const [sortState, setSortState] = useState<CandidateSortState>({
    key: 'score',
    direction: 'desc',
  });
  const [openColumnFilter, setOpenColumnFilter] = useState<CandidateColumnKey | null>(null);
  const [showColumnPicker, setShowColumnPicker] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<CandidateColumnKey>>(
    loadStoredVisibleColumns
  );
  const [columnWidths, setColumnWidths] = useState<Record<CandidateColumnKey, number>>(
    loadStoredColumnWidths
  );
  const [volumeBackfillMessage, setVolumeBackfillMessage] = useState('');
  const [isPullingCandidateAds, setIsPullingCandidateAds] = useState(false);
  const columnToolbarRef = useRef<HTMLDivElement | null>(null);
  const topScrollRef = useRef<HTMLDivElement | null>(null);
  const listScrollRef = useRef<HTMLDivElement | null>(null);
  const isSyncingScrollRef = useRef(false);

  const workspaceCandidates = useMemo(
    () => candidates.getFilteredCandidates(workspace.current),
    [candidates, workspace.current]
  );

  const summaryStats = useMemo(
    () => ({
      all: workspaceCandidates.length,
      pending: workspaceCandidates.filter((candidate) =>
        matchesSummaryFilter(candidate, 'pending', lexicon.state)
      ).length,
      alreadyInLexicon: workspaceCandidates.filter((candidate) =>
        matchesSummaryFilter(candidate, 'alreadyInLexicon', lexicon.state)
      ).length,
      core: workspaceCandidates.filter((candidate) =>
        matchesSummaryFilter(candidate, 'core', lexicon.state)
      ).length,
      applications: workspaceCandidates.filter((candidate) =>
        matchesSummaryFilter(candidate, 'applications', lexicon.state)
      ).length,
      specs: workspaceCandidates.filter((candidate) =>
        matchesSummaryFilter(candidate, 'specs', lexicon.state)
      ).length,
      intent: workspaceCandidates.filter((candidate) =>
        matchesSummaryFilter(candidate, 'intent', lexicon.state)
      ).length,
      ignored: workspaceCandidates.filter((candidate) =>
        matchesSummaryFilter(candidate, 'ignored', lexicon.state)
      ).length,
    }),
    [lexicon.state, workspaceCandidates]
  );

  const productOptions = useMemo(
    () => Array.from(new Set(workspaceCandidates.map((candidate) => candidate.product))).sort(),
    [workspaceCandidates]
  );

  const filtered = useMemo(() => {
    const activeColumnFilters = Object.entries(columnFilters).filter(([, value]) => {
      const normalizedValue = (value || '').trim();
      return normalizedValue.length > 0 && normalizedValue !== 'all';
    }) as Array<[CandidateColumnKey, string]>;

    const matched = workspaceCandidates.filter((candidate) => {
      const summaryMatch = matchesSummaryFilter(candidate, summaryFilter, lexicon.state);
      const targetMatch = targetFilter === 'all' || candidate.suggestedTarget === targetFilter;
      const categoryMatch =
        categoryFilter === 'all' || candidate.suggestedCategory === categoryFilter;
      const columnMatch = activeColumnFilters.every(([columnKey, value]) =>
        matchesColumnFilter(candidate, columnKey, value, lexicon.state)
      );
      return summaryMatch && targetMatch && categoryMatch && columnMatch;
    });

    if (!SORTABLE_COLUMNS.has(sortState.key)) {
      return matched;
    }

    return [...matched].sort((a, b) => {
      const aValue = getCandidateSortValue(a, sortState.key, lexicon.state);
      const bValue = getCandidateSortValue(b, sortState.key, lexicon.state);
      const directionMultiplier = sortState.direction === 'asc' ? 1 : -1;

      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return (aValue - bValue) * directionMultiplier;
      }

      return String(aValue).localeCompare(String(bValue), undefined, {
        numeric: true,
        sensitivity: 'base',
      }) * directionMultiplier;
    });
  }, [categoryFilter, columnFilters, lexicon.state, sortState, summaryFilter, targetFilter, workspaceCandidates]);
  const visibleCandidateColumns = CANDIDATE_COLUMNS.filter((column) => visibleColumns.has(column.key));
  const listGridTemplate = visibleCandidateColumns
    .map((column) => `${columnWidths[column.key] || column.defaultWidth}px`)
    .join(' ');
  const listScrollWidth = visibleCandidateColumns.reduce(
    (sum, column) => sum + (columnWidths[column.key] || column.defaultWidth),
    0
  );
  const candidateAdsTargets = filtered.filter(
    (candidate) =>
      candidate.reviewStatus === 'pending' &&
      candidate.analysisData?.searchVolumeState !== 'loaded'
  );
  const products = [workspace.current];
  const activeColumnFilterCount = Object.values(columnFilters).filter((value) => {
    const normalizedValue = (value || '').trim();
    return normalizedValue.length > 0 && normalizedValue !== 'all';
  }).length;

  useEffect(() => {
    if (candidates.productFilter !== 'all' && candidates.productFilter !== workspace.current) {
      candidates.setProductFilter('all');
    }
  }, [candidates, workspace.current]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CANDIDATE_VISIBLE_COLUMNS_STORAGE_KEY,
        JSON.stringify(Array.from(visibleColumns))
      );
    } catch (_error) {
      // Column preferences are convenience-only; ignore storage failures.
    }
  }, [visibleColumns]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CANDIDATE_COLUMN_WIDTHS_STORAGE_KEY,
        JSON.stringify(columnWidths)
      );
    } catch (_error) {
      // Column preferences are convenience-only; ignore storage failures.
    }
  }, [columnWidths]);

  useEffect(() => {
    if (!showColumnPicker) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (!columnToolbarRef.current?.contains(event.target as Node)) {
        setShowColumnPicker(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [showColumnPicker]);

  useEffect(() => {
    if (!openColumnFilter) {
      return;
    }

    const handlePointerDown = () => {
      setOpenColumnFilter(null);
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [openColumnFilter]);

  const toggleColumn = (column: CandidateColumnKey) => {
    setVisibleColumns((current) => {
      const option = CANDIDATE_COLUMNS.find((item) => item.key === column);
      if (option?.important) {
        return current;
      }

      const next = new Set(current);
      if (next.has(column)) {
        next.delete(column);
      } else {
        next.add(column);
      }
      return next;
    });
  };

  const updateColumnFilter = (columnKey: CandidateColumnKey, value: string) => {
    setColumnFilters((current) => {
      const next = { ...current };
      if (!value || value === 'all') {
        delete next[columnKey];
      } else {
        next[columnKey] = value;
      }
      return next;
    });
  };

  const clearColumnFilters = () => {
    setColumnFilters({});
  };

  const toggleSort = (columnKey: CandidateColumnKey) => {
    if (!SORTABLE_COLUMNS.has(columnKey)) {
      return;
    }

    setSortState((current) => {
      if (current.key !== columnKey) {
        return { key: columnKey, direction: 'desc' };
      }

      return {
        key: columnKey,
        direction: current.direction === 'asc' ? 'desc' : 'asc',
      };
    });
  };

  const handleColumnResizeStart = (
    column: (typeof CANDIDATE_COLUMNS)[number],
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = columnWidths[column.key] || column.defaultWidth;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const nextWidth = Math.max(column.minWidth, startWidth + moveEvent.clientX - startX);
      setColumnWidths((current) => ({
        ...current,
        [column.key]: nextWidth,
      }));
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const syncHorizontalScroll = (
    source: 'top' | 'list',
    event: React.UIEvent<HTMLDivElement>
  ) => {
    if (isSyncingScrollRef.current) {
      return;
    }

    const target = source === 'top' ? listScrollRef.current : topScrollRef.current;
    if (!target) {
      return;
    }

    isSyncingScrollRef.current = true;
    target.scrollLeft = event.currentTarget.scrollLeft;
    window.requestAnimationFrame(() => {
      isSyncingScrollRef.current = false;
    });
  };

  const handleApprove = (
    candidate: Candidate,
    reviewNotes: string,
    destination?: CandidateDestination
  ) => {
    const approvedDestination = destination || {
      target: candidate.suggestedTarget,
      category: candidate.suggestedCategory,
    };
    const score = candidate.analysisData?.avgBizScore ?? candidate.analysisData?.bizScore;
    const description = [
      candidate.reason,
      `来源数: ${getSourceCountLabel(candidate)}`,
      `来源例子: ${getSourceExamplesLabel(candidate)}`,
    ].join('\n');
    const alreadyExists = isLabelAlreadyInDestination(
      candidate.keyword,
      candidate.product,
      approvedDestination,
      lexicon.state
    );

    if (!alreadyExists && approvedDestination.target === 'shared') {
      lexicon.addSharedItem(approvedDestination.category, candidate.keyword, {
        description,
        score,
      });
    } else if (!alreadyExists) {
      lexicon.addProductItem(candidate.product, approvedDestination.category, candidate.keyword, {
        description,
        score,
      });
    }

    const destinationNote =
      destination && toDestinationValue(destination) !== toDestinationValue({
        target: candidate.suggestedTarget,
        category: candidate.suggestedCategory,
      })
        ? `改入 ${getDestinationLabelFromOption(destination)}`
        : '';
    const duplicateNote = alreadyExists ? '已在目标词库，未重复添加' : '';
    const finalNotes = [reviewNotes, destinationNote, duplicateNote].filter(Boolean).join('；');

    candidates.approveCandidateToLexicon(candidate.id, finalNotes, {
      target: approvedDestination.target,
      category: approvedDestination.category,
    });
  };

  const handleReject = (id: string, reviewNotes: string) => {
    candidates.rejectCandidate(id, reviewNotes);
  };

  const handleManualValidate = (candidate: Candidate) => {
    openGoogleValidation(candidate.keyword);
  };

  const handleBackfillSearchVolume = () => {
    const analysisResults = appDataRepository.loadAnalysisResults() || [];
    if (analysisResults.length === 0) {
      setVolumeBackfillMessage('没有找到已保存的分析结果。请先在 Analyze 页同步 Ads 搜索量并分析。');
      return;
    }

    let updatedCount = 0;
    let loadedCount = 0;
    let matchedCount = 0;
    const filteredIds = new Set(filtered.map((candidate) => candidate.id));

    candidates.candidates.forEach((candidate) => {
      if (!filteredIds.has(candidate.id) || candidate.reviewStatus !== 'pending') {
        return;
      }

      const backfill = getSearchVolumeBackfill(candidate, analysisResults);
      if (backfill.matchedCount === 0) {
        return;
      }

      matchedCount += 1;
      if (backfill.searchVolumeState === 'loaded') {
        loadedCount += 1;
      }
      updatedCount += 1;

      candidates.updateCandidate(candidate.id, (item) => ({
        ...item,
        analysisData: {
          bizScore: item.analysisData?.bizScore ?? 0,
          productMatch: item.analysisData?.productMatch ?? item.product,
          fitTag: item.analysisData?.fitTag ?? 'manual',
          shortReason: item.analysisData?.shortReason ?? item.reason,
          ...item.analysisData,
          searchVolume: backfill.searchVolume,
          searchVolumeLabel: backfill.searchVolumeLabel,
          searchVolumeState: backfill.searchVolumeState,
          competitionLabel: backfill.competitionLabel,
          cpcLabel: backfill.cpcLabel,
          totalSearchVolume: backfill.totalSearchVolume,
          maxSearchVolume: backfill.maxSearchVolume,
          searchVolumeExamples: backfill.searchVolumeExamples,
        },
      }));
    });

    setVolumeBackfillMessage(
      `搜索量补写完成：当前筛选匹配 ${matchedCount} 条，更新 ${updatedCount} 条，其中 ${loadedCount} 条有 Ads 搜索量。`
    );
  };

  const handleCopyCandidateAdsKeywords = async (mode: 'missing' | 'all' = 'missing') => {
    const sourceCandidates =
      mode === 'all'
        ? filtered.filter((candidate) => candidate.reviewStatus === 'pending')
        : candidateAdsTargets;
    const keywords = sourceCandidates.map((candidate) => candidate.keyword);
    if (keywords.length === 0) {
      setVolumeBackfillMessage(
        mode === 'all'
          ? '当前筛选没有可复制的 Pending 候选短语。'
          : '当前筛选没有需要查 Ads 搜索量的候选短语。'
      );
      return;
    }

    try {
      await navigator.clipboard.writeText(keywords.join('\n'));
      setVolumeBackfillMessage(
        `已复制 ${keywords.length} 个候选短语${
          mode === 'all' ? '（当前全部）' : '（未查量）'
        }。去 Ads 查搜索量后，用扩展同步回来，再点“从Ads写回候选”。`
      );
    } catch (_error) {
      setVolumeBackfillMessage('复制失败，请检查浏览器剪贴板权限。');
    }
  };

  const handlePullCandidateAdsVolume = async () => {
    setIsPullingCandidateAds(true);
    setVolumeBackfillMessage('');

    try {
      const response = await fetch(`${ADS_SYNC_BASE_URL}/api/extension/latest`);
      if (!response.ok) {
        throw new Error(`同步失败 (${response.status})`);
      }

      const payload = (await response.json()) as AdsSyncLatestResponse;
      const rows =
        payload.batch?.keywords
          .map((entry) => {
            const parsedVolume = parseSearchVolume(entry.searchVolume);
            return {
              keyword: normalizeLabel(entry.keyword),
              searchVolume: parsedVolume.value,
              searchVolumeLabel: parsedVolume.label,
              competitionLabel: entry.competition?.trim() || null,
              cpcLabel: entry.cpc?.trim() || null,
            };
          })
          .filter((row) => row.keyword.length > 0) || [];

      if (rows.length === 0) {
        setVolumeBackfillMessage('还没有从 Ads 同步回来的候选短语搜索量。');
        return;
      }

      const rowsByKeyword = rows.reduce<Record<string, (typeof rows)[number]>>((acc, row) => {
        acc[row.keyword] = row;
        return acc;
      }, {});
      let matchedCount = 0;
      let loadedCount = 0;
      const filteredIds = new Set(filtered.map((candidate) => candidate.id));

      candidates.candidates.forEach((candidate) => {
        if (!filteredIds.has(candidate.id)) {
          return;
        }

        const row = rowsByKeyword[normalizeLabel(candidate.keyword)];
        if (!row) {
          return;
        }

        matchedCount += 1;
        const hasVolume = row.searchVolume !== null || !!row.searchVolumeLabel;
        if (hasVolume) {
          loadedCount += 1;
        }

        candidates.updateCandidate(candidate.id, (item) => ({
          ...item,
          analysisData: {
            bizScore: item.analysisData?.bizScore ?? 0,
            productMatch: item.analysisData?.productMatch ?? item.product,
            fitTag: item.analysisData?.fitTag ?? 'manual',
            shortReason: item.analysisData?.shortReason ?? item.reason,
            ...item.analysisData,
            searchVolume: row.searchVolume,
            searchVolumeLabel: row.searchVolumeLabel,
            searchVolumeState: hasVolume ? 'loaded' : 'attempted_empty',
            competitionLabel: row.competitionLabel,
            cpcLabel: row.cpcLabel,
            totalSearchVolume: row.searchVolume,
            maxSearchVolume: row.searchVolume,
            searchVolumeExamples: [
              `${candidate.keyword}: ${row.searchVolumeLabel ?? row.searchVolume ?? '无数据'}`,
            ],
          },
        }));
      });

      setVolumeBackfillMessage(
        `Ads 精确写回完成：匹配 ${matchedCount} 个候选短语，其中 ${loadedCount} 个有搜索量。`
      );
    } catch (error) {
      setVolumeBackfillMessage(
        error instanceof Error
          ? `从 Ads 写回失败：${error.message}。请确认 npm run sync-server 正在运行。`
          : '从 Ads 写回失败，请确认本地同步服务正在运行。'
      );
    } finally {
      setIsPullingCandidateAds(false);
    }
  };

  const handleUndoReview = (candidate: Candidate) => {
    const nextCandidates = candidates.candidates.map((item) =>
      item.id === candidate.id
        ? {
            ...item,
            reviewStatus: 'pending' as const,
            reviewedAt: undefined,
            reviewNotes: '已回撤到待处理',
            approvedDestination: undefined,
          }
        : item
    );

    candidates.replaceCandidates(nextCandidates);
  };

  const handleClearCurrentPage = () => {
    if (filtered.length === 0) {
      return;
    }

    if (!window.confirm(`清理当前页面显示的 ${filtered.length} 条候选？这个操作会从候选库删除它们。`)) {
      return;
    }

    void requestLocalServerBackup('before:clear-candidate-page');
    filtered.forEach((candidate) => candidates.deleteCandidate(candidate.id));
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerTitleGroup}>
          <h1 className={styles.title}>Lexicon Candidates</h1>
          <span className={styles.workspaceTag}>{workspace.getCurrentWorkspaceDisplay()}</span>
        </div>
        <p className={styles.subtitle}>
          从分析结果里拆出的可复用短语。先看来源证据，再人工批准进入 Core / Applications / Specs / Intent。
        </p>
      </div>

      <div className={styles.summaryGrid}>
        <SummaryCard
          label="全部候选"
          value={summaryStats.all}
          color="#667eea"
          active={summaryFilter === 'all'}
          onClick={() => setSummaryFilter('all')}
        />
        <SummaryCard
          label="建议入库"
          value={summaryStats.pending}
          color="#2f855a"
          active={summaryFilter === 'pending'}
          onClick={() => setSummaryFilter('pending')}
        />
        <SummaryCard
          label="已在库"
          value={summaryStats.alreadyInLexicon}
          color="#4a5568"
          active={summaryFilter === 'alreadyInLexicon'}
          onClick={() => setSummaryFilter('alreadyInLexicon')}
        />
        <SummaryCard
          label="推荐Core"
          value={summaryStats.core}
          color="#3182ce"
          active={summaryFilter === 'core'}
          onClick={() => setSummaryFilter('core')}
        />
        <SummaryCard
          label="Applications"
          value={summaryStats.applications}
          color="#2f9e62"
          active={summaryFilter === 'applications'}
          onClick={() => setSummaryFilter('applications')}
        />
        <SummaryCard
          label="Specs"
          value={summaryStats.specs}
          color="#805ad5"
          active={summaryFilter === 'specs'}
          onClick={() => setSummaryFilter('specs')}
        />
        <SummaryCard
          label="Intent"
          value={summaryStats.intent}
          color="#ed8936"
          active={summaryFilter === 'intent'}
          onClick={() => setSummaryFilter('intent')}
        />
        <SummaryCard
          label="已忽略"
          value={summaryStats.ignored}
          color="#f56565"
          active={summaryFilter === 'ignored'}
          onClick={() => setSummaryFilter('ignored')}
        />
      </div>

      <div className={styles.filters}>
        <div className={styles.filterGroup}>
          <label className={styles.filterLabel}>Status</label>
          <select
            value={candidates.statusFilter}
            onChange={(e) => candidates.setStatusFilter(e.target.value as any)}
            className={styles.select}
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">In Lexicon</option>
            <option value="rejected">Ignored</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div className={styles.filterGroup}>
          <label className={styles.filterLabel}>Product</label>
          <select
            value={candidates.productFilter}
            onChange={(e) => candidates.setProductFilter(e.target.value)}
            className={styles.select}
          >
            <option value="all">All Products</option>
            {products.map((product) => (
              <option key={product} value={product}>
                {product.charAt(0).toUpperCase() + product.slice(1)}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.filterGroup}>
          <label className={styles.filterLabel}>Target</label>
          <select
            value={targetFilter}
            onChange={(event) => setTargetFilter(event.target.value)}
            className={styles.select}
          >
            <option value="all">All Targets</option>
            <option value="product">Product</option>
            <option value="shared">Shared</option>
          </select>
        </div>

        <div className={styles.filterGroup}>
          <label className={styles.filterLabel}>Category</label>
          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            className={styles.select}
          >
            <option value="all">All Categories</option>
            <option value="core">Core</option>
            <option value="applications">Applications</option>
            <option value="specs">Specs</option>
            <option value="intent">Intent</option>
            <option value="standards">Standards</option>
          </select>
        </div>

        <div className={styles.stats}>
          <div className={styles.statItem}>
            <span className={styles.statLabel}>当前显示</span>
            <span className={styles.statValue}>{filtered.length}</span>
          </div>
          <div className={styles.statItem}>
            <span className={styles.statLabel}>剩余总数</span>
            <span className={styles.statValue}>{workspaceCandidates.length}</span>
          </div>
          <div className={styles.statItem}>
            <span className={styles.statLabel}>In Lexicon</span>
            <span className={styles.statValue}>{candidates.getCandidatesByStatus(workspace.current, 'approved').length}</span>
          </div>
          <div className={styles.statItem}>
            <span className={styles.statLabel}>列筛选</span>
            <span className={styles.statValue}>{activeColumnFilterCount}</span>
          </div>
        </div>

        <div className={styles.viewToggle}>
          <button
            type="button"
            className={`${styles.viewButton} ${viewMode === 'list' ? styles.viewButtonActive : ''}`}
            onClick={() => setViewMode('list')}
          >
            List
          </button>
          <button
            type="button"
            className={`${styles.viewButton} ${viewMode === 'cards' ? styles.viewButtonActive : ''}`}
            onClick={() => setViewMode('cards')}
          >
            Cards
          </button>
        </div>

        <div ref={columnToolbarRef} className={styles.reserveColumnToolbar}>
          <button
            type="button"
            className={styles.columnPickerButton}
            onClick={() => setShowColumnPicker((current) => !current)}
            title="选择显示列"
          >
            ⚙
          </button>
          {activeColumnFilterCount > 0 && (
            <button
              type="button"
              className={styles.columnPickerButton}
              onClick={clearColumnFilters}
              title="清空表头筛选"
            >
              ⌧
            </button>
          )}
          {showColumnPicker && (
            <div className={styles.columnPickerPanel}>
              {CANDIDATE_COLUMNS.map((column) => (
                <label key={column.key} className={styles.columnPickerOption}>
                  <input
                    type="checkbox"
                    checked={visibleColumns.has(column.key)}
                    disabled={column.important}
                    onChange={() => toggleColumn(column.key)}
                  />
                  <span>{column.label}</span>
                  {column.important && <span className={styles.columnLock}>固定</span>}
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className={styles.tableActions}>
        <div className={styles.tableActionCopy}>
          <span className={styles.tableActionHint}>
            当前显示 {filtered.length} 条。表头可排序和筛选，人工验证会打开 Google 搜索页。
          </span>
          {volumeBackfillMessage && (
            <span className={styles.tableActionMessage}>{volumeBackfillMessage}</span>
          )}
        </div>
        <div className={styles.tableActionButtons}>
          <button
            type="button"
            className={styles.backfillVolumeButton}
            onClick={() => handleCopyCandidateAdsKeywords('missing')}
            disabled={candidateAdsTargets.length === 0}
            title="复制当前筛选下还没有 Ads 搜索量的候选短语，去 Google Ads 查这些短语本身的搜索量"
          >
            📋{candidateAdsTargets.length}
          </button>
          <button
            type="button"
            className={styles.backfillVolumeButton}
            onClick={() => handleCopyCandidateAdsKeywords('all')}
            disabled={filtered.length === 0}
            title="复制当前筛选下全部 Pending 候选短语，适合整批重新去 Ads 拿最新数据"
          >
            📋*
          </button>
          <button
            type="button"
            className={styles.backfillVolumeButton}
            onClick={handlePullCandidateAdsVolume}
            disabled={filtered.length === 0 || isPullingCandidateAds}
            title="从 Ads 扩展同步结果里，按候选短语精确匹配写回搜索量"
          >
            {isPullingCandidateAds ? '↺' : 'Ads'}
          </button>
          <button
            type="button"
            className={styles.backfillVolumeButtonSecondary}
            onClick={handleBackfillSearchVolume}
            disabled={filtered.length === 0}
            title="备用：用来源长关键词的 Ads 搜索量估算补写，不如候选短语本身准确"
          >
            ≈
          </button>
          <button
            type="button"
            className={styles.clearPageButton}
            onClick={handleClearCurrentPage}
            disabled={filtered.length === 0}
            title="清理当前页面数据"
          >
            ✕
          </button>
        </div>
      </div>

      {viewMode === 'list' && filtered.length > 0 && (
        <div
          ref={topScrollRef}
          className={styles.topHorizontalScroll}
          onScroll={(event) => syncHorizontalScroll('top', event)}
          aria-label="表格横向滚动条"
        >
          <div
            className={styles.topHorizontalScrollInner}
            style={{ width: `${listScrollWidth}px` }}
          />
        </div>
      )}

      <div
        ref={viewMode === 'list' ? listScrollRef : undefined}
        className={viewMode === 'list' ? styles.list : styles.grid}
        style={viewMode === 'list' ? { gridTemplateColumns: listGridTemplate } : undefined}
        onScroll={viewMode === 'list' ? (event) => syncHorizontalScroll('list', event) : undefined}
      >
        {filtered.length === 0 ? (
          <div className={styles.empty}>
            <p>暂无词库候选。先在分析页清理结果，再点击“提取词库候选”。</p>
          </div>
        ) : (
          viewMode === 'list' ? (
            <>
              <div className={styles.listHeader}>
                {visibleCandidateColumns.map((column) => (
                  <div key={column.key} className={styles.listHeaderCell}>
                    <button
                      type="button"
                      className={`${styles.headerSortButton} ${
                        sortState.key === column.key ? styles.headerSortButtonActive : ''
                      }`}
                      onClick={() => toggleSort(column.key)}
                      disabled={!SORTABLE_COLUMNS.has(column.key)}
                      title={SORTABLE_COLUMNS.has(column.key) ? '点击排序' : '此列不支持排序'}
                    >
                      <span>{column.label}</span>
                      {SORTABLE_COLUMNS.has(column.key) && (
                        <span className={styles.sortIndicator}>
                          {sortState.key === column.key
                            ? sortState.direction === 'asc'
                              ? '↑'
                              : '↓'
                            : '↕'}
                        </span>
                      )}
                    </button>
                    {FILTERABLE_COLUMNS.has(column.key) && (
                      <button
                        type="button"
                        className={`${styles.headerFilterButton} ${
                          columnFilters[column.key] ? styles.headerFilterButtonActive : ''
                        }`}
                        onClick={(event) => {
                          event.stopPropagation();
                          setOpenColumnFilter((current) =>
                            current === column.key ? null : column.key
                          );
                        }}
                        title="筛选此列"
                        aria-label={`筛选 ${column.label}`}
                      >
                        ▾
                      </button>
                    )}
                    {openColumnFilter === column.key && (
                      <ColumnFilterControl
                        columnKey={column.key}
                        value={columnFilters[column.key] || ''}
                        productOptions={productOptions}
                        onChange={updateColumnFilter}
                        onClose={() => setOpenColumnFilter(null)}
                      />
                    )}
                    <button
                      type="button"
                      className={styles.columnResizeHandle}
                      aria-label={`调整 ${column.label} 列宽`}
                      onMouseDown={(event) => handleColumnResizeStart(column, event)}
                    />
                  </div>
                ))}
              </div>
              {filtered.map((candidate) => (
                <CandidateListItem
                  key={candidate.id}
                  candidate={candidate}
                  lexiconState={lexicon.state}
                  visibleColumns={visibleColumns}
                  onApprove={handleApprove}
                  onReject={handleReject}
                  onUndo={handleUndoReview}
                  onValidate={handleManualValidate}
                />
              ))}
            </>
          ) : (
            filtered.map((candidate) => (
              <CandidateCard
                key={candidate.id}
                candidate={candidate}
                lexiconState={lexicon.state}
                onApprove={handleApprove}
                onReject={handleReject}
                onUndo={handleUndoReview}
                onValidate={handleManualValidate}
              />
            ))
          )
        )}
      </div>
    </div>
  );
};

export default CandidatePool;
