import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useLexicon } from '../context/LexiconContext';
import { APP_DATA_IMPORTED_EVENT, appDataRepository } from '../utils/dataRepository';
import { filterIgnoredAnalysisResults } from '../utils/analysisExclusions';
import { LexiconItem, LexiconState } from '../types/lexicon';
import {
  GroupTitleConfidence,
  GroupTitleSuggestion,
  GroupTitleSignal,
  KeywordAnalysisResult,
} from '../types/keywordAnalysis';
import styles from './GroupTitleWorkspace.module.css';

type ConfidenceFilter = 'all' | GroupTitleConfidence;
type SortDirection = 'asc' | 'desc';
type SortKey =
  | 'title'
  | 'charCount'
  | 'coverage'
  | 'readability'
  | 'count'
  | 'score'
  | 'volume'
  | 'confidence'
  | 'baseTitle';
type ColumnKey =
  | 'title'
  | 'charCount'
  | 'coverage'
  | 'readability'
  | 'count'
  | 'score'
  | 'volume'
  | 'confidence'
  | 'baseTitle'
  | 'action';

const ALIBABA_TITLE_LIMIT = 128;
const LONG_TITLE_THRESHOLD = 100;
const MIN_TITLE_CHAR_COUNT = 80;
const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'by',
  'for',
  'in',
  'of',
  'the',
  'to',
  'with',
]);
const LOW_VALUE_TITLE_TOKENS = new Set([
  'cheap',
  'cheapest',
  'discount',
  'free',
  'coupon',
]);

const CATEGORY_WEIGHTS = {
  core: 40,
  applications: 20,
  specs: 20,
  standards: 20,
} as const;

const MIN_QUALIFIED_TOKEN_LENGTH = 4;

const GROUP_TITLE_VISIBLE_COLUMNS_STORAGE_KEY = 'keywordFactory.groupTitle.visibleColumns';
const GROUP_TITLE_COLUMN_WIDTHS_STORAGE_KEY = 'keywordFactory.groupTitle.columnWidths';

interface AlibabaTitlePreview {
  title: string;
  charCount: number;
  withinLimit: boolean;
  coverageScore: number;
  readabilityScore: number;
  structuralScore: number;
  requiredCategories: Array<keyof typeof CATEGORY_WEIGHTS>;
  coveredCategories: Array<keyof typeof CATEGORY_WEIGHTS>;
  missingCategories: Array<keyof typeof CATEGORY_WEIGHTS>;
  coreKeywords: string[];
  coveredKeywords: string[];
  missingKeywords: string[];
  requiredPhrases: string[];
  optionalPhrases: string[];
}

interface GroupedTitleRow {
  key: string;
  baseTitle: string;
  confidence: GroupTitleConfidence;
  rationale: string;
  titleSuggestion: GroupTitleSuggestion;
  keywords: KeywordAnalysisResult[];
  avgBizScore: number;
  maxSearchVolume: number | null;
  totalSearchVolume: number | null;
  signalSummary: string;
  preview: AlibabaTitlePreview;
}

interface ColumnDefinition {
  key: ColumnKey;
  label: string;
  defaultWidth: number;
  minWidth: number;
  defaultVisible: boolean;
  important?: boolean;
  sortable?: boolean;
  filterType?: 'text' | 'number' | 'select';
}

type ColumnFilters = Partial<Record<ColumnKey, string>>;
const SYNC_SERVER_BASE_URL = import.meta.env.VITE_SYNC_SERVER_URL || 'http://localhost:3001';

interface TitlePolishConfig {
  provider: 'openai' | 'gemini';
  model: string;
  apiKey: string;
  hasApiKey: boolean;
}

const GROUP_TITLE_COLUMNS: ColumnDefinition[] = [
  {
    key: 'title',
    label: '推荐发品标题',
    defaultWidth: 380,
    minWidth: 260,
    defaultVisible: true,
    important: true,
    sortable: true,
    filterType: 'text',
  },
  {
    key: 'charCount',
    label: '字符数',
    defaultWidth: 90,
    minWidth: 76,
    defaultVisible: true,
    sortable: true,
    filterType: 'number',
  },
  {
    key: 'coverage',
    label: '覆盖率',
    defaultWidth: 84,
    minWidth: 70,
    defaultVisible: true,
    sortable: true,
    filterType: 'number',
  },
  {
    key: 'readability',
    label: '可读性',
    defaultWidth: 86,
    minWidth: 72,
    defaultVisible: true,
    sortable: true,
    filterType: 'number',
  },
  {
    key: 'count',
    label: '词数',
    defaultWidth: 72,
    minWidth: 60,
    defaultVisible: true,
    sortable: true,
    filterType: 'number',
  },
  {
    key: 'score',
    label: '均业务',
    defaultWidth: 84,
    minWidth: 68,
    defaultVisible: true,
    sortable: true,
    filterType: 'number',
  },
  {
    key: 'volume',
    label: '最高量',
    defaultWidth: 84,
    minWidth: 68,
    defaultVisible: true,
    sortable: true,
    filterType: 'number',
  },
  {
    key: 'confidence',
    label: '置信度',
    defaultWidth: 96,
    minWidth: 78,
    defaultVisible: false,
    sortable: true,
    filterType: 'select',
  },
  {
    key: 'baseTitle',
    label: '组标题',
    defaultWidth: 180,
    minWidth: 120,
    defaultVisible: false,
    sortable: true,
    filterType: 'text',
  },
  {
    key: 'action',
    label: '操作',
    defaultWidth: 110,
    minWidth: 92,
    defaultVisible: true,
    important: true,
  },
];

const DEFAULT_VISIBLE_COLUMNS = GROUP_TITLE_COLUMNS
  .filter((column) => column.defaultVisible)
  .map((column) => column.key);

const normalizeValue = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');

const tokenize = (value: string) => normalizeValue(value).split(' ').filter(Boolean);

const toStem = (token: string) => {
  if (token.endsWith('ies') && token.length > 4) {
    return `${token.slice(0, -3)}y`;
  }
  if (token.endsWith('es') && token.length > 4) {
    return token.slice(0, -2);
  }
  if (token.endsWith('s') && token.length > 3) {
    return token.slice(0, -1);
  }
  return token;
};

const normalizePhraseSignature = (value: string) =>
  tokenize(value)
    .filter((token) => !LOW_VALUE_TITLE_TOKENS.has(token))
    .map(toStem)
    .join(' ');

const titleCase = (value: string) =>
  value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) =>
      /^[A-Z0-9-]+$/.test(part)
        ? part
        : part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()
    )
    .join(' ');

const sanitizePhrase = (value: string) => {
  const tokens = value
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const seen = new Set<string>();
  const sanitized: string[] = [];

  tokens.forEach((token) => {
    const signature = toStem(token.toLowerCase());
    if (!signature || LOW_VALUE_TITLE_TOKENS.has(signature) || seen.has(signature)) {
      return;
    }

    seen.add(signature);
    sanitized.push(token);
  });

  return sanitized.join(' ');
};

const formatFallbackProduct = (product: string) =>
  product
    .trim()
    .split(/[\s\-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');

const getSafeGroupTitle = (result: KeywordAnalysisResult): GroupTitleSuggestion => {
  if (result.groupTitle) {
    return result.groupTitle;
  }

  const label = formatFallbackProduct(result.product);
  return {
    title: label,
    confidence: 'low',
    rationale: '旧结果缺少自动组标题，已回退到产品名',
    signals: [
      {
        category: 'core',
        label,
        normalizedLabel: normalizeValue(result.product),
        source: 'fallback',
      },
    ],
  };
};

const confidenceWeight: Record<GroupTitleConfidence, number> = {
  low: 1,
  medium: 2,
  high: 3,
};

const getDominantConfidence = (items: GroupTitleSuggestion[]): GroupTitleConfidence =>
  items.reduce<GroupTitleConfidence>(
    (best, current) =>
      confidenceWeight[current.confidence] > confidenceWeight[best] ? current.confidence : best,
    'low'
  );

const getSignalSummary = (groupTitle: GroupTitleSuggestion) =>
  groupTitle.signals.map((signal) => `${signal.category}: ${signal.label}`).join(' / ');

const mergeSignals = (...groups: GroupTitleSignal[][]) => {
  const merged = new Map<string, GroupTitleSignal>();

  groups.flat().forEach((signal) => {
    const key = `${signal.category}:${signal.normalizedLabel}`;
    if (!merged.has(key)) {
      merged.set(key, signal);
    }
  });

  return Array.from(merged.values());
};

const buildMergedSuggestion = (rows: GroupedTitleRow[]): GroupTitleSuggestion => {
  const mergedSignals = mergeSignals(...rows.map((row) => row.titleSuggestion.signals));
  const coreSignal = mergedSignals.find((signal) => signal.category === 'core');
  const applicationSignal = mergedSignals.find((signal) => signal.category === 'applications');
  const specSignal = mergedSignals.find((signal) => signal.category === 'specs');
  const standardSignal = mergedSignals.find((signal) => signal.category === 'standards');

  const title = dedupePhrases([
    coreSignal?.label || '',
    applicationSignal?.label || '',
    specSignal?.label || '',
    standardSignal?.label || '',
  ])
    .map((item) => titleCase(item))
    .join(' ')
    .trim() || rows[0].titleSuggestion.title;

  return {
    title,
    confidence: rows.reduce<GroupTitleConfidence>(
      (best, row) =>
        confidenceWeight[row.titleSuggestion.confidence] > confidenceWeight[best]
          ? row.titleSuggestion.confidence
          : best,
      'low'
    ),
    rationale: `${rows.length} 个短标题按同 core + 同 application 自动合并`,
    signals: mergedSignals,
  };
};

const getShortMergeKey = (groupTitle: GroupTitleSuggestion) => {
  const core = getSignalByCategory(groupTitle.signals, 'core')?.normalizedLabel || '';
  const application = getSignalByCategory(groupTitle.signals, 'applications')?.normalizedLabel || '';

  if (!core || !application) {
    return null;
  }

  return `${core}::${application}`;
};

const loadResults = () =>
  filterIgnoredAnalysisResults(appDataRepository.loadAnalysisResults() || []);

const getSignalByCategory = (
  signals: GroupTitleSignal[],
  category: GroupTitleSignal['category']
) => signals.find((signal) => signal.category === category);

const getCategorySignalMap = (groupTitle: GroupTitleSuggestion) => ({
  core: getSignalByCategory(groupTitle.signals, 'core')?.label || '',
  applications: getSignalByCategory(groupTitle.signals, 'applications')?.label || '',
  specs: getSignalByCategory(groupTitle.signals, 'specs')?.label || '',
  standards: getSignalByCategory(groupTitle.signals, 'standards')?.label || '',
});

const dedupePhrases = (values: string[]) => {
  const seen = new Set<string>();

  return values.filter((value) => {
    const normalized = normalizePhraseSignature(value);
    if (!normalized || seen.has(normalized)) {
      return false;
    }

    seen.add(normalized);
    return true;
  });
};

const isRedundantAgainstPhrase = (phrase: string, accepted: string) => {
  const phraseTokens = normalizePhraseSignature(phrase).split(' ').filter(Boolean);
  const acceptedTokens = normalizePhraseSignature(accepted).split(' ').filter(Boolean);

  if (phraseTokens.length === 0 || acceptedTokens.length === 0) {
    return false;
  }

  if (normalizePhraseSignature(phrase) === normalizePhraseSignature(accepted)) {
    return true;
  }

  if (phraseTokens.length <= acceptedTokens.length) {
    const phraseJoined = phraseTokens.join(' ');
    const acceptedJoined = acceptedTokens.join(' ');
    if (acceptedJoined.includes(phraseJoined)) {
      return true;
    }
  }

  return hasHeavyOverlap(phrase, accepted) && phraseTokens.length <= acceptedTokens.length;
};

const collectOrderedCategoryPhrases = (primary: string, matches: string[]) =>
  dedupePhrases([primary, ...matches])
    .map((value) => sanitizePhrase(titleCase(value)))
    .filter(Boolean)
    .reduce<string[]>((accepted, phrase) => {
      if (accepted.some((item) => isRedundantAgainstPhrase(phrase, item))) {
        return accepted;
      }

      return [...accepted, phrase];
    }, []);

const getRankedKeywords = (keywords: KeywordAnalysisResult[]) =>
  [...keywords].sort((left, right) => {
    const volumeDelta = (right.searchVolume ?? -1) - (left.searchVolume ?? -1);
    if (volumeDelta !== 0) {
      return volumeDelta;
    }

    return right.bizScore - left.bizScore;
  });

const findLexiconMatches = (
  keywords: KeywordAnalysisResult[],
  items: LexiconItem[]
) => {
  const rankedKeywords = getRankedKeywords(keywords);

  return items
    .map((item) => {
      const normalizedLabel = normalizeValue(item.label);
      if (!normalizedLabel) {
        return null;
      }

      const matchedKeyword = rankedKeywords.find((keyword) =>
        normalizeValue(keyword.keyword).includes(normalizedLabel)
      );
      if (!matchedKeyword) {
        return null;
      }

      return {
        label: item.label,
        score: matchedKeyword.bizScore,
        tokenCount: tokenize(item.label).length,
      };
    })
    .filter((item): item is { label: string; score: number; tokenCount: number } => item !== null)
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }
      if (right.tokenCount !== left.tokenCount) {
        return right.tokenCount - left.tokenCount;
      }
      return right.label.length - left.label.length;
    })
    .map((item) => item.label);
};

const collectKeywordPool = (groupTitle: GroupTitleSuggestion, keywords: KeywordAnalysisResult[]) => {
  const core = getSignalByCategory(groupTitle.signals, 'core')?.label;
  const application = getSignalByCategory(groupTitle.signals, 'applications')?.label;
  const spec = getSignalByCategory(groupTitle.signals, 'specs')?.label;
  const standard = getSignalByCategory(groupTitle.signals, 'standards')?.label;
  const intent = getSignalByCategory(groupTitle.signals, 'intent')?.label;

  const topKeywordPhrases = getRankedKeywords(keywords)
    .slice(0, 12)
    .map((item) => item.keyword);

  return dedupePhrases([
    core || '',
    application || '',
    spec || '',
    standard || '',
    intent || '',
    ...topKeywordPhrases,
  ]);
};

const getKeywordStructureFragments = (keywords: KeywordAnalysisResult[]) =>
  dedupePhrases(
    getRankedKeywords(keywords)
      .slice(0, 16)
      .flatMap((item) => {
        const tokens = tokenize(item.keyword).filter(
          (token) => !STOP_WORDS.has(token) && token.length >= MIN_QUALIFIED_TOKEN_LENGTH
        );
        if (tokens.length < 2) {
          return [];
        }

        const fragments: string[] = [];
        if (tokens.length >= 2) {
          fragments.push(tokens.slice(0, 2).join(' '));
        }
        if (tokens.length >= 3) {
          fragments.push(tokens.slice(0, 3).join(' '));
        }
        if (tokens.length >= 4) {
          fragments.push(tokens.slice(0, 4).join(' '));
        }

        return fragments;
      })
  );

const getCoveredRequiredCategories = (
  phrase: string,
  groupTitle: GroupTitleSuggestion
): Array<keyof typeof CATEGORY_WEIGHTS> => {
  const categorySignals = getCategorySignalMap(groupTitle);

  return (Object.keys(CATEGORY_WEIGHTS) as Array<keyof typeof CATEGORY_WEIGHTS>).filter(
    (category) => {
      const signal = categorySignals[category];
      return signal ? isPhraseCovered(phrase, signal) : false;
    }
  );
};

const hasHeavyOverlap = (left: string, right: string) => {
  const leftTokens = normalizePhraseSignature(left).split(' ').filter(Boolean);
  const rightTokens = normalizePhraseSignature(right).split(' ').filter(Boolean);
  if (leftTokens.length === 0 || rightTokens.length === 0) {
    return false;
  }

  const overlapCount = leftTokens.filter((token) => rightTokens.includes(token)).length;
  const minLength = Math.min(leftTokens.length, rightTokens.length);
  return overlapCount / minLength >= 0.6;
};

const appendReadableSegmentIfFits = (
  currentTitle: string,
  phrase: string,
  existingSegments: string[]
) => {
  const sanitizedPhrase = sanitizePhrase(titleCase(phrase));
  if (
    !sanitizedPhrase ||
    isPhraseCovered(currentTitle, sanitizedPhrase) ||
    existingSegments.some((segment) => hasHeavyOverlap(segment, sanitizedPhrase))
  ) {
    return currentTitle;
  }

  const candidate = `${currentTitle} ${sanitizedPhrase}`.trim();
  if (candidate.length <= ALIBABA_TITLE_LIMIT) {
    return candidate;
  }

  return currentTitle;
};

const isPhraseCovered = (title: string, phrase: string) =>
  normalizeValue(title).includes(normalizeValue(phrase));

const appendPhraseIfFits = (currentTitle: string, phrase: string) => {
  const normalizedPhrase = normalizeValue(phrase);
  if (!normalizedPhrase || isPhraseCovered(currentTitle, phrase)) {
    return currentTitle;
  }

  const candidate = `${currentTitle} ${titleCase(phrase)}`.trim();
  if (candidate.length <= ALIBABA_TITLE_LIMIT) {
    return candidate;
  }

  return currentTitle;
};

const fitSegmentsToLimit = (segments: string[]) => {
  const nextSegments = [...segments];
  while (nextSegments.length > 0) {
    const title = nextSegments
      .map((item) => sanitizePhrase(titleCase(item)))
      .filter(Boolean)
      .join(' ')
      .trim();

    if (title.length <= ALIBABA_TITLE_LIMIT) {
      return title;
    }

    nextSegments.pop();
  }

  return '';
};

const enrichTitleFromKeywordFragments = (
  baseSegments: string[],
  keywords: KeywordAnalysisResult[]
) => {
  const fragments = getKeywordStructureFragments(keywords);
  const acceptedSegments = [...baseSegments];
  let title = fitSegmentsToLimit(acceptedSegments);

  for (const fragment of fragments) {
    const nextTitle = appendReadableSegmentIfFits(title, fragment, acceptedSegments);
    if (nextTitle !== title) {
      acceptedSegments.push(fragment);
      title = nextTitle;
    }

    if (title.length >= MIN_TITLE_CHAR_COUNT) {
      break;
    }
  }

  return title;
};

const getCoveredCategoryCandidates = (
  title: string,
  categoryCandidates: Record<keyof typeof CATEGORY_WEIGHTS, string[]>
) =>
  (Object.keys(categoryCandidates) as Array<keyof typeof CATEGORY_WEIGHTS>).filter((category) =>
    categoryCandidates[category].some((phrase) => isPhraseCovered(title, phrase))
  );

const buildAlibabaTitle = (
  groupTitle: GroupTitleSuggestion,
  keywords: KeywordAnalysisResult[],
  lexiconState: LexiconState,
  product: string
): AlibabaTitlePreview => {
  const pool = collectKeywordPool(groupTitle, keywords);
  const productLexicon = lexiconState.products[product];
  const coreMatches = findLexiconMatches(keywords, productLexicon?.core || []);
  const appMatches = findLexiconMatches(
    keywords,
    [...(productLexicon?.applications || []), ...lexiconState.shared.applications]
  );
  const specMatches = findLexiconMatches(
    keywords,
    [...(productLexicon?.specs || []), ...lexiconState.shared.specs]
  );
  const standardMatches = findLexiconMatches(
    keywords,
    [...(productLexicon?.standards || []), ...lexiconState.shared.standards]
  );
  const intentMatches = findLexiconMatches(keywords, lexiconState.shared.intent);

  const coreCandidates = collectOrderedCategoryPhrases(
    getSignalByCategory(groupTitle.signals, 'core')?.label || coreMatches[0] || pool[0] || '',
    coreMatches
  );
  const appCandidates = collectOrderedCategoryPhrases(
    getSignalByCategory(groupTitle.signals, 'applications')?.label || '',
    appMatches
  );
  const specCandidates = collectOrderedCategoryPhrases(
    getSignalByCategory(groupTitle.signals, 'specs')?.label || '',
    specMatches
  );
  const standardCandidates = collectOrderedCategoryPhrases(
    getSignalByCategory(groupTitle.signals, 'standards')?.label || '',
    standardMatches
  );
  const intentCandidates = collectOrderedCategoryPhrases(
    getSignalByCategory(groupTitle.signals, 'intent')?.label || '',
    intentMatches
  );

  const core = coreCandidates[0] || '';
  const orderedSegments = dedupePhrases([
    core,
    ...standardCandidates,
    ...appCandidates,
    ...specCandidates,
    ...intentCandidates,
  ]).filter(Boolean);
  let title = fitSegmentsToLimit(orderedSegments);

  if (!title) {
    title = sanitizePhrase(titleCase(groupTitle.title));
  }

  const requiredCategories: Array<keyof typeof CATEGORY_WEIGHTS> = [
    'core',
    'applications',
    'specs',
    'standards',
  ];
  if (title.length < MIN_TITLE_CHAR_COUNT) {
    title = enrichTitleFromKeywordFragments(orderedSegments, keywords) || title;
  }

  const categoryCandidates = {
    core: coreCandidates,
    applications: appCandidates,
    specs: specCandidates,
    standards: standardCandidates,
  };
  const finalCoveredCategories = getCoveredCategoryCandidates(title, categoryCandidates);
  const missingCategories = requiredCategories.filter(
    (category) => !finalCoveredCategories.includes(category)
  );

  const normalizedPool = Array.from(
    new Set(
      pool
        .map((phrase) => normalizeValue(phrase))
        .filter((phrase) => phrase && !STOP_WORDS.has(phrase))
    )
  );
  const normalizedTitle = normalizeValue(title);
  const coveredKeywords = normalizedPool.filter((phrase) => normalizedTitle.includes(phrase));
  const missingKeywords = normalizedPool.filter((phrase) => !normalizedTitle.includes(phrase));

  const totalRequiredWeight = requiredCategories.reduce(
    (sum, category) => sum + CATEGORY_WEIGHTS[category],
    0
  );
  const coveredRequiredWeight = finalCoveredCategories.reduce(
    (sum, category) => sum + CATEGORY_WEIGHTS[category],
    0
  );
  const keywordExpansionBonus = Math.min(
    20,
    normalizedPool.length === 0 ? 20 : Math.round((coveredKeywords.length / normalizedPool.length) * 20)
  );
  const coverageScore = Math.min(
    100,
    Math.round((coveredRequiredWeight / totalRequiredWeight) * 80) + keywordExpansionBonus
  );

  const charCount = title.length;
  const duplicatePenalty =
    new Set(tokenize(title)).size <= Math.max(3, Math.floor(tokenize(title).length * 0.7)) ? 14 : 0;
  const lengthPenalty =
    charCount < 80 ? 24 : charCount < LONG_TITLE_THRESHOLD ? 12 : charCount > ALIBABA_TITLE_LIMIT ? 35 : 0;
  const longTitleStructurePenalty =
    charCount >= LONG_TITLE_THRESHOLD && missingCategories.length > 0 ? 28 : 0;
  const categoryPenalty =
    missingCategories.length === 0 ? 0 : missingCategories.length === 1 ? 10 : missingCategories.length * 18;
  const readabilityScore = Math.max(
    0,
    100 - lengthPenalty - duplicatePenalty - longTitleStructurePenalty - categoryPenalty
  );
  const structuralScore = Math.max(
    0,
    100 - Math.round((missingCategories.length / requiredCategories.length) * 100)
  );
  const requiredPhrases = dedupePhrases(
    [core, ...appCandidates, ...specCandidates, ...standardCandidates].filter((phrase) =>
      isPhraseCovered(title, phrase)
    )
  );
  const optionalPhrases = dedupePhrases([
    ...orderedSegments.filter((phrase) => !requiredPhrases.includes(phrase)),
    ...getKeywordStructureFragments(keywords),
  ]).filter((phrase) => !requiredPhrases.includes(phrase));

  return {
    title,
    charCount,
    withinLimit: charCount <= ALIBABA_TITLE_LIMIT,
    coverageScore,
    readabilityScore,
    structuralScore,
    requiredCategories,
    coveredCategories: finalCoveredCategories,
    missingCategories,
    coreKeywords: pool.slice(0, 8),
    coveredKeywords: coveredKeywords.slice(0, 8).map((phrase) => titleCase(phrase)),
    missingKeywords: missingKeywords.slice(0, 6).map((phrase) => titleCase(phrase)),
    requiredPhrases,
    optionalPhrases,
  };
};

const loadStoredVisibleColumns = () => {
  try {
    const rawValue = window.localStorage.getItem(GROUP_TITLE_VISIBLE_COLUMNS_STORAGE_KEY);
    if (!rawValue) {
      return new Set(DEFAULT_VISIBLE_COLUMNS);
    }

    const storedColumns = JSON.parse(rawValue);
    if (!Array.isArray(storedColumns)) {
      return new Set(DEFAULT_VISIBLE_COLUMNS);
    }

    const availableColumns = new Set(GROUP_TITLE_COLUMNS.map((column) => column.key));
    const validColumns = storedColumns.filter((column): column is ColumnKey =>
      availableColumns.has(column)
    );
    const importantColumns = GROUP_TITLE_COLUMNS
      .filter((column) => column.important)
      .map((column) => column.key);

    return new Set([...importantColumns, ...validColumns]);
  } catch (_error) {
    return new Set(DEFAULT_VISIBLE_COLUMNS);
  }
};

const loadStoredColumnWidths = () => {
  const defaultWidths = GROUP_TITLE_COLUMNS.reduce(
    (acc, column) => ({ ...acc, [column.key]: column.defaultWidth }),
    {} as Record<ColumnKey, number>
  );

  try {
    const rawValue = window.localStorage.getItem(GROUP_TITLE_COLUMN_WIDTHS_STORAGE_KEY);
    if (!rawValue) {
      return defaultWidths;
    }

    const storedWidths = JSON.parse(rawValue);
    if (!storedWidths || typeof storedWidths !== 'object') {
      return defaultWidths;
    }

    return GROUP_TITLE_COLUMNS.reduce((acc, column) => {
      const storedWidth = Number(storedWidths[column.key]);
      return {
        ...acc,
        [column.key]: Number.isFinite(storedWidth) && storedWidth >= column.minWidth
          ? storedWidth
          : column.defaultWidth,
      };
    }, {} as Record<ColumnKey, number>);
  } catch (_error) {
    return defaultWidths;
  }
};

const normalizeFilterText = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');

const getColumnValue = (row: GroupedTitleRow, column: ColumnKey) => {
  switch (column) {
    case 'title':
      return row.preview.title;
    case 'charCount':
      return String(row.preview.charCount);
    case 'coverage':
      return String(row.preview.coverageScore);
    case 'readability':
      return String(row.preview.readabilityScore);
    case 'count':
      return String(row.keywords.length);
    case 'score':
      return String(Math.round(row.avgBizScore));
    case 'volume':
      return String(row.maxSearchVolume ?? '');
    case 'confidence':
      return row.confidence;
    case 'baseTitle':
      return row.baseTitle;
    case 'action':
    default:
      return '';
  }
};

const matchesColumnFilter = (row: GroupedTitleRow, column: ColumnKey, filterValue: string) => {
  const value = filterValue.trim();
  if (!value || value === 'all') {
    return true;
  }

  switch (column) {
    case 'charCount':
    case 'coverage':
    case 'readability':
    case 'count':
    case 'score':
    case 'volume': {
      const minValue = Number(value);
      const columnValue = Number(getColumnValue(row, column));
      return Number.isNaN(minValue) || columnValue >= minValue;
    }
    case 'confidence':
      return row.confidence === value;
    case 'title':
    case 'baseTitle':
    default:
      return normalizeFilterText(getColumnValue(row, column)).includes(normalizeFilterText(value));
  }
};

interface ColumnFilterControlProps {
  column: ColumnKey;
  value: string;
  onChange: (column: ColumnKey, value: string) => void;
  onClose: () => void;
}

const ColumnFilterControl: React.FC<ColumnFilterControlProps> = ({
  column,
  value,
  onChange,
  onClose,
}) => {
  const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    onChange(column, event.target.value);
  };

  const clearFilter = () => {
    onChange(column, '');
    onClose();
  };

  const stopClick = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
  };

  if (column === 'confidence') {
    return (
      <div className={styles.headerFilterPopover} onClick={stopClick}>
        <select
          className={styles.headerFilterSelect}
          value={value || 'all'}
          onChange={handleChange}
        >
          <option value="all">全部</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <button type="button" className={styles.headerFilterClear} onClick={clearFilter}>
          清空
        </button>
      </div>
    );
  }

  const isNumberColumn = ['charCount', 'coverage', 'readability', 'count', 'score', 'volume'].includes(column);
  const placeholders: Partial<Record<ColumnKey, string>> = {
    title: '包含...',
    baseTitle: '包含...',
    charCount: '>=',
    coverage: '>=',
    readability: '>=',
    count: '>=',
    score: '>=',
    volume: '>=',
  };

  return (
    <div className={styles.headerFilterPopover} onClick={stopClick}>
      <input
        className={styles.headerFilterInput}
        type={isNumberColumn ? 'number' : 'text'}
        value={value || ''}
        min={isNumberColumn ? 0 : undefined}
        placeholder={placeholders[column] || '筛选'}
        onChange={handleChange}
        autoFocus
      />
      <button type="button" className={styles.headerFilterClear} onClick={clearFilter}>
        清空
      </button>
    </div>
  );
};

export const GroupTitleWorkspace: React.FC = () => {
  const workspace = useWorkspace();
  const lexicon = useLexicon();
  const [results, setResults] = useState<KeywordAnalysisResult[]>(() => loadResults());
  const [query, setQuery] = useState('');
  const [confidenceFilter, setConfidenceFilter] = useState<ConfidenceFilter>('all');
  const [copiedTitle, setCopiedTitle] = useState('');
  const [sortState, setSortState] = useState<{ key: SortKey; direction: SortDirection }>({
    key: 'coverage',
    direction: 'desc',
  });
  const [visibleColumns, setVisibleColumns] = useState<Set<ColumnKey>>(loadStoredVisibleColumns);
  const [columnWidths, setColumnWidths] = useState<Record<ColumnKey, number>>(loadStoredColumnWidths);
  const [columnFilters, setColumnFilters] = useState<ColumnFilters>({});
  const [openColumnFilter, setOpenColumnFilter] = useState<ColumnKey | null>(null);
  const [showColumnPicker, setShowColumnPicker] = useState(false);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [aiPolishedTitles, setAiPolishedTitles] = useState<Record<string, string>>({});
  const [aiPolishLoadingKey, setAiPolishLoadingKey] = useState<string | null>(null);
  const [aiPolishError, setAiPolishError] = useState<string | null>(null);
  const [showAiSettings, setShowAiSettings] = useState(false);
  const [aiConfig, setAiConfig] = useState<TitlePolishConfig>({
    provider: 'openai',
    model: 'gpt-5',
    apiKey: '',
    hasApiKey: false,
  });
  const [aiConfigSaving, setAiConfigSaving] = useState(false);
  const columnToolbarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const refresh = () => setResults(loadResults());
    window.addEventListener(APP_DATA_IMPORTED_EVENT, refresh);
    window.addEventListener('storage', refresh);

    return () => {
      window.removeEventListener(APP_DATA_IMPORTED_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  useEffect(() => {
    const loadAiConfig = async () => {
      try {
        const response = await fetch(`${SYNC_SERVER_BASE_URL}/api/title-polish-config`);
        if (!response.ok) {
          return;
        }

        const payload = await response.json();
        setAiConfig((current) => ({
          ...current,
          provider: payload.provider === 'gemini' ? 'gemini' : 'openai',
          model:
            typeof payload.model === 'string' && payload.model.trim().length > 0
              ? payload.model.trim()
              : current.provider === 'gemini'
                ? 'gemini-2.5-flash'
                : 'gpt-5',
          hasApiKey: !!payload.hasApiKey,
          apiKey: '',
        }));
      } catch (_error) {
        // Keep local defaults if config endpoint is unavailable.
      }
    };

    void loadAiConfig();
  }, []);

  useEffect(() => {
    if (!copiedTitle) {
      return;
    }

    const timer = window.setTimeout(() => setCopiedTitle(''), 1800);
    return () => window.clearTimeout(timer);
  }, [copiedTitle]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        GROUP_TITLE_VISIBLE_COLUMNS_STORAGE_KEY,
        JSON.stringify(Array.from(visibleColumns))
      );
    } catch (_error) {
      // Ignore storage failures for convenience settings.
    }
  }, [visibleColumns]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        GROUP_TITLE_COLUMN_WIDTHS_STORAGE_KEY,
        JSON.stringify(columnWidths)
      );
    } catch (_error) {
      // Ignore storage failures for convenience settings.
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
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [showColumnPicker]);

  useEffect(() => {
    if (!openColumnFilter) {
      return;
    }

    const handlePointerDown = () => setOpenColumnFilter(null);
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [openColumnFilter]);

  const productResults = useMemo(
    () => results.filter((result) => result.product === workspace.current),
    [results, workspace.current]
  );

  const groupedRows = useMemo(() => {
    const grouped = new Map<string, GroupedTitleRow>();

    for (const result of productResults) {
      const groupTitle = getSafeGroupTitle(result);
      const key = groupTitle.title;
      const existing = grouped.get(key);

      if (!existing) {
        grouped.set(key, {
          key,
          baseTitle: groupTitle.title,
          confidence: groupTitle.confidence,
          rationale: groupTitle.rationale,
          titleSuggestion: groupTitle,
          keywords: [result],
          avgBizScore: result.bizScore,
          maxSearchVolume: typeof result.searchVolume === 'number' ? result.searchVolume : null,
          totalSearchVolume: typeof result.searchVolume === 'number' ? result.searchVolume : null,
          signalSummary: getSignalSummary(groupTitle),
          preview: buildAlibabaTitle(groupTitle, [result], lexicon.state, workspace.current),
        });
        continue;
      }

      existing.keywords.push(result);
      existing.avgBizScore =
        existing.keywords.reduce((sum, item) => sum + item.bizScore, 0) /
        existing.keywords.length;
      existing.maxSearchVolume =
        typeof result.searchVolume === 'number'
          ? Math.max(existing.maxSearchVolume ?? 0, result.searchVolume)
          : existing.maxSearchVolume;
      existing.totalSearchVolume =
        typeof result.searchVolume === 'number'
          ? (existing.totalSearchVolume ?? 0) + result.searchVolume
          : existing.totalSearchVolume;
      existing.confidence = getDominantConfidence([
        groupTitle,
        {
          title: existing.baseTitle,
          confidence: existing.confidence,
          rationale: existing.rationale,
          signals: [],
        },
      ]);
      existing.titleSuggestion = buildMergedSuggestion([
        existing,
        {
          ...existing,
          titleSuggestion: groupTitle,
          keywords: [result],
          preview: existing.preview,
        },
      ]);
      existing.preview = buildAlibabaTitle(
        existing.titleSuggestion,
        existing.keywords,
        lexicon.state,
        workspace.current
      );
    }

    const baseRows = Array.from(grouped.values());
    const mergedShortRows = new Map<string, GroupedTitleRow>();
    const finalRows: GroupedTitleRow[] = [];

    for (const row of baseRows) {
      const mergeKey =
        row.preview.charCount < MIN_TITLE_CHAR_COUNT ? getShortMergeKey(row.titleSuggestion) : null;

      if (!mergeKey) {
        finalRows.push(row);
        continue;
      }

      const existingMergedRow = mergedShortRows.get(mergeKey);
      if (!existingMergedRow) {
        mergedShortRows.set(mergeKey, row);
        continue;
      }

      const mergedKeywordResults = [
        ...existingMergedRow.keywords,
        ...row.keywords.filter(
          (item) => !existingMergedRow.keywords.some((existingItem) => existingItem.keyword === item.keyword)
        ),
      ];
      const mergedSuggestion = buildMergedSuggestion([existingMergedRow, row]);
      const mergedPreview = buildAlibabaTitle(
        mergedSuggestion,
        mergedKeywordResults,
        lexicon.state,
        workspace.current
      );

      mergedShortRows.set(mergeKey, {
        key: mergeKey,
        baseTitle: mergedSuggestion.title,
        confidence: getDominantConfidence([existingMergedRow.titleSuggestion, row.titleSuggestion]),
        rationale: `${existingMergedRow.rationale}；${row.rationale}`,
        titleSuggestion: mergedSuggestion,
        keywords: mergedKeywordResults,
        avgBizScore:
          mergedKeywordResults.reduce((sum, item) => sum + item.bizScore, 0) /
          mergedKeywordResults.length,
        maxSearchVolume: Math.max(
          existingMergedRow.maxSearchVolume ?? 0,
          row.maxSearchVolume ?? 0
        ) || null,
        totalSearchVolume:
          (existingMergedRow.totalSearchVolume ?? 0) + (row.totalSearchVolume ?? 0) || null,
        signalSummary: getSignalSummary(mergedSuggestion),
        preview: mergedPreview,
      });
    }

    return [...finalRows, ...Array.from(mergedShortRows.values())];
  }, [lexicon.state, productResults, workspace.current]);

  const coreLexiconCoverage = useMemo(() => {
    const productCoreTerms =
      lexicon.state.products[workspace.current]?.core
        .map((item) => item.label)
        .map((item) => normalizeValue(item))
        .filter(Boolean) || [];

    const uniqueCoreTerms = Array.from(new Set(productCoreTerms));
    if (uniqueCoreTerms.length === 0) {
      return {
        matchedCount: 0,
        totalCount: 0,
        rate: 0,
      };
    }

    const matchedTerms = uniqueCoreTerms.filter((term) =>
      groupedRows.some(
        (row) =>
          normalizeValue(row.preview.title).includes(term) ||
          normalizeValue(row.baseTitle).includes(term)
      )
    );

    return {
      matchedCount: matchedTerms.length,
      totalCount: uniqueCoreTerms.length,
      rate: Math.round((matchedTerms.length / uniqueCoreTerms.length) * 100),
    };
  }, [groupedRows, lexicon.state.products, workspace.current]);

  const summary = useMemo(
    () => ({
      titles: groupedRows.length,
      keywords: groupedRows.reduce((sum, row) => sum + row.keywords.length, 0),
      nearFull: groupedRows.filter(
        (row) => row.preview.withinLimit && row.preview.charCount >= 110
      ).length,
      highCoverage: groupedRows.filter((row) => row.preview.coverageScore >= 80).length,
      publishReady: groupedRows.filter(
        (row) =>
          row.preview.withinLimit &&
          row.preview.charCount >= 95 &&
          row.preview.coverageScore >= 70 &&
          row.preview.readabilityScore >= 70 &&
          row.preview.missingCategories.length === 0
      ).length,
    }),
    [groupedRows]
  );

  const filteredRows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const activeColumnFilters = Object.entries(columnFilters).filter(([, value]) => {
      const normalizedValue = (value || '').trim();
      return normalizedValue.length > 0 && normalizedValue !== 'all';
    }) as Array<[ColumnKey, string]>;

    const nextRows = groupedRows.filter((row) => {
      const confidenceMatch =
        confidenceFilter === 'all' || row.confidence === confidenceFilter;
      const queryMatch =
        !normalizedQuery ||
        row.preview.title.toLowerCase().includes(normalizedQuery) ||
        row.baseTitle.toLowerCase().includes(normalizedQuery) ||
        row.signalSummary.toLowerCase().includes(normalizedQuery) ||
        row.keywords.some((item) => item.keyword.toLowerCase().includes(normalizedQuery));
      const columnFilterMatch = activeColumnFilters.every(([column, value]) =>
        matchesColumnFilter(row, column, value)
      );

      return confidenceMatch && queryMatch && columnFilterMatch;
    });

    const direction = sortState.direction === 'asc' ? 1 : -1;

    return [...nextRows].sort((left, right) => {
      switch (sortState.key) {
        case 'title':
          return left.preview.title.localeCompare(right.preview.title) * direction;
        case 'charCount':
          return (left.preview.charCount - right.preview.charCount) * direction;
        case 'coverage':
          return (left.preview.coverageScore - right.preview.coverageScore) * direction;
        case 'readability':
          return (left.preview.readabilityScore - right.preview.readabilityScore) * direction;
        case 'count':
          return (left.keywords.length - right.keywords.length) * direction;
        case 'score':
          return (left.avgBizScore - right.avgBizScore) * direction;
        case 'volume':
          return ((left.maxSearchVolume ?? -1) - (right.maxSearchVolume ?? -1)) * direction;
        case 'confidence':
          return (confidenceWeight[left.confidence] - confidenceWeight[right.confidence]) * direction;
        case 'baseTitle':
          return left.baseTitle.localeCompare(right.baseTitle) * direction;
        default:
          return 0;
      }
    });
  }, [columnFilters, confidenceFilter, groupedRows, query, sortState]);

  const visibleTableColumns = useMemo(
    () => GROUP_TITLE_COLUMNS.filter((column) => visibleColumns.has(column.key)),
    [visibleColumns]
  );

  const handleCopy = async (title: string) => {
    try {
      await navigator.clipboard.writeText(title);
      setCopiedTitle(title);
    } catch (_error) {
      setCopiedTitle('');
    }
  };

  const handleAiPolish = async (row: GroupedTitleRow) => {
    setAiPolishError(null);
    setAiPolishLoadingKey(row.key);

    try {
      const response = await fetch(`${SYNC_SERVER_BASE_URL}/api/title-polish`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: row.preview.title,
          product: workspace.current,
          maxChars: ALIBABA_TITLE_LIMIT,
          requiredPhrases: row.preview.requiredPhrases,
          optionalPhrases: row.preview.optionalPhrases,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'AI polish failed.');
      }

      const polishedTitle =
        typeof payload.polishedTitle === 'string' ? payload.polishedTitle.trim() : '';

      if (!polishedTitle) {
        throw new Error('AI returned an empty title.');
      }

      setAiPolishedTitles((current) => ({
        ...current,
        [row.key]: polishedTitle,
      }));
    } catch (error) {
      setAiPolishError(error instanceof Error ? error.message : 'AI polish failed.');
    } finally {
      setAiPolishLoadingKey(null);
    }
  };

  const handleSaveAiConfig = async () => {
    setAiConfigSaving(true);
    setAiPolishError(null);

    try {
      const response = await fetch(`${SYNC_SERVER_BASE_URL}/api/title-polish-config`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          provider: aiConfig.provider,
          model: aiConfig.model,
          apiKey: aiConfig.apiKey,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || '保存 AI 配置失败。');
      }

      setAiConfig((current) => ({
        ...current,
        provider: payload.provider === 'gemini' ? 'gemini' : 'openai',
        model:
          typeof payload.model === 'string' && payload.model.trim().length > 0
            ? payload.model.trim()
            : current.model,
        hasApiKey: !!payload.hasApiKey,
        apiKey: '',
      }));
      setShowAiSettings(false);
    } catch (error) {
      setAiPolishError(error instanceof Error ? error.message : '保存 AI 配置失败。');
    } finally {
      setAiConfigSaving(false);
    }
  };

  const handleSort = (key: SortKey) => {
    setSortState((current) => {
      if (current.key === key) {
        return {
          key,
          direction: current.direction === 'asc' ? 'desc' : 'asc',
        };
      }

      return {
        key,
        direction: key === 'title' || key === 'baseTitle' ? 'asc' : 'desc',
      };
    });
  };

  const getSortIndicator = (key: SortKey) => {
    if (sortState.key !== key) {
      return '↕';
    }

    return sortState.direction === 'asc' ? '↑' : '↓';
  };

  const toggleColumn = (column: ColumnKey) => {
    setVisibleColumns((current) => {
      const next = new Set(current);
      if (next.has(column)) {
        if (GROUP_TITLE_COLUMNS.find((item) => item.key === column)?.important) {
          return current;
        }
        next.delete(column);
      } else {
        next.add(column);
      }
      return next;
    });
  };

  const updateColumnFilter = (column: ColumnKey, value: string) => {
    setColumnFilters((current) => {
      const next = { ...current };
      if (!value || value === 'all') {
        delete next[column];
      } else {
        next[column] = value;
      }
      return next;
    });
  };

  const clearColumnFilters = () => {
    setColumnFilters({});
    setOpenColumnFilter(null);
  };

  const toggleExpanded = (rowKey: string) => {
    setExpandedRows((current) => {
      const next = new Set(current);
      if (next.has(rowKey)) {
        next.delete(rowKey);
      } else {
        next.add(rowKey);
      }
      return next;
    });
  };

  const handleResizeStart = (
    event: React.MouseEvent<HTMLSpanElement>,
    column: ColumnDefinition
  ) => {
    event.preventDefault();
    event.stopPropagation();

    const startX = event.clientX;
    const startWidth = columnWidths[column.key] || column.defaultWidth;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const nextWidth = Math.max(
        column.minWidth,
        startWidth + (moveEvent.clientX - startX)
      );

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

  const activeColumnFilterCount = Object.values(columnFilters).filter((value) => {
    const normalizedValue = (value || '').trim();
    return normalizedValue.length > 0 && normalizedValue !== 'all';
  }).length;

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.headerTitleRow}>
          <h1 className={styles.title}>Alibaba Title Table</h1>
          <span className={styles.workspaceTag}>{workspace.getCurrentWorkspaceDisplay()}</span>
        </div>
        <p className={styles.subtitle}>
          这是紧凑型表格视图。默认只保留发品时最常看的核心列，覆盖词、漏词、来源关键词和信号说明都折叠到行详情里，点击行即可展开。
        </p>
      </header>

      <section className={styles.summaryGrid}>
        <article className={styles.summaryCard}>
          <span className={styles.summaryValue}>{summary.titles}</span>
          <span className={styles.summaryLabel}>标题组</span>
        </article>
        <article className={styles.summaryCard}>
          <span className={styles.summaryValue}>{summary.keywords}</span>
          <span className={styles.summaryLabel}>覆盖关键词</span>
          <span className={styles.summaryMeta}>
            Core 词库覆盖率 {coreLexiconCoverage.rate}% ({coreLexiconCoverage.matchedCount}/{coreLexiconCoverage.totalCount})
          </span>
        </article>
        <article className={styles.summaryCard}>
          <span className={styles.summaryValue}>{summary.nearFull}</span>
          <span className={styles.summaryLabel}>接近 128 字符</span>
        </article>
        <article className={styles.summaryCard}>
          <span className={styles.summaryValue}>{summary.highCoverage}</span>
          <span className={styles.summaryLabel}>高覆盖标题</span>
        </article>
        <article className={styles.summaryCard}>
          <span className={styles.summaryValue}>{summary.publishReady}</span>
          <span className={styles.summaryLabel}>可直接发品</span>
        </article>
      </section>

      <section className={styles.toolbar}>
        <input
          className={styles.searchInput}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="全局搜索标题、关键词或信号"
        />
        <select
          className={styles.select}
          value={confidenceFilter}
          onChange={(event) => setConfidenceFilter(event.target.value as ConfidenceFilter)}
        >
          <option value="all">全部置信度</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <div ref={columnToolbarRef} className={styles.columnToolbar}>
          <button
            type="button"
            className={styles.columnPickerButton}
            onClick={() => setShowAiSettings((current) => !current)}
            title="AI 设置"
          >
            AI 设置
          </button>
          <button
            type="button"
            className={styles.columnPickerButton}
            onClick={() => setShowColumnPicker((current) => !current)}
            title="选择显示列"
          >
            列
          </button>
          {activeColumnFilterCount > 0 && (
            <button
              type="button"
              className={styles.columnPickerButton}
              onClick={clearColumnFilters}
              title="清空列筛选"
            >
              清筛选
            </button>
          )}
          {showColumnPicker && (
            <div className={styles.columnPickerPanel}>
              {GROUP_TITLE_COLUMNS.map((column) => (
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
          {showAiSettings && (
            <div className={styles.aiSettingsPanel}>
              <label className={styles.aiSettingsField}>
                <span>Provider</span>
                <select
                  className={styles.headerFilterSelect}
                  value={aiConfig.provider}
                  onChange={(event) =>
                    setAiConfig((current) => ({
                      ...current,
                      provider: event.target.value === 'gemini' ? 'gemini' : 'openai',
                      model:
                        event.target.value === 'gemini'
                          ? 'gemini-2.5-flash'
                          : 'gpt-5',
                    }))
                  }
                >
                  <option value="openai">OpenAI</option>
                  <option value="gemini">Gemini</option>
                </select>
              </label>
              <label className={styles.aiSettingsField}>
                <span>Model</span>
                <input
                  className={styles.headerFilterInput}
                  value={aiConfig.model}
                  onChange={(event) =>
                    setAiConfig((current) => ({
                      ...current,
                      model: event.target.value,
                    }))
                  }
                  placeholder={aiConfig.provider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-5'}
                />
              </label>
              <label className={styles.aiSettingsField}>
                <span>
                  API Key
                  {aiConfig.hasApiKey ? ' (已保存)' : ''}
                </span>
                <input
                  className={styles.headerFilterInput}
                  type="password"
                  value={aiConfig.apiKey}
                  onChange={(event) =>
                    setAiConfig((current) => ({
                      ...current,
                      apiKey: event.target.value,
                    }))
                  }
                  placeholder={aiConfig.provider === 'gemini' ? 'Paste Gemini API key' : 'Paste OpenAI API key'}
                />
              </label>
              <div className={styles.aiSettingsActions}>
                <button
                  type="button"
                  className={styles.columnPickerButton}
                  onClick={() => void handleSaveAiConfig()}
                  disabled={aiConfigSaving || (!aiConfig.apiKey && !aiConfig.hasApiKey)}
                >
                  {aiConfigSaving ? '保存中...' : '保存'}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className={styles.tableSection}>
        {filteredRows.length === 0 ? (
          <div className={styles.emptyState}>
            当前产品还没有可展示的标题组。先去 Analyze 模块跑一批关键词，再回来这里挑标题。
          </div>
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <colgroup>
                {visibleTableColumns.map((column) => (
                  <col
                    key={column.key}
                    style={{ width: `${columnWidths[column.key] || column.defaultWidth}px` }}
                  />
                ))}
              </colgroup>
              <thead>
                <tr>
                  {visibleTableColumns.map((column) => (
                    <th key={column.key}>
                      <span className={styles.headerCell}>
                        {column.sortable ? (
                          <button
                            type="button"
                            className={styles.sortButton}
                            onClick={() => handleSort(column.key as SortKey)}
                          >
                            {column.label} <span>{getSortIndicator(column.key as SortKey)}</span>
                          </button>
                        ) : (
                          <span className={styles.headerLabel}>{column.label}</span>
                        )}
                        {column.filterType && (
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
                          >
                            ▾
                          </button>
                        )}
                        {openColumnFilter === column.key && (
                          <ColumnFilterControl
                            column={column.key}
                            value={columnFilters[column.key] || ''}
                            onChange={updateColumnFilter}
                            onClose={() => setOpenColumnFilter(null)}
                          />
                        )}
                        <span
                          className={styles.columnResizer}
                          onMouseDown={(event) => handleResizeStart(event, column)}
                        />
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => {
                  const isExpanded = expandedRows.has(row.key);
                  const displayTitle = aiPolishedTitles[row.key] || row.preview.title;

                  return (
                    <React.Fragment key={row.key}>
                      <tr
                        className={isExpanded ? styles.expandedRow : ''}
                        onClick={() => toggleExpanded(row.key)}
                      >
                        {visibleTableColumns.map((column) => {
                          switch (column.key) {
                            case 'title':
                              return (
                                <td key={column.key} className={styles.titleCell}>
                                  <div className={styles.titleText}>{displayTitle}</div>
                                </td>
                              );
                            case 'charCount':
                              return (
                                <td key={column.key}>
                                  <span
                                    className={`${styles.lengthBadge} ${
                                      row.preview.withinLimit ? styles.lengthSafe : styles.lengthDanger
                                    }`}
                                  >
                                    {row.preview.charCount}/{ALIBABA_TITLE_LIMIT}
                                  </span>
                                </td>
                              );
                            case 'coverage':
                              return <td key={column.key}>{row.preview.coverageScore}</td>;
                            case 'readability':
                              return <td key={column.key}>{row.preview.readabilityScore}</td>;
                            case 'count':
                              return <td key={column.key}>{row.keywords.length}</td>;
                            case 'score':
                              return <td key={column.key}>{Math.round(row.avgBizScore)}</td>;
                            case 'volume':
                              return <td key={column.key}>{row.maxSearchVolume ?? '-'}</td>;
                            case 'confidence':
                              return (
                                <td key={column.key}>
                                  <span className={`${styles.confidenceBadge} ${styles[`confidence${titleCase(row.confidence)}`]}`}>
                                    {row.confidence}
                                  </span>
                                </td>
                              );
                            case 'baseTitle':
                              return <td key={column.key}>{row.baseTitle}</td>;
                            case 'action':
                              return (
                                <td key={column.key}>
                                  <div className={styles.actionCell} onClick={(event) => event.stopPropagation()}>
                                    <button
                                      type="button"
                                      className={styles.copyButton}
                                      onClick={() => void handleCopy(displayTitle)}
                                    >
                                      {copiedTitle === displayTitle ? 'Copied' : 'Copy'}
                                    </button>
                                    <button
                                      type="button"
                                      className={styles.expandButton}
                                      onClick={() => void handleAiPolish(row)}
                                      disabled={aiPolishLoadingKey === row.key}
                                    >
                                      {aiPolishLoadingKey === row.key ? 'AI...' : 'AI'}
                                    </button>
                                    <button
                                      type="button"
                                      className={styles.expandButton}
                                      onClick={() => toggleExpanded(row.key)}
                                    >
                                      {isExpanded ? 'Hide' : 'More'}
                                    </button>
                                  </div>
                                </td>
                              );
                            default:
                              return <td key={column.key} />;
                          }
                        })}
                      </tr>
                      {isExpanded && (
                        <tr className={styles.detailRow}>
                          <td colSpan={visibleTableColumns.length}>
                            <div className={styles.detailGrid}>
                              <div className={styles.detailBlock}>
                                <div className={styles.detailLabel}>当前显示标题</div>
                                <div className={styles.detailText}>{displayTitle}</div>
                              </div>
                              <div className={styles.detailBlock}>
                                <div className={styles.detailLabel}>组标题</div>
                                <div className={styles.detailText}>{row.baseTitle}</div>
                              </div>
                              <div className={styles.detailBlock}>
                                <div className={styles.detailLabel}>标题信号</div>
                                <div className={styles.detailText}>{row.signalSummary || '-'}</div>
                              </div>
                              <div className={styles.detailBlock}>
                                <div className={styles.detailLabel}>结构覆盖</div>
                                <div className={styles.tagList}>
                                  {row.preview.coveredCategories.map((item) => (
                                    <span key={`${row.key}-cat-covered-${item}`} className={styles.tag}>
                                      {item}
                                    </span>
                                  ))}
                                  {row.preview.missingCategories.map((item) => (
                                    <span key={`${row.key}-cat-missing-${item}`} className={styles.tagMuted}>
                                      missing {item}
                                    </span>
                                  ))}
                                </div>
                              </div>
                              <div className={styles.detailBlock}>
                                <div className={styles.detailLabel}>覆盖词</div>
                                <div className={styles.tagList}>
                                  {row.preview.coveredKeywords.map((item) => (
                                    <span key={`${row.key}-covered-${item}`} className={styles.tag}>
                                      {item}
                                    </span>
                                  ))}
                                </div>
                              </div>
                              <div className={styles.detailBlock}>
                                <div className={styles.detailLabel}>漏词</div>
                                <div className={styles.tagList}>
                                  {row.preview.missingKeywords.length > 0 ? (
                                    row.preview.missingKeywords.map((item) => (
                                      <span key={`${row.key}-missing-${item}`} className={styles.tagMuted}>
                                        {item}
                                      </span>
                                    ))
                                  ) : (
                                    <span className={styles.okText}>已尽量覆盖</span>
                                  )}
                                </div>
                              </div>
                              <div className={styles.detailBlock}>
                                <div className={styles.detailLabel}>来源关键词</div>
                                <div className={styles.tagList}>
                                  {getRankedKeywords(row.keywords)
                                    .slice(0, 10)
                                    .map((item) => (
                                      <span key={`${row.key}-kw-${item.keyword}`} className={styles.sourceTag}>
                                        {item.keyword}
                                      </span>
                                    ))}
                                </div>
                              </div>
                              <div className={styles.detailBlock}>
                                <div className={styles.detailLabel}>推荐说明</div>
                                <div className={styles.detailText}>
                                  {row.rationale}
                                  {`；结构分 ${row.preview.structuralScore}；可读性 ${row.preview.readabilityScore}`}
                                </div>
                              </div>
                              {aiPolishError && aiPolishLoadingKey === null ? (
                                <div className={styles.detailBlock}>
                                  <div className={styles.detailLabel}>AI 错误</div>
                                  <div className={styles.detailText}>{aiPolishError}</div>
                                </div>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default GroupTitleWorkspace;
