/**
 * Keyword Analysis Results Table
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { KeywordAnalysisResult } from '../types/keywordAnalysis';
import { useCandidateContext } from '../context/CandidateContext';
import { CandidateTarget, LexiconCategory } from '../types/candidates';
import { WorkspaceName } from '../types/workspace';
import styles from './KeywordAnalyzer.module.css';

interface KeywordAnalysisTableProps {
  results: KeywordAnalysisResult[];
  selectedKeyword: string | null;
  onSelect: (result: KeywordAnalysisResult) => void;
  product: string;
  workspace: WorkspaceName;
  onIgnoreKeyword: (result: KeywordAnalysisResult) => void;
  onIgnoreProduct: (result: KeywordAnalysisResult) => void;
  onDeleteVisibleResults?: (results: KeywordAnalysisResult[]) => void;
}

const getStarCount = (score: number) => {
  if (score >= 85) return 5;
  if (score >= 70) return 4;
  if (score >= 55) return 3;
  if (score >= 40) return 2;
  return 1;
};

const getStarLabel = (score: number) => {
  const filled = getStarCount(score);
  return {
    filled,
    empty: 5 - filled,
  };
};

const getSearchVolumeDisplay = (result: KeywordAnalysisResult) => {
  if (
    result.searchVolumeLabel &&
    !['-', '—', '–'].includes(result.searchVolumeLabel.trim())
  ) {
    return result.searchVolumeLabel;
  }

  if (typeof result.searchVolume === 'number') {
    return result.searchVolume;
  }

  if (result.searchVolumeState === 'attempted_empty') {
    return 'No Volume Found';
  }

  return '';
};

const getSearchVolumeStateMeta = (result: KeywordAnalysisResult) => {
  switch (result.searchVolumeState) {
    case 'attempted_empty':
      return {
        label: 'No Data',
        className: styles.volumeStateEmpty,
      };
    case 'pending':
    default:
      return {
        label: 'Pending',
        className: styles.volumeStatePending,
      };
  }
};

const isSearchVolumeMissing = (result: KeywordAnalysisResult) => {
  const rawLabel = result.searchVolumeLabel?.trim() || '';
  const hasDashOnlyLabel = ['-', '—', '–'].includes(rawLabel);
  const hasNumericVolume = typeof result.searchVolume === 'number';
  const displayValue = getSearchVolumeDisplay(result);

  if (result.searchVolumeState === 'attempted_empty') {
    return true;
  }

  if (hasNumericVolume) {
    return false;
  }

  if (hasDashOnlyLabel) {
    return true;
  }

  return displayValue === '';
};

type SortKey =
  | 'groupTitle'
  | 'keyword'
  | 'timestamp'
  | 'relevance'
  | 'productMatch'
  | 'bizScore'
  | 'searchVolume'
  | 'competition'
  | 'cpc'
  | 'marketPriority'
  | 'marketSignal'
  | 'rating'
  | 'fitTag'
  | 'shortReason'
  | 'source'
  | 'lexiconRecommendation';

type HelpKey =
  | SortKey
  | 'rating'
  | 'action';

type ColumnKey =
  | 'groupTitle'
  | 'keyword'
  | 'timestamp'
  | 'relevance'
  | 'productMatch'
  | 'bizScore'
  | 'searchVolume'
  | 'competition'
  | 'cpc'
  | 'marketPriority'
  | 'marketSignal'
  | 'rating'
  | 'fitTag'
  | 'shortReason'
  | 'source'
  | 'lexiconRecommendation'
  | 'action';

const COLUMN_OPTIONS: Array<{
  key: ColumnKey;
  label: string;
  important?: boolean;
  defaultVisible: boolean;
}> = [
  { key: 'groupTitle', label: '组标题', defaultVisible: false },
  { key: 'keyword', label: '关键词', important: true, defaultVisible: true },
  { key: 'timestamp', label: '导入时间', defaultVisible: true },
  { key: 'relevance', label: '相关度', important: true, defaultVisible: true },
  { key: 'productMatch', label: '匹配', defaultVisible: false },
  { key: 'bizScore', label: '业务分', important: true, defaultVisible: true },
  { key: 'searchVolume', label: '搜索量', important: true, defaultVisible: true },
  { key: 'competition', label: '竞争', important: true, defaultVisible: true },
  { key: 'cpc', label: 'CPC', important: true, defaultVisible: true },
  { key: 'marketPriority', label: '优先级', important: true, defaultVisible: true },
  { key: 'marketSignal', label: '市场信号', important: true, defaultVisible: true },
  { key: 'rating', label: '星级', defaultVisible: false },
  { key: 'fitTag', label: '用途', defaultVisible: false },
  { key: 'shortReason', label: '原因', defaultVisible: false },
  { key: 'source', label: '来源', defaultVisible: false },
  { key: 'lexiconRecommendation', label: '状态', defaultVisible: false },
  { key: 'action', label: '操作', important: true, defaultVisible: true },
];

const DEFAULT_VISIBLE_COLUMNS = COLUMN_OPTIONS
  .filter((column) => column.defaultVisible)
  .map((column) => column.key);

const ANALYSIS_VISIBLE_COLUMNS_STORAGE_KEY = 'keywordFactory.analysisTable.visibleColumns';

const FILTERABLE_COLUMNS = new Set<ColumnKey>([
  'groupTitle',
  'keyword',
  'timestamp',
  'relevance',
  'productMatch',
  'bizScore',
  'searchVolume',
  'competition',
  'cpc',
  'marketPriority',
  'marketSignal',
  'rating',
  'fitTag',
  'shortReason',
  'source',
  'lexiconRecommendation',
]);

type ColumnFilters = Partial<Record<ColumnKey, string>>;

const loadStoredVisibleColumns = () => {
  try {
    const rawValue = window.localStorage.getItem(ANALYSIS_VISIBLE_COLUMNS_STORAGE_KEY);
    if (!rawValue) {
      return new Set(DEFAULT_VISIBLE_COLUMNS);
    }

    const storedColumns = JSON.parse(rawValue);
    if (!Array.isArray(storedColumns)) {
      return new Set(DEFAULT_VISIBLE_COLUMNS);
    }

    const availableColumns = new Set(COLUMN_OPTIONS.map((column) => column.key));
    const validColumns = storedColumns.filter((column): column is ColumnKey =>
      availableColumns.has(column)
    );
    const importantColumns = COLUMN_OPTIONS
      .filter((column) => column.important)
      .map((column) => column.key);

    return new Set([...importantColumns, ...validColumns]);
  } catch (_error) {
    return new Set(DEFAULT_VISIBLE_COLUMNS);
  }
};

const formatImportTime = (result: KeywordAnalysisResult) =>
  result.timestamp.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

const COLUMN_HELP: Record<HelpKey, { title: string; body: string }> = {
  groupTitle: {
    title: '组标题',
    body: '系统依据当前产品 Core 词库和已命中的标准、场景、规格、意图词自动生成的建议标题。优先用 Core 做主标题，再补一个最有区分度的修饰词，适合后续聚类命名和人工微调。',
  },
  keyword: {
    title: '关键词',
    body: '当前被评估的词。它是后续判断是否进词库、是否做 Ads 测试、是否做 SEO 内容和继续扩词的基础。',
  },
  timestamp: {
    title: '导入时间',
    body: '该词进入分析库并完成分析的时间。用于区分不同批次，后续可以按日期筛选或按导入先后排序。',
  },
  relevance: {
    title: '相关度',
    body: '0-100 分，只判断这个词是否属于当前产品/业务范围，不看搜索量、竞争和 CPC。主要由产品核心词、应用场景、规格/标准、B2B 意图和排除词计算。5 个等级：Strong 85+，Relevant 70-84，Broad 50-69，Review 30-49，Exclude 30 以下。',
  },
  productMatch: {
    title: '产品匹配度',
    body: '共 3 个等级：Strong 强相关，Partial 中等相关，Weak 弱相关/偏泛。计算逻辑主要看产品专属性维度：7 分以上为 Strong，3-6 分为 Partial，低于 3 分为 Weak；如果明显匹配到竞品/其它材料词，也会压到 Weak。',
  },
  bizScore: {
    title: '业务分',
    body: '0-100 分，是核心质量分。按 6 个维度加权：B2B 意图 25%，精准度 20%，应用场景 20%，标准/规格 20%，产品专属性 10%，潜力 5%。大致分 4 档：80+ 优先，60-79 可用，40-59 观察，40 以下谨慎。',
  },
  searchVolume: {
    title: '搜索量',
    body: '来自 Ads 的需求信号。常用 5 档：No Data 数据不足，0-10 很低量，10-100 B2B 长尾可测，100-1K 有明显需求，1K+ 大流量词。它不会单独决定业务分，但会参与 Market Priority/Signal，并影响潜力判断。',
  },
  competition: {
    title: '竞争度',
    body: '共 3 个等级：Low 低竞争，Medium 中竞争，High 高竞争。它不直接代表好坏：Low + 有量 + 高业务分会偏 SEO Opportunity；Medium 通常较平衡；High + 高业务分/高 CPC 会偏 Ads Candidate，High + 低业务分会触发 Caution。',
  },
  cpc: {
    title: 'CPC',
    body: '预估点击成本，可按 4 档理解：无数据，低 CPC，中 CPC，高 CPC。计算 Market Signal 时，CPC ≥ 1.5 且业务分较高会增强 Ads Candidate；CPC ≥ 3 且业务分不足会触发 High Cost Caution，避免买泛流量。',
  },
  marketPriority: {
    title: '市场优先级',
    body: '共 5 个等级：High 优先，Medium 可推进，Watch 观察，Caution 谨慎，Low Data 数据不足。计算逻辑综合搜索量、竞争度、CPC、业务分和用途标签：高业务分 + 有量会升优先级；高量但低业务分会变 Caution；无同步数据会是 Low Data。',
  },
  marketSignal: {
    title: '市场信号',
    body: '共 7 类信号。Ads Candidate：业务分高且有竞争/CPC 商业信号；SEO Opportunity：业务分高、有量、竞争低；Volume Leader：1K+ 搜索量且业务分不差；High Cost Caution：高竞争高 CPC 但业务分不足；Broad Caution：高量但低业务分；Long-tail Test：精准长尾可测；Low Data：数据不足。',
  },
  rating: {
    title: '星级',
    body: '共 5 星，由业务分换算：85+ 为 5 星，70-84 为 4 星，55-69 为 3 星，40-54 为 2 星，40 以下为 1 星。适合快速扫表，最终仍建议结合业务分、市场优先级和状态。',
  },
  fitTag: {
    title: '标签',
    body: '共 4 类：Ads、SEO、Product、Watch。计算逻辑：高 B2B 意图 + 高精准度 + 分数达标偏 Ads；产品专属性和场景强偏 Product；精准且意图不错偏 SEO；低分或观察词偏 Watch。',
  },
  shortReason: {
    title: '原因',
    body: '简短说明系统为什么这样判断这个词。可用来快速校验自动评分是否符合你的业务直觉。',
  },
  source: {
    title: '来源',
    body: '表示结果来源。目前主要是规则评分，并结合从 Ads 同步回来的搜索量、竞争度和 CPC。',
  },
  lexiconRecommendation: {
    title: '状态',
    body: '共 4 类动作：Shared Candidate、Product Candidate、Watch、Reject。计算逻辑会先排除明显拒绝词；强产品信号更偏 Product Candidate；跨产品通用且高价值更偏 Shared Candidate；分数或证据不足进入 Watch。',
  },
  action: {
    title: '操作',
    body: '打开当前行的操作菜单，可以把词加入候选池、标记观察或拒绝。',
  },
};

const getStatusLabel = (recommendation: KeywordAnalysisResult['lexiconRecommendation']) => {
  switch (recommendation) {
    case 'add_to_shared':
      return 'Shared Candidate';
    case 'add_to_product':
      return 'Product Candidate';
    case 'watch_only':
      return 'Watch';
    case 'reject':
      return 'Reject';
    default:
      return 'Review';
  }
};

const getGroupTitleConfidenceWeight = (confidence: KeywordAnalysisResult['groupTitle']['confidence']) => {
  switch (confidence) {
    case 'high':
      return 3;
    case 'medium':
      return 2;
    case 'low':
    default:
      return 1;
  }
};

const getMatchClass = (match: KeywordAnalysisResult['productMatch']) => {
  switch (match) {
    case 'strong':
      return styles.matchStrong;
    case 'partial':
      return styles.matchPartial;
    case 'weak':
      return styles.matchWeak;
    default:
      return styles.matchWeak;
  }
};

const getMarketPriorityClass = (priority?: KeywordAnalysisResult['marketPriority']) => {
  switch (priority) {
    case 'High':
      return styles.marketPriorityHigh;
    case 'Medium':
      return styles.marketPriorityMedium;
    case 'Caution':
      return styles.marketPriorityCaution;
    case 'Watch':
      return styles.marketPriorityWatch;
    case 'Low Data':
    default:
      return styles.marketPriorityLowData;
  }
};

const normalizeFilterText = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');

const getColumnFilterValue = (result: KeywordAnalysisResult, column: ColumnKey) => {
  switch (column) {
    case 'groupTitle':
      return `${result.groupTitle.title} ${result.groupTitle.confidence}`;
    case 'keyword':
      return result.keyword;
    case 'timestamp':
      return formatImportTime(result);
    case 'relevance':
      return `${result.relevanceScore ?? ''} ${result.relevanceLevel ?? ''}`;
    case 'productMatch':
      return result.productMatch;
    case 'bizScore':
      return String(result.bizScore);
    case 'searchVolume':
      return String(result.searchVolume ?? result.searchVolumeLabel ?? '');
    case 'competition':
      return result.competitionLabel ?? '';
    case 'cpc':
      return result.cpcLabel ?? '';
    case 'marketPriority':
      return result.marketPriority ?? 'Low Data';
    case 'marketSignal':
      return result.marketSignal ?? 'Low Data';
    case 'rating':
      return String(getStarCount(result.bizScore));
    case 'fitTag':
      return result.fitTag;
    case 'shortReason':
      return result.shortReason;
    case 'source':
      return result.source;
    case 'lexiconRecommendation':
      return getStatusLabel(result.lexiconRecommendation);
    case 'action':
    default:
      return '';
  }
};

const matchesColumnFilter = (
  result: KeywordAnalysisResult,
  column: ColumnKey,
  filterValue: string
) => {
  const value = filterValue.trim();
  if (!value || value === 'all') {
    return true;
  }

  switch (column) {
    case 'relevance': {
      const minScore = Number(value);
      return Number.isNaN(minScore) || (result.relevanceScore ?? -1) >= minScore;
    }
    case 'bizScore': {
      const minScore = Number(value);
      return Number.isNaN(minScore) || result.bizScore >= minScore;
    }
    case 'searchVolume': {
      if (value === 'loaded') {
        return !isSearchVolumeMissing(result);
      }
      if (value === 'pending') {
        return (result.searchVolumeState ?? 'pending') === 'pending';
      }
      if (value === 'empty') {
        return isSearchVolumeMissing(result);
      }
      if (value.startsWith('min:')) {
        const minVolume = Number(value.replace('min:', ''));
        return typeof result.searchVolume === 'number' && result.searchVolume >= minVolume;
      }
      return true;
    }
    case 'rating': {
      const minRating = Number(value);
      return Number.isNaN(minRating) || getStarCount(result.bizScore) >= minRating;
    }
    case 'productMatch':
      return result.productMatch === value;
    case 'competition':
      return (result.competitionLabel || '') === value;
    case 'marketPriority':
      return (result.marketPriority || 'Low Data') === value;
    case 'marketSignal':
      return (result.marketSignal || 'Low Data') === value;
    case 'fitTag':
      return result.fitTag === value;
    case 'lexiconRecommendation':
      return result.lexiconRecommendation === value;
    case 'keyword':
    case 'timestamp':
    case 'cpc':
    case 'shortReason':
    case 'source':
    default:
      return normalizeFilterText(getColumnFilterValue(result, column)).includes(
        normalizeFilterText(value)
      );
  }
};

const getCandidateCategory = (
  result: KeywordAnalysisResult,
  target: CandidateTarget
): LexiconCategory => {
  if (target === 'product') {
    if (result.fitTag === 'Product') {
      return 'core';
    }

    if (result.fitTag === 'Watch') {
      return 'specs';
    }

    return 'applications';
  }

  if (result.fitTag === 'Ads' || result.fitTag === 'SEO') {
    return 'intent';
  }

  return result.fitTag === 'Watch' ? 'specs' : 'applications';
};

/**
 * Action cell for workflow buttons
 */
interface ActionCellProps {
  result: KeywordAnalysisResult;
  workspace: WorkspaceName;
  onIgnoreKeyword: (result: KeywordAnalysisResult) => void;
  onIgnoreProduct: (result: KeywordAnalysisResult) => void;
}

const ActionCell: React.FC<ActionCellProps> = ({
  result,
  workspace,
  onIgnoreKeyword,
  onIgnoreProduct,
}) => {
  const candidates = useCandidateContext();
  const [showMenu, setShowMenu] = useState(false);

  const handleAddToCandidate = () => {
    const target = result.lexiconRecommendation === 'add_to_shared' ? 'shared' : 'product';
    const category = getCandidateCategory(result, target);

    candidates.addCandidate(
      result.keyword,
      workspace,
      result.product,
      target,
      category,
      result.shortReason,
      {
        candidateType: 'keyword_result',
        bizScore: result.bizScore,
        productMatch: result.productMatch,
        fitTag: result.fitTag,
        shortReason: result.shortReason,
        relevanceScore: result.relevanceScore ?? null,
        relevanceLevel: result.relevanceLevel ?? null,
        relevanceReason: result.relevanceReason ?? null,
        searchVolume: result.searchVolume ?? null,
        searchVolumeLabel: result.searchVolumeLabel ?? null,
        searchVolumeState: result.searchVolumeState ?? 'pending',
        competitionLabel: result.competitionLabel ?? null,
        cpcLabel: result.cpcLabel ?? null,
        marketPriority: result.marketPriority ?? null,
        marketSignal: result.marketSignal ?? null,
      }
    );
    setShowMenu(false);
  };

  const handleWatch = () => {
    const candidate = candidates.addCandidate(
      result.keyword,
      workspace,
      result.product,
      'shared',
      getCandidateCategory(result, 'shared'),
      result.shortReason,
      {
        candidateType: 'keyword_result',
        bizScore: result.bizScore,
        productMatch: result.productMatch,
        fitTag: result.fitTag,
        shortReason: result.shortReason,
        relevanceScore: result.relevanceScore ?? null,
        relevanceLevel: result.relevanceLevel ?? null,
        relevanceReason: result.relevanceReason ?? null,
        searchVolume: result.searchVolume ?? null,
        searchVolumeLabel: result.searchVolumeLabel ?? null,
        searchVolumeState: result.searchVolumeState ?? 'pending',
        competitionLabel: result.competitionLabel ?? null,
        cpcLabel: result.cpcLabel ?? null,
        marketPriority: result.marketPriority ?? null,
        marketSignal: result.marketSignal ?? null,
      }
    );
    candidates.watchCandidate(candidate.id, 'Marked as watch from analysis');
    setShowMenu(false);
  };

  const handleReject = () => {
    const candidate = candidates.addCandidate(
      result.keyword,
      workspace,
      result.product,
      'shared',
      getCandidateCategory(result, 'shared'),
      result.shortReason,
      {
        candidateType: 'keyword_result',
        bizScore: result.bizScore,
        productMatch: result.productMatch,
        fitTag: result.fitTag,
        shortReason: result.shortReason,
        relevanceScore: result.relevanceScore ?? null,
        relevanceLevel: result.relevanceLevel ?? null,
        relevanceReason: result.relevanceReason ?? null,
        searchVolume: result.searchVolume ?? null,
        searchVolumeLabel: result.searchVolumeLabel ?? null,
        searchVolumeState: result.searchVolumeState ?? 'pending',
        competitionLabel: result.competitionLabel ?? null,
        cpcLabel: result.cpcLabel ?? null,
        marketPriority: result.marketPriority ?? null,
        marketSignal: result.marketSignal ?? null,
      }
    );
    candidates.rejectCandidate(candidate.id, 'Rejected from analysis');
    setShowMenu(false);
  };

  const handleIgnoreKeywordClick = () => {
    onIgnoreKeyword(result);
    setShowMenu(false);
  };

  const handleIgnoreProductClick = () => {
    onIgnoreProduct(result);
    setShowMenu(false);
  };

  return (
    <div className={styles.actionCell} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className={styles.actionMenuButton}
        onClick={() => setShowMenu(!showMenu)}
      >
        ⋮
      </button>
      {showMenu && (
        <div className={styles.actionMenu}>
          <button
            type="button"
            className={styles.actionMenuItem}
            onClick={handleAddToCandidate}
          >
            ✓ Add to Candidates
          </button>
          <button
            type="button"
            className={styles.actionMenuItem}
            onClick={handleWatch}
          >
            👁 Watch
          </button>
          <button
            type="button"
            className={styles.actionMenuItem}
            onClick={handleReject}
          >
            ✕ Reject
          </button>
          <button
            type="button"
            className={styles.actionMenuItem}
            onClick={handleIgnoreKeywordClick}
          >
            ⊘ 忽略该词
          </button>
          <button
            type="button"
            className={styles.actionMenuItem}
            onClick={handleIgnoreProductClick}
          >
            ⊘ 忽略该产品
          </button>
        </div>
      )}
    </div>
  );
};

interface ColumnFilterControlProps {
  column: ColumnKey;
  value: string;
  anchorRect: {
    left: number;
    bottom: number;
    width: number;
  };
  onChange: (column: ColumnKey, value: string) => void;
  onClose: () => void;
}

const ColumnFilterControl: React.FC<ColumnFilterControlProps> = ({
  column,
  value,
  anchorRect,
  onChange,
  onClose,
}) => {
  const estimatedWidth = ['keyword', 'groupTitle', 'timestamp', 'cpc', 'shortReason', 'source'].includes(column)
    ? 220
    : 180;
  const popoverWidth = Math.max(estimatedWidth, anchorRect.width + 24);
  const viewportWidth =
    typeof window === 'undefined' ? anchorRect.left + popoverWidth + 16 : window.innerWidth;
  const viewportHeight =
    typeof window === 'undefined' ? anchorRect.bottom + 140 : window.innerHeight;
  const popoverStyle = {
    left: Math.min(
      Math.max(8, anchorRect.left),
      Math.max(8, viewportWidth - popoverWidth - 8)
    ),
    top: Math.min(anchorRect.bottom + 8, Math.max(8, viewportHeight - 120)),
    width: popoverWidth,
  } as const;

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    onChange(column, event.target.value);
  };

  const clearFilter = () => {
    onChange(column, '');
    onClose();
  };

  const stopClick = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
  };

  const renderSelect = (options: Array<{ value: string; label: string }>) => (
    <div
      className={styles.headerFilterPopover}
      data-filter-popover={column}
      style={popoverStyle}
      onClick={stopClick}
    >
      <select
        className={styles.headerFilterSelect}
        value={value || 'all'}
        onChange={handleChange}
      >
        <option value="all">全部</option>
        {options.map((option) => (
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

  if (column === 'productMatch') {
    return renderSelect([
      { value: 'strong', label: 'Strong' },
      { value: 'partial', label: 'Partial' },
      { value: 'weak', label: 'Weak' },
    ]);
  }

  if (column === 'searchVolume') {
    return renderSelect([
      { value: 'loaded', label: '有搜索量' },
      { value: 'pending', label: '待同步' },
      { value: 'empty', label: '无数据' },
      { value: 'min:10', label: '≥10' },
      { value: 'min:100', label: '≥100' },
      { value: 'min:1000', label: '≥1000' },
    ]);
  }

  if (column === 'competition') {
    return renderSelect([
      { value: 'Low', label: 'Low' },
      { value: 'Medium', label: 'Medium' },
      { value: 'High', label: 'High' },
    ]);
  }

  if (column === 'marketPriority') {
    return renderSelect(['High', 'Medium', 'Watch', 'Caution', 'Low Data'].map((item) => ({
      value: item,
      label: item,
    })));
  }

  if (column === 'marketSignal') {
    return renderSelect([
      'Ads Candidate',
      'SEO Opportunity',
      'Volume Leader',
      'High Cost Caution',
      'Broad Caution',
      'Long-tail Test',
      'Low Data',
    ].map((item) => ({ value: item, label: item })));
  }

  if (column === 'fitTag') {
    return renderSelect(['Ads', 'SEO', 'Product', 'Watch'].map((item) => ({
      value: item,
      label: item,
    })));
  }

  if (column === 'lexiconRecommendation') {
    return renderSelect([
      { value: 'add_to_shared', label: 'Shared Candidate' },
      { value: 'add_to_product', label: 'Product Candidate' },
      { value: 'watch_only', label: 'Watch' },
      { value: 'reject', label: 'Reject' },
    ]);
  }

  const isNumber = ['relevance', 'bizScore', 'rating'].includes(column);
  const placeholders: Partial<Record<ColumnKey, string>> = {
    groupTitle: '包含...',
    keyword: '包含...',
    timestamp: '日期...',
    relevance: '≥',
    bizScore: '≥',
    rating: '≥星级',
    cpc: '包含...',
    shortReason: '包含...',
    source: '包含...',
  };

  return (
    <div
      className={styles.headerFilterPopover}
      data-filter-popover={column}
      style={popoverStyle}
      onClick={stopClick}
    >
      <input
        className={styles.headerFilterInput}
        type={isNumber ? 'number' : 'text'}
        value={value || ''}
        min={isNumber ? 0 : undefined}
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

const KeywordAnalysisTable: React.FC<KeywordAnalysisTableProps> = ({
  results,
  selectedKeyword,
  onSelect,
  workspace,
  onIgnoreKeyword,
  onIgnoreProduct,
  onDeleteVisibleResults,
}) => {
  const [sortKey, setSortKey] = useState<SortKey>('bizScore');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [openHelpKey, setOpenHelpKey] = useState<HelpKey | null>(null);
  const [openColumnFilter, setOpenColumnFilter] = useState<{
    column: ColumnKey;
    anchorRect: {
      left: number;
      bottom: number;
      width: number;
    };
  } | null>(null);
  const [columnFilters, setColumnFilters] = useState<ColumnFilters>({});
  const [showColumnPicker, setShowColumnPicker] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<ColumnKey>>(
    loadStoredVisibleColumns
  );
  const topScrollRef = useRef<HTMLDivElement | null>(null);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);
  const columnToolbarRef = useRef<HTMLDivElement | null>(null);
  const [topScrollWidth, setTopScrollWidth] = useState(1280);

  const isColumnVisible = (column: ColumnKey) => visibleColumns.has(column);

  const toggleColumn = (column: ColumnKey) => {
    setVisibleColumns((current) => {
      const next = new Set(current);
      if (next.has(column)) {
        if (COLUMN_OPTIONS.find((option) => option.key === column)?.important) {
          return current;
        }
        next.delete(column);
      } else {
        next.add(column);
      }
      return next;
    });
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
      return;
    }

    setSortKey(key);
    setSortDirection(key === 'keyword' ? 'asc' : 'desc');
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

  const filteredAndSortedResults = useMemo(() => {
    const activeColumnFilters = Object.entries(columnFilters).filter(([, value]) => {
      const normalizedValue = (value || '').trim();
      return normalizedValue.length > 0 && normalizedValue !== 'all';
    }) as Array<[ColumnKey, string]>;
    const filteredResults = results.filter((result) =>
      activeColumnFilters.every(([column, value]) => matchesColumnFilter(result, column, value))
    );
    const direction = sortDirection === 'asc' ? 1 : -1;
    const productMatchRank: Record<KeywordAnalysisResult['productMatch'], number> = {
      weak: 1,
      partial: 2,
      strong: 3,
    };
    const recommendationRank: Record<KeywordAnalysisResult['lexiconRecommendation'], number> = {
      reject: 1,
      watch_only: 2,
      add_to_product: 3,
      add_to_shared: 4,
    };
    const fitTagRank: Record<KeywordAnalysisResult['fitTag'], number> = {
      Watch: 1,
      Product: 2,
      SEO: 3,
      Ads: 4,
    };
    const marketPriorityRank: Record<NonNullable<KeywordAnalysisResult['marketPriority']>, number> = {
      'Low Data': 1,
      Watch: 2,
      Caution: 3,
      Medium: 4,
      High: 5,
    };

    return [...filteredResults].sort((a, b) => {
      switch (sortKey) {
        case 'groupTitle':
          return (
            a.groupTitle.title.localeCompare(b.groupTitle.title) * direction ||
            (getGroupTitleConfidenceWeight(a.groupTitle.confidence) -
              getGroupTitleConfidenceWeight(b.groupTitle.confidence)) *
              direction
          );
        case 'timestamp':
          return (a.timestamp.getTime() - b.timestamp.getTime()) * direction;
        case 'bizScore':
          return (a.bizScore - b.bizScore) * direction;
        case 'relevance':
          return ((a.relevanceScore ?? 0) - (b.relevanceScore ?? 0)) * direction;
        case 'searchVolume':
          return ((a.searchVolume ?? -1) - (b.searchVolume ?? -1)) * direction;
        case 'competition':
          return (a.competitionLabel ?? '').localeCompare(b.competitionLabel ?? '') * direction;
        case 'cpc':
          return (a.cpcLabel ?? '').localeCompare(b.cpcLabel ?? '') * direction;
        case 'marketPriority':
          return (
            (marketPriorityRank[a.marketPriority ?? 'Low Data'] -
              marketPriorityRank[b.marketPriority ?? 'Low Data']) *
            direction
          );
        case 'marketSignal':
          return (a.marketSignal ?? '').localeCompare(b.marketSignal ?? '') * direction;
        case 'rating':
          return (getStarCount(a.bizScore) - getStarCount(b.bizScore)) * direction;
        case 'productMatch':
          return (productMatchRank[a.productMatch] - productMatchRank[b.productMatch]) * direction;
        case 'fitTag':
          return (fitTagRank[a.fitTag] - fitTagRank[b.fitTag]) * direction;
        case 'lexiconRecommendation':
          return (
            recommendationRank[a.lexiconRecommendation] -
            recommendationRank[b.lexiconRecommendation]
          ) * direction;
        case 'shortReason':
          return a.shortReason.localeCompare(b.shortReason) * direction;
        case 'source':
          return a.source.localeCompare(b.source) * direction;
        case 'keyword':
        default:
          return a.keyword.localeCompare(b.keyword) * direction;
      }
    });
  }, [columnFilters, results, sortDirection, sortKey]);

  const activeColumnFilterCount = Object.values(columnFilters).filter((value) => {
    const normalizedValue = (value || '').trim();
    return normalizedValue.length > 0 && normalizedValue !== 'all';
  }).length;

  const getSortIndicator = (key: SortKey) => {
    if (sortKey !== key) {
      return '↕';
    }
    return sortDirection === 'asc' ? '↑' : '↓';
  };

  const HelpButton: React.FC<{ helpKey: HelpKey }> = ({ helpKey }) => {
    const help = COLUMN_HELP[helpKey];
    const isOpen = openHelpKey === helpKey;
    const helpIndex = COLUMN_OPTIONS.findIndex((column) => column.key === helpKey);
    const popoverEdgeClass =
      helpIndex >= 0 && helpIndex <= 1
        ? styles.headerHelpPopoverLeft
        : helpIndex >= COLUMN_OPTIONS.length - 2
        ? styles.headerHelpPopoverRight
        : '';

    return (
      <span className={styles.headerHelpWrap}>
        <button
          type="button"
          className={styles.headerHelpButton}
          aria-label={`Explain ${help.title}`}
          onClick={(event) => {
            event.stopPropagation();
            setOpenHelpKey((current) => (current === helpKey ? null : helpKey));
          }}
        >
          ?
        </button>
        {isOpen && (
          <span className={`${styles.headerHelpPopover} ${popoverEdgeClass}`}>
            <strong>{help.title}</strong>
            <span>{help.body}</span>
          </span>
        )}
      </span>
    );
  };

  const SortableHeader: React.FC<{ sort: SortKey; label: string; helpKey?: HelpKey }> = ({
    sort,
    label,
    helpKey = sort,
  }) => (
    <span className={styles.headerWithHelp}>
      <button type="button" className={styles.sortButton} onClick={() => handleSort(sort)}>
        {label} <span>{getSortIndicator(sort)}</span>
      </button>
      <HelpButton helpKey={helpKey} />
    </span>
  );

  const TableHeaderCell: React.FC<{ column: ColumnKey; sort?: SortKey; label: string; helpKey?: HelpKey }> = ({
    column,
    sort,
    label,
    helpKey,
  }) => (
    <th>
      <span
        className={styles.analysisHeaderCell}
        data-filter-scope={FILTERABLE_COLUMNS.has(column) ? column : undefined}
      >
        {sort ? (
          <SortableHeader sort={sort} label={label} helpKey={helpKey || sort} />
        ) : (
          <span className={styles.headerWithHelp}>
            <span>{label}</span>
            <HelpButton helpKey={helpKey || (column as HelpKey)} />
          </span>
        )}
        {FILTERABLE_COLUMNS.has(column) && (
          <button
            type="button"
            className={`${styles.headerFilterButton} ${
              columnFilters[column] ? styles.headerFilterButtonActive : ''
            }`}
            onClick={(event) => {
              event.stopPropagation();
              const rect = event.currentTarget.getBoundingClientRect();
              setOpenColumnFilter((current) =>
                current?.column === column
                  ? null
                  : {
                      column,
                      anchorRect: {
                        left: rect.left,
                        bottom: rect.bottom,
                        width: rect.width,
                      },
                    }
              );
            }}
            title="筛选此列"
            aria-label={`筛选 ${label}`}
          >
            ▾
          </button>
        )}
        {openColumnFilter?.column === column && (
          <ColumnFilterControl
            column={column}
            value={columnFilters[column] || ''}
            anchorRect={openColumnFilter.anchorRect}
            onChange={updateColumnFilter}
            onClose={() => setOpenColumnFilter(null)}
          />
        )}
      </span>
    </th>
  );

  const syncHorizontalScroll = (
    source: React.UIEvent<HTMLDivElement>,
    targetRef: React.RefObject<HTMLDivElement>
  ) => {
    if (!targetRef.current) {
      return;
    }

    targetRef.current.scrollLeft = source.currentTarget.scrollLeft;
  };

  useEffect(() => {
    const updateTopScrollWidth = () => {
      const tableScroller = tableScrollRef.current;
      if (!tableScroller) {
        return;
      }

      setTopScrollWidth(tableScroller.scrollWidth);
    };

    updateTopScrollWidth();

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateTopScrollWidth)
        : null;

    if (observer && tableScrollRef.current) {
      observer.observe(tableScrollRef.current);
    }

    window.addEventListener('resize', updateTopScrollWidth);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateTopScrollWidth);
    };
  }, [filteredAndSortedResults.length, visibleColumns]);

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

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (
        target?.closest(`[data-filter-scope="${openColumnFilter.column}"]`) ||
        target?.closest(`[data-filter-popover="${openColumnFilter.column}"]`)
      ) {
        return;
      }

      setOpenColumnFilter(null);
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [openColumnFilter]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        ANALYSIS_VISIBLE_COLUMNS_STORAGE_KEY,
        JSON.stringify(Array.from(visibleColumns))
      );
    } catch (_error) {
      // Column preferences are convenience-only; ignore storage failures.
    }
  }, [visibleColumns]);

  return (
    <div className={styles.resultsTableArea}>
      <div ref={columnToolbarRef} className={styles.columnToolbar}>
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
        {onDeleteVisibleResults && filteredAndSortedResults.length > 0 && (
          <button
            type="button"
            className={styles.columnPickerButton}
            onClick={() => onDeleteVisibleResults(filteredAndSortedResults)}
            title={`删除当前表头筛选结果（${filteredAndSortedResults.length}）`}
          >
            🗑
          </button>
        )}
        {showColumnPicker && (
          <div className={styles.columnPickerPanel}>
            {COLUMN_OPTIONS.map((column) => (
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
      <div
        ref={topScrollRef}
        className={styles.topScrollBar}
        onScroll={(event) => syncHorizontalScroll(event, tableScrollRef)}
      >
        <div
          className={styles.topScrollInner}
          style={{ width: topScrollWidth }}
        />
      </div>
      <div
        ref={tableScrollRef}
        className={styles.tableWrapper}
        onScroll={(event) => syncHorizontalScroll(event, topScrollRef)}
      >
        <table className={styles.resultTable}>
        <thead>
          <tr>
            {isColumnVisible('groupTitle') && (
              <TableHeaderCell column="groupTitle" sort="groupTitle" label="组标题" />
            )}
            {isColumnVisible('keyword') && (
              <TableHeaderCell column="keyword" sort="keyword" label="关键词" />
            )}
            {isColumnVisible('timestamp') && (
              <TableHeaderCell column="timestamp" sort="timestamp" label="导入时间" />
            )}
            {isColumnVisible('relevance') && (
              <TableHeaderCell column="relevance" sort="relevance" label="相关度" />
            )}
            {isColumnVisible('productMatch') && (
              <TableHeaderCell column="productMatch" sort="productMatch" label="匹配" />
            )}
            {isColumnVisible('bizScore') && (
              <TableHeaderCell column="bizScore" sort="bizScore" label="业务分" />
            )}
            {isColumnVisible('searchVolume') && (
              <TableHeaderCell column="searchVolume" sort="searchVolume" label="搜索量" />
            )}
            {isColumnVisible('competition') && (
              <TableHeaderCell column="competition" sort="competition" label="竞争" />
            )}
            {isColumnVisible('cpc') && (
              <TableHeaderCell column="cpc" sort="cpc" label="CPC" />
            )}
            {isColumnVisible('marketPriority') && (
              <TableHeaderCell column="marketPriority" sort="marketPriority" label="优先级" />
            )}
            {isColumnVisible('marketSignal') && (
              <TableHeaderCell column="marketSignal" sort="marketSignal" label="市场信号" />
            )}
            {isColumnVisible('rating') && (
              <TableHeaderCell column="rating" sort="rating" label="星级" />
            )}
            {isColumnVisible('fitTag') && (
              <TableHeaderCell column="fitTag" sort="fitTag" label="用途" />
            )}
            {isColumnVisible('shortReason') && (
              <TableHeaderCell column="shortReason" sort="shortReason" label="原因" />
            )}
            {isColumnVisible('source') && (
              <TableHeaderCell column="source" sort="source" label="来源" />
            )}
            {isColumnVisible('lexiconRecommendation') && (
              <TableHeaderCell
                column="lexiconRecommendation"
                sort="lexiconRecommendation"
                label="状态"
              />
            )}
            {isColumnVisible('action') && (
              <TableHeaderCell column="action" label="操作" helpKey="action" />
            )}
          </tr>
        </thead>
        <tbody>
          {filteredAndSortedResults.map((result, index) => {
            const isSelected = selectedKeyword === result.keyword;
            const stars = getStarLabel(result.bizScore);
            const volumeState = getSearchVolumeStateMeta(result);
            const searchVolumeDisplay = getSearchVolumeDisplay(result);
            return (
              <tr
                key={`${result.product}-${result.keyword}-${index}`}
                className={isSelected ? styles.selectedRow : ''}
                onClick={() => onSelect(result)}
              >
                {isColumnVisible('groupTitle') && (
                  <td>
                    <span
                      className={styles.reasonCell}
                      title={result.groupTitle.rationale}
                    >
                      {result.groupTitle.title} ({result.groupTitle.confidence})
                    </span>
                  </td>
                )}
                {isColumnVisible('keyword') && <td className={styles.keywordCell}>{result.keyword}</td>}
                {isColumnVisible('timestamp') && <td>{formatImportTime(result)}</td>}
                {isColumnVisible('relevance') && <td>
                  <span className={styles.statusBadge} title={result.relevanceReason || ''}>
                    {result.relevanceScore ?? '-'} {result.relevanceLevel || ''}
                  </span>
                </td>}
                {isColumnVisible('productMatch') && <td>
                  <span className={`${styles.matchBadge} ${getMatchClass(result.productMatch)}`}>
                    {result.productMatch}
                  </span>
                </td>}
                {isColumnVisible('bizScore') && <td>{result.bizScore}</td>}
                {isColumnVisible('searchVolume') && <td>
                  <div className={styles.searchVolumeCell}>
                    {searchVolumeDisplay && (
                      <span className={styles.searchVolumeValue}>{searchVolumeDisplay}</span>
                    )}
                    {result.searchVolumeState !== 'loaded' && (
                      <span className={`${styles.volumeStateBadge} ${volumeState.className}`}>
                        {volumeState.label}
                      </span>
                    )}
                  </div>
                </td>}
                {isColumnVisible('competition') && <td>{result.competitionLabel || ''}</td>}
                {isColumnVisible('cpc') && <td>{result.cpcLabel || ''}</td>}
                {isColumnVisible('marketPriority') && <td>
                  <span
                    className={`${styles.marketPriorityBadge} ${getMarketPriorityClass(
                      result.marketPriority
                    )}`}
                  >
                    {result.marketPriority || 'Low Data'}
                  </span>
                </td>}
                {isColumnVisible('marketSignal') && <td>{result.marketSignal || 'Low Data'}</td>}
                {isColumnVisible('rating') && <td>
                  <span className={styles.ratingStars}>
                    <span className={styles.ratingStarsFilled}>{'★'.repeat(stars.filled)}</span>
                    <span className={styles.ratingStarsEmpty}>{'★'.repeat(stars.empty)}</span>
                  </span>
                </td>}
                {isColumnVisible('fitTag') && <td>{result.fitTag}</td>}
                {isColumnVisible('shortReason') && <td>
                  <span className={styles.reasonCell} title={result.shortReason}>
                    {result.shortReason}
                  </span>
                </td>}
                {isColumnVisible('source') && <td>{result.source}</td>}
                {isColumnVisible('lexiconRecommendation') && <td>
                  <span className={styles.statusBadge}>
                    {getStatusLabel(result.lexiconRecommendation)}
                  </span>
                </td>}
                {isColumnVisible('action') && <td>
                  <ActionCell
                    result={result}
                    workspace={workspace}
                    onIgnoreKeyword={onIgnoreKeyword}
                    onIgnoreProduct={onIgnoreProduct}
                  />
                </td>}
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
    </div>
  );
};

export default KeywordAnalysisTable;
