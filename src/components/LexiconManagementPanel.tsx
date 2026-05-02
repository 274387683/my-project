/**
 * Lexicon Management Panel
 * Main component for managing shared and product lexicons
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLexicon } from '../context/LexiconContext';
import { useRuleLexicon } from '../context/RuleLexiconContext';
import { useSeedExpansion } from '../context/SeedExpansionContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { LexiconItem, LexiconItemMetadata } from '../types/lexicon';
import { RuleLexiconState } from '../types/ruleLexicon';
import { SeedExpansionProductConfig, SeedExpansionState } from '../types/seedExpansion';
import { writeExternalExpansionHandoff } from '../utils/externalExpansionHandoff';
import styles from './LexiconManagementPanel.module.css';

type SharedCategory = 'intent' | 'standards' | 'applications' | 'specs';
type ProductCategory = 'core' | 'standards' | 'applications' | 'specs';
type LexiconPanelCategory = SharedCategory | ProductCategory;

type CoreReviewSuggestion = 'keep' | 'move_specs' | 'move_applications' | 'verify';
type ExternalSource = 'autocomplete' | 'serp_title' | 'related_search';
type ExternalEntrySource =
  | ExternalSource
  | 'google_autocomplete'
  | 'google_serp_title'
  | 'google_related_search';

interface ExternalExpansionEntry {
  id: string;
  keyword: string;
  source: ExternalEntrySource;
  seedQuery: string;
  rawTitle?: string;
}

interface TransferDestination {
  target: 'shared' | 'product';
  category: LexiconPanelCategory;
  product?: string;
}

interface DragState {
  itemIds: string[];
}

const SHARED_CATEGORY_OPTIONS: SharedCategory[] = ['intent', 'standards', 'applications', 'specs'];
const PRODUCT_CATEGORY_OPTIONS: ProductCategory[] = ['core', 'standards', 'applications', 'specs'];

const getCategoryLabel = (category: string) => {
  switch (category) {
    case 'core':
      return 'Core';
    case 'standards':
      return 'Standards';
    case 'applications':
      return 'Applications';
    case 'specs':
      return 'Specs';
    case 'intent':
      return 'Intent';
    default:
      return category;
  }
};

const parseCsvValues = (value: string): string[] => {
  const seen = new Set<string>();
  return value
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter((item) => {
      const key = item.toLowerCase();
      if (!key || seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
};

const formatMetadataList = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).join(', ')
    : '';

const EXTERNAL_EXPANSION_BASE_URL =
  import.meta.env.VITE_SYNC_SERVER_URL || 'http://localhost:3001';
const EXTERNAL_SERP_STATUS_KEY = 'keywordFactory.externalSerpBatchStatus';

const CORE_PRODUCT_FORM_HINTS = new Set([
  'bat',
  'batt',
  'batts',
  'blanket',
  'board',
  'mat',
  'panel',
  'pipe',
  'roll',
  'section',
  'slab',
]);

const CORE_APPLICATION_HINTS = new Set([
  'attic',
  'building',
  'ceiling',
  'duct',
  'facade',
  'floor',
  'hvac',
  'industrial',
  'pipe',
  'roof',
  'wall',
]);

const CORE_SPEC_HINTS = new Set([
  'acoustic',
  'density',
  'fire',
  'insulation',
  'resistance',
  'sound',
  'thermal',
  'thickness',
  'waterproof',
]);

const CORE_MATERIAL_HINTS = new Set([
  'aerogel',
  'calcium',
  'ceramic',
  'fiber',
  'fibre',
  'fiberglass',
  'glass',
  'mineral',
  'rock',
  'rockwool',
  'silicate',
  'stone',
  'wool',
]);

const CORE_GENERIC_MODIFIERS = new Set([
  ...Array.from(CORE_APPLICATION_HINTS),
  ...Array.from(CORE_SPEC_HINTS),
  'material',
  'product',
  'solution',
  'system',
]);

const normalizeCoreTerm = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');

const tokenizeCoreTerm = (value: string) => normalizeCoreTerm(value).split(' ').filter(Boolean);

const includesCoreSequence = (tokens: string[], sequence: string[]) => {
  if (sequence.length === 0 || sequence.length > tokens.length) {
    return false;
  }

  return tokens.some((_, index) =>
    sequence.every((token, offset) => tokens[index + offset] === token)
  );
};

const findShorterCoreCover = (term: string, coreItems: LexiconItem[]) => {
  const tokens = tokenizeCoreTerm(term);
  return coreItems
    .filter((item) => normalizeCoreTerm(item.label) !== normalizeCoreTerm(term))
    .map((item) => ({ item, tokens: tokenizeCoreTerm(item.label) }))
    .filter(({ tokens: coreTokens }) => coreTokens.length > 0 && coreTokens.length < tokens.length)
    .sort((a, b) => b.tokens.length - a.tokens.length)
    .find(({ tokens: coreTokens }) => includesCoreSequence(tokens, coreTokens));
};

const getRemainingTokensAfterCore = (tokens: string[], coreTokens: string[]) => {
  const remaining = [...tokens];
  coreTokens.forEach((coreToken) => {
    const index = remaining.indexOf(coreToken);
    if (index >= 0) {
      remaining.splice(index, 1);
    }
  });
  return remaining;
};

const hasCoreMaterialStructure = (tokens: string[]) => {
  const materialHits = tokens.filter((token) => CORE_MATERIAL_HINTS.has(token));
  return materialHits.length >= 2 || tokens.some((token) => ['aerogel', 'fiberglass', 'rockwool'].includes(token));
};

const getCoreReview = (
  item: LexiconItem,
  coreItems: LexiconItem[]
): { suggestion: CoreReviewSuggestion; label: string; reason: string } => {
  const tokens = tokenizeCoreTerm(item.label);
  const shorterCoreCover = findShorterCoreCover(item.label, coreItems);
  const hasProductForm = tokens.some((token) => CORE_PRODUCT_FORM_HINTS.has(token));
  const hasSpec = tokens.some((token) => CORE_SPEC_HINTS.has(token));
  const hasApplication = tokens.some((token) => CORE_APPLICATION_HINTS.has(token));

  if (shorterCoreCover) {
    const remainingTokens = getRemainingTokensAfterCore(tokens, shorterCoreCover.tokens);
    const onlyGenericModifiers =
      remainingTokens.length > 0 &&
      remainingTokens.every((token) => CORE_GENERIC_MODIFIERS.has(token));

    if (hasProductForm && !onlyGenericModifiers) {
      return {
        suggestion: 'keep',
        label: '保留 Core',
        reason: `已有短 Core「${shorterCoreCover.item.label}」覆盖，但该词包含产品形态，仍可能是独立产品类目。`,
      };
    }

    if (onlyGenericModifiers) {
      return {
        suggestion: hasApplication ? 'move_applications' : 'move_specs',
        label: hasApplication ? '建议移到 Applications' : '建议移到 Specs',
        reason: `已有短 Core「${shorterCoreCover.item.label}」覆盖，额外部分是泛修饰词，不适合继续放 Core。`,
      };
    }
  }

  if (tokens.length <= 2 && hasCoreMaterialStructure(tokens)) {
    return {
      suggestion: 'keep',
      label: '保留 Core',
      reason: '短材料本体词，适合作为 Core 判断基础。',
    };
  }

  if (hasProductForm && hasCoreMaterialStructure(tokens)) {
    return {
      suggestion: 'keep',
      label: '保留 Core',
      reason: '材料结构 + 产品形态，像真实产品/类目名；建议保留，必要时 Google 验证。',
    };
  }

  if (hasSpec) {
    return {
      suggestion: 'move_specs',
      label: '建议移到 Specs',
      reason: '更像性能/属性/规格词，不是产品本体。',
    };
  }

  if (hasApplication) {
    return {
      suggestion: 'move_applications',
      label: '建议移到 Applications',
      reason: '更像应用场景/使用位置词，不是产品本体。',
    };
  }

  return {
    suggestion: 'verify',
    label: '需要 Google 验证',
    reason: '本地规则无法确认它是否是稳定产品/类目名，建议用前 10 自然标题验证。',
  };
};

interface LexiconManagementPanelProps {
  defaultProduct?: string;
}

/**
 * Main lexicon management panel component
 */
export const LexiconManagementPanel: React.FC<LexiconManagementPanelProps> = ({
  defaultProduct = 'rockwool',
}) => {
  const lexicon = useLexicon();
  const ruleLexicon = useRuleLexicon();
  const seedExpansion = useSeedExpansion();
  const workspace = useWorkspace();
  const [selectedProduct, setSelectedProduct] = useState(defaultProduct);
  const [sharedCategory, setSharedCategory] = useState<SharedCategory>('intent');
  const [productCategory, setProductCategory] = useState<ProductCategory>('core');

  const products: string[] = [workspace.current];

  useEffect(() => {
    if (defaultProduct === workspace.current) {
      setSelectedProduct(defaultProduct);
    }
  }, [defaultProduct, workspace.current]);

  useEffect(() => {
    seedExpansion.ensureProductDefaults(selectedProduct);
  }, [seedExpansion, selectedProduct]);

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>📚 Lexicon Management</h1>

      <div className={styles.mainLayout}>
        {/* Shared Lexicon Section */}
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>🌍 Shared Lexicon</h2>
          </div>
          <p className={styles.sectionDescription}>
            Global keywords that apply across all products
          </p>

          <SharedLexiconPanel
            selectedCategory={sharedCategory}
            onCategoryChange={setSharedCategory}
            lexicon={lexicon}
            ruleLexicon={ruleLexicon}
            activeProduct={selectedProduct}
          />
        </section>

        {/* Product Lexicon Section */}
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>🏭 Product Lexicon</h2>
          </div>

          {/* Product Selector */}
          <div className={styles.productSelector}>
            <div className={styles.productDisplay}>
              <span className={styles.label}>Product:</span>
              <span className={styles.productValue}>
                {selectedProduct.charAt(0).toUpperCase() + selectedProduct.slice(1)}
              </span>
            </div>
          </div>

          {/* Product Lexicon Editor */}
          {lexicon.hasProduct(selectedProduct) && (
            <ProductLexiconPanel
              product={selectedProduct}
              selectedCategory={productCategory}
              onCategoryChange={setProductCategory}
              lexicon={lexicon}
              ruleLexicon={ruleLexicon}
            />
          )}
        </section>
      </div>

      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>🌱 Seed Expansion Base</h2>
        </div>
        <p className={styles.sectionDescription}>
          Build expansion seeds first, then combine them with standards, applications, specs, and
          intent terms before sending expanded keywords into scoring.
        </p>
        <SeedExpansionPanel
          product={selectedProduct}
          state={seedExpansion.state}
          onUpdate={seedExpansion.updateCategory}
        />
        <SearchPoolPanel config={seedExpansion.state.products[selectedProduct]} />
        <ExternalExpansionPanel config={seedExpansion.state.products[selectedProduct]} />
      </section>
    </div>
  );
};

interface SearchPoolPanelProps {
  config?: SeedExpansionProductConfig;
}

const normalizeSearchTerm = (value: string): string =>
  value.replace(/\s+/g, ' ').trim();

const addSearchTerm = (pool: string[], seen: Set<string>, term: string) => {
  const normalized = normalizeSearchTerm(term);
  if (!normalized) {
    return;
  }

  const key = normalized.toLowerCase();
  if (seen.has(key)) {
    return;
  }

  seen.add(key);
  pool.push(normalized);
};

const shouldExcludeSearchTerm = (term: string, exclusions: string[]): boolean => {
  const normalized = term.toLowerCase();
  return exclusions.some((exclusion) => normalized.includes(exclusion.toLowerCase()));
};

const buildSearchPool = (config?: SeedExpansionProductConfig): string[] => {
  if (!config) {
    return [];
  }

  const pool: string[] = [];
  const seen = new Set<string>();
  const exclusions = config.exclusions || [];
  const push = (term: string) => {
    if (!shouldExcludeSearchTerm(term, exclusions)) {
      addSearchTerm(pool, seen, term);
    }
  };

  for (const seed of config.seeds) {
    push(seed);
  }

  for (const seed of config.seeds) {
    for (const application of config.applications) {
      push(`${seed} ${application}`);
      push(`${application} ${seed}`);
    }
  }

  for (const seed of config.seeds) {
    for (const intent of config.intent) {
      push(`${seed} ${intent}`);
    }
  }

  for (const seed of config.seeds) {
    for (const spec of config.specs) {
      push(`${spec} ${seed}`);
      push(`${seed} ${spec}`);
    }
  }

  for (const seed of config.seeds) {
    for (const standard of config.standards) {
      push(`${standard} ${seed}`);
      push(`${seed} ${standard}`);
    }
  }

  for (const seed of config.seeds) {
    for (const application of config.applications) {
      for (const intent of config.intent) {
        push(`${seed} ${application} ${intent}`);
      }
    }
  }

  return pool;
};

const SearchPoolPanel: React.FC<SearchPoolPanelProps> = ({ config }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [copyMessage, setCopyMessage] = useState('');
  const pool = useMemo(() => buildSearchPool(config), [config]);

  const handleCopyPool = async () => {
    if (pool.length === 0) {
      setCopyMessage('No search pool terms yet.');
      return;
    }

    try {
      await navigator.clipboard.writeText(pool.join('\n'));
      setCopyMessage(`Copied ${pool.length} search terms.`);
    } catch (_error) {
      setCopyMessage('Copy failed. Please check clipboard permission.');
    }
  };

  return (
    <div className={styles.searchPoolPanel}>
      <button
        type="button"
        className={styles.seedAccordionHeader}
        onClick={() => setIsExpanded((current) => !current)}
      >
        <span className={styles.seedAccordionTitleWrap}>
          <span className={styles.ruleFieldLabel}>Search Pool</span>
          <span className={styles.ruleFieldHint}>
            Auto-combined from seed, application, intent, spec, and standard terms.
          </span>
        </span>
        <span className={styles.seedAccordionMeta}>
          <span className={styles.seedCountBadge}>{pool.length}</span>
          <span className={styles.seedAccordionCaret}>{isExpanded ? '▾' : '▸'}</span>
        </span>
      </button>

      {isExpanded && (
        <div className={styles.searchPoolBody}>
          <div className={styles.termActions}>
            <button type="button" className={styles.buttonEdit} onClick={handleCopyPool}>
              Copy Search Pool
            </button>
          </div>
          {copyMessage && <p className={styles.ruleFieldHint}>{copyMessage}</p>}
          {pool.length > 0 ? (
            <ul className={styles.termsList}>
              {pool.map((term) => (
                <li key={term} className={styles.termItem}>
                  <span className={styles.termLabel}>{term}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.emptyState}>No search pool terms yet</p>
          )}
        </div>
      )}
    </div>
  );
};

const externalSourceLabels: Record<ExternalEntrySource, string> = {
  autocomplete: 'Autocomplete',
  serp_title: 'SERP 标题',
  related_search: 'Related Searches',
  google_autocomplete: 'Autocomplete',
  google_serp_title: 'SERP 标题',
  google_related_search: 'Related Searches',
};

const cleanExternalTerm = (value: string) =>
  value
    .replace(/\s[-|]\s.*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const parseExternalTerms = (value: string): string[] => {
  const seen = new Set<string>();
  return value
    .split(/\r?\n/)
    .flatMap((line) => line.split(/\t|;|\|/))
    .map(cleanExternalTerm)
    .filter((term) => {
      const key = term.toLowerCase();
      if (!key || seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
};

const getGoogleSearchUrl = (query: string) =>
  `https://www.google.com/search?q=${encodeURIComponent(query)}`;

const getBatchKey = (start: number, end: number) => `${start + 1}-${end}`;

const ExternalExpansionPanel: React.FC<SearchPoolPanelProps> = ({ config }) => {
  const pool = useMemo(() => buildSearchPool(config), [config]);
  const [isExpanded, setIsExpanded] = useState(false);
  const [batchSize, setBatchSize] = useState(10);
  const [queueStart, setQueueStart] = useState(0);
  const [selectedSeedQuery, setSelectedSeedQuery] = useState('');
  const [selectedSource, setSelectedSource] = useState<ExternalSource>('autocomplete');
  const [pasteDraft, setPasteDraft] = useState('');
  const [entries, setEntries] = useState<ExternalExpansionEntry[]>([]);
  const [isScraping, setIsScraping] = useState(false);
  const [showSerpLinks, setShowSerpLinks] = useState(false);
  const [serpBatchStatus, setSerpBatchStatus] = useState<Record<string, 'queued' | 'synced'>>(
    () => {
      try {
        return JSON.parse(window.localStorage.getItem(EXTERNAL_SERP_STATUS_KEY) || '{}');
      } catch (_error) {
        return {};
      }
    }
  );
  const [message, setMessage] = useState('');
  const safeBatchSize = Math.max(1, Math.min(batchSize, 50));
  const safeQueueStart = Math.min(Math.max(queueStart, 0), Math.max(pool.length - 1, 0));
  const queryQueue = pool.slice(safeQueueStart, safeQueueStart + safeBatchSize);
  const queueEnd = queryQueue.length > 0 ? safeQueueStart + queryQueue.length : 0;
  const hasPreviousBatch = safeQueueStart > 0;
  const hasNextBatch = safeQueueStart + safeBatchSize < pool.length;
  const currentBatchKey = getBatchKey(safeQueueStart, queueEnd);
  const currentSerpStatus = serpBatchStatus[currentBatchKey];

  const updateSerpBatchStatus = (key: string, status: 'queued' | 'synced') => {
    setSerpBatchStatus((current) => {
      const next = {
        ...current,
        [key]: status,
      };
      window.localStorage.setItem(EXTERNAL_SERP_STATUS_KEY, JSON.stringify(next));
      return next;
    });
  };

  useEffect(() => {
    setSelectedSeedQuery((current) => current || pool[0] || '');
  }, [pool]);

  useEffect(() => {
    if (queueStart >= pool.length && pool.length > 0) {
      setQueueStart(Math.max(pool.length - safeBatchSize, 0));
    }
  }, [pool.length, queueStart, safeBatchSize]);

  const openGoogleSearch = (query: string) => {
    window.open(
      getGoogleSearchUrl(query),
      '_blank',
      'noopener,noreferrer'
    );
  };

  const handleAddPastedTerms = () => {
    const parsedTerms = parseExternalTerms(pasteDraft);
    if (parsedTerms.length === 0) {
      return;
    }

    setEntries((current) => {
      const seen = new Set(current.map((entry) => entry.keyword.toLowerCase()));
      const nextEntries = parsedTerms
        .filter((term) => {
          const key = term.toLowerCase();
          if (seen.has(key)) {
            return false;
          }
          seen.add(key);
          return true;
        })
        .map((term) => ({
          id: `${Date.now()}-${term}`,
          keyword: term,
          source: selectedSource,
          seedQuery: selectedSeedQuery || 'Manual',
        }));

      return [...current, ...nextEntries];
    });
    setMessage(`已加入 ${parsedTerms.length} 条外部扩词。`);
    setPasteDraft('');
  };

  const mergeEntries = (nextEntries: ExternalExpansionEntry[]) => {
    setEntries((current) => {
      const seen = new Set(current.map((entry) => entry.keyword.toLowerCase()));
      return [
        ...current,
        ...nextEntries.filter((entry) => {
          const key = entry.keyword.toLowerCase();
          if (seen.has(key)) {
            return false;
          }
          seen.add(key);
          return true;
        }),
      ];
    });
  };

  const handleAutoScrape = async () => {
    if (queryQueue.length === 0) {
      setMessage('Search Pool 还没有词。');
      return;
    }

    setIsScraping(true);
    setMessage(`正在抓取 ${queryQueue.length} 个 query 的 Autocomplete...`);

    try {
      const response = await fetch(`${EXTERNAL_EXPANSION_BASE_URL}/api/external-expansion/scrape`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          queries: queryQueue,
          maxQueries: safeBatchSize,
          sources: ['autocomplete'],
        }),
      });

      if (!response.ok) {
        throw new Error(`抓取失败 (${response.status})`);
      }

      const payload = await response.json();
      const scrapedEntries: ExternalExpansionEntry[] = Array.isArray(payload.entries)
        ? payload.entries.map((entry: any, index: number) => ({
            id: `${Date.now()}-${index}-${entry.keyword}`,
            keyword: String(entry.keyword || '').trim(),
            source: entry.source || 'google_serp_title',
            seedQuery: String(entry.seedQuery || ''),
            rawTitle: typeof entry.rawTitle === 'string' ? entry.rawTitle : undefined,
          })).filter((entry: ExternalExpansionEntry) => entry.keyword.length > 0)
        : [];

      mergeEntries(scrapedEntries);
      if (hasNextBatch) {
        setQueueStart((current) => Math.min(current + safeBatchSize, Math.max(pool.length - 1, 0)));
      }
      setMessage(
        `Autocomplete 抓取完成：本批 ${safeQueueStart + 1}-${queueEnd}，新增候选 ${
          scrapedEntries.length
        } 条。${hasNextBatch ? ' 已自动切到下一批。' : ' 已到最后一批。'}`
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? `自动抓取失败：${error.message}。请确认本地同步服务 npm run sync-server 正在运行。`
          : '自动抓取失败，请确认本地同步服务正在运行。'
      );
    } finally {
      setIsScraping(false);
    }
  };

  const handleOpenSerpBatch = () => {
    if (queryQueue.length === 0) {
      setMessage('Search Pool 还没有词。');
      return;
    }

    setShowSerpLinks((current) => !current);
    setMessage(
      `已显示当前批 ${safeQueueStart + 1}-${queueEnd} 的 SERP 链接。浏览器会拦截批量弹窗，所以现在改为逐个打开更稳。`
    );
  };

  const handleCopySerpLinks = async () => {
    if (queryQueue.length === 0) {
      setMessage('Search Pool 还没有词。');
      return;
    }

    try {
      await navigator.clipboard.writeText(queryQueue.map(getGoogleSearchUrl).join('\n'));
      setMessage(`已复制当前批 ${queryQueue.length} 个 Google SERP 链接。`);
    } catch (_error) {
      setMessage('复制 SERP 链接失败，请检查剪贴板权限。');
    }
  };

  const handleSendSerpQueue = async () => {
    if (queryQueue.length === 0) {
      setMessage('Search Pool 还没有词。');
      return;
    }

    try {
      const response = await fetch(`${EXTERNAL_EXPANSION_BASE_URL}/api/external-expansion/queue`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          queries: queryQueue,
          startIndex: 0,
          delayMs: 5000,
        }),
      });

      if (!response.ok) {
        throw new Error(`发送队列失败 (${response.status})`);
      }

      updateSerpBatchStatus(currentBatchKey, 'queued');
      setMessage(
        `已发送当前批 ${currentBatchKey} 共 ${queryQueue.length} 个 query 到 SERP 扩展队列。打开任意 Google 搜索页，点扩展里的“开始队列”。`
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? `发送 SERP 队列失败：${error.message}。请确认 npm run sync-server 正在运行。`
          : '发送 SERP 队列失败，请确认本地同步服务正在运行。'
      );
    }
  };

  const handlePullSerpSync = async () => {
    try {
      const response = await fetch(`${EXTERNAL_EXPANSION_BASE_URL}/api/external-expansion/latest`);

      if (!response.ok) {
        throw new Error(`同步失败 (${response.status})`);
      }

      const payload = await response.json();
      const batch = payload.batch;
      const syncedEntries: ExternalExpansionEntry[] = Array.isArray(batch?.entries)
        ? batch.entries
            .map((entry: any, index: number) => ({
              id: `${Date.now()}-serp-${index}-${entry.keyword}`,
              keyword: String(entry.keyword || '').trim(),
              source: entry.source || 'google_serp_title',
              seedQuery: String(entry.seedQuery || batch.query || ''),
              rawTitle: typeof entry.rawTitle === 'string' ? entry.rawTitle : undefined,
            }))
            .filter((entry: ExternalExpansionEntry) => entry.keyword.length > 0)
        : [];

      if (syncedEntries.length === 0) {
        setMessage('还没有可同步的 SERP / Related 数据。请先在 Google 页面用扩展同步。');
        return;
      }

      mergeEntries(syncedEntries);
      const syncedSeedQueries = new Set(syncedEntries.map((entry) => entry.seedQuery));
      const currentBatchSynced = queryQueue.some((query) => syncedSeedQueries.has(query));
      if (currentBatchSynced) {
        updateSerpBatchStatus(currentBatchKey, 'synced');
      }
      setMessage(
        `已从扩展同步 ${syncedEntries.length} 条 SERP / Related 候选。来源 query：${
          batch?.query || 'Unknown'
        }。${currentBatchSynced ? ` 当前批 ${currentBatchKey} 已标记为已同步。` : ''}`
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? `从扩展同步失败：${error.message}。请确认 npm run sync-server 正在运行。`
          : '从扩展同步失败，请确认本地同步服务正在运行。'
      );
    }
  };

  const expandedKeywords = entries.map((entry) => entry.keyword);

  const handleCopyExpanded = async () => {
    if (expandedKeywords.length === 0) {
      setMessage('还没有外部扩词。');
      return;
    }

    try {
      await navigator.clipboard.writeText(expandedKeywords.join('\n'));
      setMessage(`已复制 ${expandedKeywords.length} 个词，可粘贴到 Analyze。`);
    } catch (_error) {
      setMessage('复制失败，请检查剪贴板权限。');
    }
  };

  const handleSendToAnalyze = () => {
    if (expandedKeywords.length === 0) {
      setMessage('还没有外部扩词。');
      return;
    }

    writeExternalExpansionHandoff(expandedKeywords);
    setMessage(`已发送 ${expandedKeywords.length} 个词到 Analyze 输入框，切到 Analyze 页即可看到。`);
  };

  const handleRemoveEntry = (id: string) => {
    setEntries((current) => current.filter((entry) => entry.id !== id));
  };

  const goToPreviousBatch = () => {
    setQueueStart((current) => Math.max(current - safeBatchSize, 0));
  };

  const goToNextBatch = () => {
    setQueueStart((current) => Math.min(current + safeBatchSize, Math.max(pool.length - 1, 0)));
  };

  const resetQueueProgress = () => {
    setQueueStart(0);
    setMessage('已重置搜索队列进度。');
  };

  const resetSerpBatchMarks = () => {
    if (!window.confirm('清空所有 SERP 批次标记？不会删除扩词池数据。')) {
      return;
    }

    setSerpBatchStatus({});
    window.localStorage.removeItem(EXTERNAL_SERP_STATUS_KEY);
    setMessage('已清空 SERP 批次标记。');
  };

  return (
    <div className={styles.externalExpansionPanel}>
      <button
        type="button"
        className={styles.seedAccordionHeader}
        onClick={() => setIsExpanded((current) => !current)}
      >
        <span className={styles.seedAccordionTitleWrap}>
          <span className={styles.ruleFieldLabel}>External Expansion</span>
          <span className={styles.ruleFieldHint}>
            用 Search Pool 打开 Google，半自动收集 Autocomplete / SERP 标题 / Related Searches，再送回 Analyze 打分。
          </span>
        </span>
        <span className={styles.seedAccordionMeta}>
          <span className={styles.seedCountBadge}>{entries.length}</span>
          <span className={styles.seedAccordionCaret}>{isExpanded ? '▾' : '▸'}</span>
        </span>
      </button>

      {isExpanded && (
        <div className={styles.externalExpansionBody}>
          <div className={styles.externalControls}>
            <label className={styles.externalControl}>
              <span className={styles.ruleFieldLabel}>每批数量</span>
              <input
                type="number"
                min={1}
                max={50}
                value={batchSize}
                onChange={(event) => setBatchSize(Number(event.target.value) || 1)}
                className={styles.externalNumberInput}
              />
            </label>
            <label className={styles.externalControl}>
              <span className={styles.ruleFieldLabel}>起始位置</span>
              <input
                type="number"
                min={1}
                max={Math.max(pool.length, 1)}
                value={pool.length > 0 ? safeQueueStart + 1 : 0}
                onChange={(event) =>
                  setQueueStart(Math.max(Number(event.target.value) - 1, 0))
                }
                className={styles.externalNumberInput}
              />
            </label>
            <label className={styles.externalControl}>
              <span className={styles.ruleFieldLabel}>Seed Query</span>
              <select
                value={selectedSeedQuery}
                onChange={(event) => setSelectedSeedQuery(event.target.value)}
                className={styles.externalSelect}
              >
                {pool.map((query) => (
                  <option key={query} value={query}>
                    {query}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.externalControl}>
              <span className={styles.ruleFieldLabel}>手动粘贴来源</span>
              <select
                value={selectedSource}
                onChange={(event) => setSelectedSource(event.target.value as ExternalSource)}
                className={styles.externalSelect}
              >
                <option value="autocomplete">Autocomplete</option>
                <option value="serp_title">SERP 标题</option>
                <option value="related_search">Related Searches</option>
              </select>
            </label>
          </div>

          <div className={styles.externalQueue}>
            <div className={styles.externalQueueHeader}>
              <div className={styles.externalQueueTitle}>
                <span className={styles.ruleFieldLabel}>
                  Google 搜索队列：{queryQueue.length > 0 ? `${safeQueueStart + 1}-${queueEnd}` : 0} / {pool.length}
                </span>
                {currentSerpStatus && (
                  <span className={`${styles.serpBatchBadge} ${styles[`serpBatch_${currentSerpStatus}`]}`}>
                    {currentSerpStatus === 'synced' ? 'SERP 已同步' : 'SERP 已发送'}
                  </span>
                )}
              </div>
              <div className={styles.externalQueueActions}>
                <button
                  type="button"
                  className={styles.buttonSmall}
                  disabled={!hasPreviousBatch || isScraping}
                  onClick={goToPreviousBatch}
                >
                  上一批
                </button>
                <button
                  type="button"
                  className={styles.buttonSmall}
                  disabled={!hasNextBatch || isScraping}
                  onClick={goToNextBatch}
                >
                  下一批
                </button>
                <button
                  type="button"
                  className={styles.buttonSmall}
                  disabled={isScraping}
                  onClick={resetQueueProgress}
                >
                  重置进度
                </button>
                <button
                  type="button"
                  className={styles.buttonSmall}
                  disabled={isScraping}
                  onClick={resetSerpBatchMarks}
                >
                  清空SERP标记
                </button>
                <button
                  type="button"
                  className={styles.buttonValidate}
                  disabled={!selectedSeedQuery}
                  onClick={() => openGoogleSearch(selectedSeedQuery)}
                >
                  打开当前 Query
                </button>
                <button
                  type="button"
                  className={styles.buttonValidate}
                  disabled={queryQueue.length === 0 || isScraping}
                  onClick={handleAutoScrape}
                >
                  {isScraping ? '抓取中...' : '抓 Autocomplete 下一批'}
                </button>
              </div>
            </div>
            {queryQueue.length > 0 ? (
              <div className={styles.externalQueryList}>
                {queryQueue.map((query) => (
                  <button
                    type="button"
                    key={query}
                    className={`${styles.externalQueryButton} ${
                      currentSerpStatus ? styles[`externalQuery_${currentSerpStatus}`] : ''
                    }`}
                    onClick={() => {
                      setSelectedSeedQuery(query);
                      openGoogleSearch(query);
                    }}
                  >
                    {query}
                  </button>
                ))}
              </div>
            ) : (
              <p className={styles.emptyState}>Search Pool 还没有词。</p>
            )}
          </div>

          {showSerpLinks && queryQueue.length > 0 && (
            <div className={styles.serpLinkPanel}>
              <div className={styles.serpLinkHeader}>
                <span className={styles.ruleFieldLabel}>
                  当前批 SERP 链接：{safeQueueStart + 1}-{queueEnd}
                </span>
                <button type="button" className={styles.buttonSmall} onClick={handleCopySerpLinks}>
                  复制当前批链接
                </button>
              </div>
              <div className={styles.serpLinkList}>
                {queryQueue.map((query, index) => (
                  <a
                    key={query}
                    href={getGoogleSearchUrl(query)}
                    target="_blank"
                    rel="noreferrer"
                    className={styles.serpLinkItem}
                    onClick={() => setSelectedSeedQuery(query)}
                  >
                    <span>{safeQueueStart + index + 1}</span>
                    <strong>{query}</strong>
                  </a>
                ))}
              </div>
              <p className={styles.ruleFieldHint}>
                点开一个 Google 页面后，右下角点“同步SERP到工厂”；回到这里点“从扩展同步 SERP”。
              </p>
            </div>
          )}

          <div className={styles.externalPasteGrid}>
            <label className={styles.ruleField}>
              <span className={styles.ruleFieldLabel}>粘贴外部扩词/标题/相关搜索</span>
              <textarea
                value={pasteDraft}
                onChange={(event) => setPasteDraft(event.target.value)}
                className={styles.externalTextarea}
                placeholder="一行一个：Autocomplete、SERP 标题、Related Searches 都可以先贴进来..."
              />
            </label>
            <div className={styles.externalHelp}>
              <strong>使用方式</strong>
              <p>1. 当前自动批量只抓 Autocomplete，稳定、不容易 429。</p>
              <p>2. SERP 标题 / Related Searches 下一步用 Chrome 扩展从页面 DOM 同步。</p>
              <p>3. 临时需要 SERP 时，可以手动打开当前 Query 查看。</p>
              <p>4. 发送到 Analyze 打分，不直接进词库。</p>
            </div>
          </div>

          <div className={styles.serpSyncNotice}>
            <div className={styles.serpSyncText}>
              <strong>SERP / Related 同步入口</strong>
              <span>
                用 Chrome 扩展从已打开的 Google 页面读取自然标题和相关搜索，再同步回扩词池。
              </span>
            </div>
            <div className={styles.serpSyncActions}>
              <button type="button" className={styles.buttonSmall} onClick={handleOpenSerpBatch}>
                {showSerpLinks ? '隐藏当前批 SERP' : '显示当前批 SERP'}
              </button>
              <button type="button" className={styles.buttonSmall} onClick={handleCopySerpLinks}>
                复制当前批链接
              </button>
              <button type="button" className={styles.buttonSmall} onClick={handleSendSerpQueue}>
                发送当前批到扩展队列
              </button>
              <button type="button" className={styles.buttonSmall} onClick={handlePullSerpSync}>
                从扩展同步 SERP
              </button>
            </div>
          </div>

          <div className={styles.externalActions}>
            <button type="button" className={styles.buttonSave} onClick={handleAddPastedTerms}>
              加入扩词池
            </button>
            <button type="button" className={styles.buttonSmall} onClick={handleCopyExpanded}>
              Copy for Analyze
            </button>
            <button type="button" className={styles.buttonSmall} onClick={handleSendToAnalyze}>
              发送到 Analyze
            </button>
            <button
              type="button"
              className={styles.buttonDangerSmall}
              onClick={() => setEntries([])}
              disabled={entries.length === 0}
            >
              清空扩词池
            </button>
          </div>
          {message && <p className={styles.ruleFieldHint}>{message}</p>}

          {entries.length > 0 && (
            <div className={styles.externalResultTable}>
              <div className={styles.externalResultHeader}>
                <span>Expanded Keyword</span>
                <span>Source</span>
                <span>Seed Query</span>
                <span>Action</span>
              </div>
              {entries.map((entry) => (
                <div key={entry.id} className={styles.externalResultRow}>
                  <span>{entry.keyword}</span>
                  <span>{externalSourceLabels[entry.source]}</span>
                  <span title={entry.seedQuery}>{entry.seedQuery}</span>
                  <button
                    type="button"
                    className={styles.buttonRemove}
                    onClick={() => handleRemoveEntry(entry.id)}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface SeedExpansionPanelProps {
  product: string;
  state: SeedExpansionState;
  onUpdate: (
    product: string,
    category: keyof SeedExpansionState['products'][string],
    values: string[]
  ) => void;
}

const SeedExpansionPanel: React.FC<SeedExpansionPanelProps> = ({
  product,
  state,
  onUpdate,
}) => {
  const [expandedField, setExpandedField] = useState<string | null>('seeds');
  const config = state.products[product];
  const fields: Array<{
    key: keyof SeedExpansionState['products'][string];
    label: string;
    hint: string;
  }> = [
    { key: 'seeds', label: 'Seed Terms', hint: 'Core product names used to start expansion.' },
    { key: 'intent', label: 'Intent Modifiers', hint: 'Commercial intent terms to combine with seeds.' },
    { key: 'standards', label: 'Standard Modifiers', hint: 'Standards and certifications used in expansion.' },
    { key: 'applications', label: 'Application Modifiers', hint: 'Use cases and scenario phrases.' },
    { key: 'specs', label: 'Spec Modifiers', hint: 'Spec and feature phrases used in expansion.' },
    { key: 'exclusions', label: 'Exclusions', hint: 'Terms to filter out before scoring.' },
  ];

  return (
    <div className={styles.ruleEditor}>
      <div className={styles.ruleEditorGrid}>
        {fields.map((field) => (
          <div key={field.key} className={styles.ruleField}>
            <button
              type="button"
              className={styles.seedAccordionHeader}
              onClick={() =>
                setExpandedField((current) => (current === field.key ? null : field.key))
              }
            >
              <span className={styles.seedAccordionTitleWrap}>
                <span className={styles.ruleFieldLabel}>{field.label}</span>
                <span className={styles.ruleFieldHint}>{field.hint}</span>
              </span>
              <span className={styles.seedAccordionMeta}>
                <span className={styles.seedCountBadge}>{config?.[field.key]?.length || 0}</span>
                <span className={styles.seedAccordionCaret}>
                  {expandedField === field.key ? '▾' : '▸'}
                </span>
              </span>
            </button>
            {expandedField === field.key && (
              <SeedExpansionCategoryEditor
                items={config?.[field.key] || []}
                onUpdate={(values) => onUpdate(product, field.key, values)}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

interface SeedExpansionCategoryEditorProps {
  items: string[];
  onUpdate: (values: string[]) => void;
}

const SeedExpansionCategoryEditor: React.FC<SeedExpansionCategoryEditorProps> = ({
  items,
  onUpdate,
}) => {
  const editorInstanceId = useRef(`editor-${Math.random().toString(36).slice(2, 10)}`);
  const [showAddInput, setShowAddInput] = useState(false);
  const [draftTerm, setDraftTerm] = useState('');
  const [selectedTerm, setSelectedTerm] = useState<string | null>(null);
  const sortedItems = [...items].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: 'base' })
  );

  useEffect(() => {
    setSelectedTerm(null);
  }, [items]);

  const handleAddTerm = () => {
    const normalized = draftTerm.trim();
    if (!normalized) {
      return;
    }

    const exists = items.some(
      (item) => item.localeCompare(normalized, undefined, { sensitivity: 'base' }) === 0
    );
    if (exists) {
      window.alert(`Term "${normalized}" already exists.`);
      return;
    }

    onUpdate([...items, normalized]);
    setDraftTerm('');
    setShowAddInput(false);
  };

  const handleRemoveTerm = (term: string) => {
    if (!window.confirm(`Delete term "${term}"?`)) {
      return;
    }

    onUpdate(items.filter((item) => item !== term));
  };

  return (
    <div className={styles.editor}>
      <div className={styles.viewMode}>
        <div className={styles.termActions}>
          <button type="button" onClick={() => setShowAddInput(true)} className={styles.buttonEdit}>
            + Add Term
          </button>
        </div>
        {showAddInput && (
          <div className={styles.addInputPanel}>
            <input
              type="text"
              value={draftTerm}
              onChange={(e) => setDraftTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleAddTerm();
                }
                if (e.key === 'Escape') {
                  setShowAddInput(false);
                  setDraftTerm('');
                }
              }}
              className={styles.addInput}
              placeholder="Enter a new term..."
              autoFocus
            />
            <div className={styles.buttonGroup}>
              <button type="button" onClick={handleAddTerm} className={styles.buttonSave}>
                Add
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddInput(false);
                  setDraftTerm('');
                }}
                className={styles.buttonCancel}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
        {sortedItems.length > 0 ? (
          <ul className={styles.termsList}>
            {sortedItems.map((item) => (
              <li
                key={item}
                className={`${styles.termItem} ${
                  selectedTerm === item ? styles.termItemSelected : ''
                }`}
                onClick={() => setSelectedTerm(item)}
              >
                <span className={styles.termLabel}>{item}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveTerm(item)}
                  className={styles.buttonRemove}
                  title="Remove term"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.emptyState}>No terms added yet</p>
        )}
      </div>
    </div>
  );
};

/**
 * Shared Lexicon Panel Component
 */
interface SharedLexiconPanelProps {
  selectedCategory: SharedCategory;
  onCategoryChange: (category: SharedCategory) => void;
  lexicon: ReturnType<typeof useLexicon>;
  ruleLexicon: ReturnType<typeof useRuleLexicon>;
  activeProduct: string;
}

const SharedLexiconPanel: React.FC<SharedLexiconPanelProps> = ({
  selectedCategory,
  onCategoryChange,
  lexicon,
  ruleLexicon,
  activeProduct,
}) => {
  const categories: SharedCategory[] = SHARED_CATEGORY_OPTIONS;
  const items = lexicon.getSharedCategory(selectedCategory);
  const [showRules, setShowRules] = useState(false);

  return (
    <div className={styles.categoryPanel}>
      <div className={styles.categoryPanelHeader}>
        <span className={styles.rulePanelLabel}>Rule Lexicon</span>
        <button
          type="button"
          className={styles.ruleToggle}
          onClick={() => setShowRules((open) => !open)}
          title="Edit shared rule lexicon"
        >
          ⚙
        </button>
      </div>
      {/* Category Tabs */}
      <div className={styles.categoryTabs}>
        {categories.map((cat) => (
          <button
            key={cat}
            className={`${styles.categoryTab} ${
              selectedCategory === cat ? styles.categoryTabActive : ''
            }`}
            onClick={() => onCategoryChange(cat)}
          >
            {cat.charAt(0).toUpperCase() + cat.slice(1)}
          </button>
        ))}
      </div>

      {/* Terms Editor */}
      <CategoryEditor
        items={items}
        category={selectedCategory}
        product={undefined}
        activeProduct={activeProduct}
        lexicon={lexicon}
        collapsed={showRules}
      />
      {showRules && (
        <SharedRuleEditor
          state={ruleLexicon.state.shared}
          onUpdate={ruleLexicon.updateSharedCategory}
        />
      )}
    </div>
  );
};

/**
 * Product Lexicon Panel Component
 */
interface ProductLexiconPanelProps {
  product: string;
  selectedCategory: ProductCategory;
  onCategoryChange: (category: ProductCategory) => void;
  lexicon: ReturnType<typeof useLexicon>;
  ruleLexicon: ReturnType<typeof useRuleLexicon>;
}

const ProductLexiconPanel: React.FC<ProductLexiconPanelProps> = ({
  product,
  selectedCategory,
  onCategoryChange,
  lexicon,
  ruleLexicon,
}) => {
  const categories: ProductCategory[] = PRODUCT_CATEGORY_OPTIONS;
  const items = lexicon.getProductCategory(product, selectedCategory);
  const [showRules, setShowRules] = useState(false);

  return (
    <div className={styles.categoryPanel}>
      <div className={styles.categoryPanelHeader}>
        <span className={styles.rulePanelLabel}>Rule Lexicon</span>
        <button
          type="button"
          className={styles.ruleToggle}
          onClick={() => setShowRules((open) => !open)}
          title="Edit product rule lexicon"
        >
          ⚙
        </button>
      </div>
      {/* Category Tabs */}
      <div className={styles.categoryTabs}>
        {categories.map((cat) => (
          <button
            key={cat}
            className={`${styles.categoryTab} ${
              selectedCategory === cat ? styles.categoryTabActive : ''
            }`}
            onClick={() => onCategoryChange(cat)}
          >
            {cat.charAt(0).toUpperCase() + cat.slice(1)}
          </button>
        ))}
        {selectedCategory === 'core' && (
          <button
            type="button"
            className={styles.categoryIconAction}
            onClick={() => downloadCurrentProductLexiconTable(product, lexicon.state.products[product])}
            title="导出产品词库表"
            aria-label="导出产品词库表"
          >
            ⤓
          </button>
        )}
      </div>

      {/* Terms Editor */}
      <CategoryEditor
        items={items}
        category={selectedCategory}
        product={product}
        activeProduct={product}
        lexicon={lexicon}
        collapsed={showRules}
      />
    </div>
  );
};

interface CoreReviewPanelProps {
  product: string;
  items: LexiconItem[];
  lexicon: ReturnType<typeof useLexicon>;
}

const CoreReviewPanel: React.FC<CoreReviewPanelProps> = ({ product, items, lexicon }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const reviewedItems = useMemo(
    () =>
      [...items]
        .map((item) => ({
          item,
          review: getCoreReview(item, items),
        }))
        .sort((a, b) => {
          const order: Record<CoreReviewSuggestion, number> = {
            move_specs: 0,
            move_applications: 1,
            verify: 2,
            keep: 3,
          };
          return order[a.review.suggestion] - order[b.review.suggestion];
        }),
    [items]
  );

  const summary = useMemo(
    () => ({
      keep: reviewedItems.filter((entry) => entry.review.suggestion === 'keep').length,
      move: reviewedItems.filter((entry) =>
        ['move_specs', 'move_applications'].includes(entry.review.suggestion)
      ).length,
      verify: reviewedItems.filter((entry) => entry.review.suggestion === 'verify').length,
    }),
    [reviewedItems]
  );

  const addToProductCategoryIfMissing = (category: ProductCategory, label: string) => {
    const exists = lexicon
      .getProductCategory(product, category)
      .some((item) => normalizeCoreTerm(item.label) === normalizeCoreTerm(label));

    if (!exists) {
      lexicon.addProductItem(product, category, label, { score: 0 });
    }
  };

  const moveCoreItem = (item: LexiconItem, targetCategory: ProductCategory) => {
    if (
      !window.confirm(
        `Move "${item.label}" from Core to ${targetCategory.charAt(0).toUpperCase() + targetCategory.slice(1)}?`
      )
    ) {
      return;
    }

    addToProductCategoryIfMissing(targetCategory, item.label);
    lexicon.deleteProductItem(product, 'core', item.id);
  };

  const deleteCoreItem = (item: LexiconItem) => {
    if (!window.confirm(`Delete "${item.label}" from Core?`)) {
      return;
    }

    lexicon.deleteProductItem(product, 'core', item.id);
  };

  const openGoogleValidation = (term: string) => {
    window.open(
      `https://www.google.com/search?q=${encodeURIComponent(`"${term}"`)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  return (
    <div className={styles.coreReviewPanel}>
      <button
        type="button"
        className={styles.seedAccordionHeader}
        onClick={() => setIsExpanded((current) => !current)}
      >
        <span className={styles.seedAccordionTitleWrap}>
          <span className={styles.ruleFieldLabel}>Core 清理审核</span>
          <span className={styles.ruleFieldHint}>
            按“短材料本体 / 产品形态 / 泛修饰词”规则检查现有 Core，不会自动删除。
          </span>
        </span>
        <span className={styles.seedAccordionMeta}>
          <span className={styles.seedCountBadge}>{items.length}</span>
          <span className={styles.seedAccordionCaret}>{isExpanded ? '▾' : '▸'}</span>
        </span>
      </button>

      {isExpanded && (
        <div className={styles.coreReviewBody}>
          <div className={styles.coreReviewSummary}>
            <span>保留 {summary.keep}</span>
            <span>建议移出 {summary.move}</span>
            <span>需验证 {summary.verify}</span>
          </div>
          <div className={styles.coreReviewList}>
            {reviewedItems.map(({ item, review }) => (
              <div key={item.id} className={styles.coreReviewItem}>
                <div className={styles.coreReviewMain}>
                  <span className={styles.coreReviewTerm}>{item.label}</span>
                  <span className={`${styles.coreReviewBadge} ${styles[`coreReview_${review.suggestion}`]}`}>
                    {review.label}
                  </span>
                  <p className={styles.coreReviewReason}>{review.reason}</p>
                </div>
                <div className={styles.coreReviewActions}>
                  <button
                    type="button"
                    className={styles.buttonValidate}
                    onClick={() => openGoogleValidation(item.label)}
                  >
                    Google 验证
                  </button>
                  <button
                    type="button"
                    className={styles.buttonSmall}
                    onClick={() => moveCoreItem(item, 'specs')}
                  >
                    移到 Specs
                  </button>
                  <button
                    type="button"
                    className={styles.buttonSmall}
                    onClick={() => moveCoreItem(item, 'applications')}
                  >
                    移到 Applications
                  </button>
                  <button
                    type="button"
                    className={styles.buttonDangerSmall}
                    onClick={() => deleteCoreItem(item)}
                  >
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

interface SharedRuleEditorProps {
  state: RuleLexiconState['shared'];
  onUpdate: (category: keyof RuleLexiconState['shared'], values: string[]) => void;
}

const parseRuleLines = (value: string): string[] =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter((line, index, array) => line.length > 0 && array.indexOf(line) === index);

const escapeCsvCell = (value: string | number | null | undefined) => {
  const text = value == null ? '' : String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
};

const downloadCurrentProductLexiconTable = (
  productName: string,
  productLexicon?: {
    core: LexiconItem[];
    standards: LexiconItem[];
    applications: LexiconItem[];
    specs: LexiconItem[];
  }
) => {
  if (!productLexicon) {
    return;
  }

  const categories = ['core', 'standards', 'applications', 'specs'] as const;
  const columns = categories.map((category) =>
    [...(productLexicon[category] || [])]
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }))
      .map((item) => item.label)
  );
  const maxRows = Math.max(...columns.map((column) => column.length), 0);

  const csv = [
    ['Core', 'Standards', 'Applications', 'Specs'].join(','),
    ...Array.from({ length: maxRows }, (_, rowIndex) =>
      columns.map((column) => escapeCsvCell(column[rowIndex] ?? '')).join(',')
    ),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  const date = new Date().toISOString().split('T')[0];
  link.href = url;
  link.download = `${normalizeCoreTerm(productName).replace(/\s+/g, '-') || 'product'}-lexicon-table-${date}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
};

const SharedRuleEditor: React.FC<SharedRuleEditorProps> = ({ state, onUpdate }) => {
  const ruleGroups = [
    {
      title: 'Shared Rule Filters',
      fields: [
        { key: 'watch' as const, label: 'Watch' },
        { key: 'reject' as const, label: 'Reject' },
      ],
    },
  ];

  return (
    <div className={styles.ruleEditor}>
      {ruleGroups.map((group) => (
        <div key={group.title} className={styles.ruleGroup}>
          <h4 className={styles.ruleGroupTitle}>{group.title}</h4>
          <div className={styles.ruleEditorGrid}>
            {group.fields.map((field) => (
              <label key={field.key} className={styles.ruleField}>
                <span className={styles.ruleFieldLabel}>{field.label}</span>
                <textarea
                  value={(state[field.key] || []).join('\n')}
                  onChange={(e) => onUpdate(field.key, parseRuleLines(e.target.value))}
                  className={styles.ruleTextarea}
                  placeholder="One term per line"
                />
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

/**
 * Category Editor Component
 * Handles multiline term editing for a specific category
 */
interface CategoryEditorProps {
  items: LexiconItem[];
  category: string;
  product?: string;
  activeProduct: string;
  lexicon: ReturnType<typeof useLexicon>;
  collapsed?: boolean;
}

const CategoryEditor: React.FC<CategoryEditorProps> = ({
  items,
  category,
  product,
  activeProduct,
  lexicon,
  collapsed = false,
}) => {
  const [showAddInput, setShowAddInput] = useState(false);
  const [draftTerm, setDraftTerm] = useState('');
  const [selectedTermId, setSelectedTermId] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingLabelDraft, setEditingLabelDraft] = useState('');
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [selectionAnchorId, setSelectionAnchorId] = useState<string | null>(null);
  const [isPointerSelecting, setIsPointerSelecting] = useState(false);
  const visibleItems = useMemo(
    () =>
      category === 'core'
        ? [...items].sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }))
        : items,
    [category, items]
  );
  const selectedItem = visibleItems.find((item) => item.id === selectedTermId) || null;
  const currentMetadata = selectedItem?.metadata || {};

  useEffect(() => {
    setSelectedTermId(null);
    setEditingItemId(null);
    setEditingLabelDraft('');
  }, [items]);

  useEffect(() => {
    setSelectedItemIds((current) =>
      current.filter((itemId) => visibleItems.some((item) => item.id === itemId))
    );
  }, [visibleItems]);

  useEffect(() => {
    const stopSelecting = () => setIsPointerSelecting(false);
    window.addEventListener('mouseup', stopSelecting);
    return () => window.removeEventListener('mouseup', stopSelecting);
  }, []);

  useEffect(() => {
    if (collapsed) {
      setShowAddInput(false);
      setDraftTerm('');
    }
  }, [collapsed]);

  const parseDraftTerms = () =>
    draftTerm
      .split(/\r?\n/)
      .map((term) => term.trim())
      .filter((term, index, array) => term.length > 0 && array.indexOf(term) === index);

  const openGoogleValidation = (terms: string[]) => {
    if (terms.length === 0) {
      return;
    }

    const query = terms.length === 1 ? terms[0] : terms.map((term) => `"${term}"`).join(' OR ');
    window.open(
      `https://www.google.com/search?q=${encodeURIComponent(query)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const handleAddTerm = () => {
    const normalizedTerms = parseDraftTerms();

    if (normalizedTerms.length === 0) {
      return;
    }

    const existingLabels = new Set(
      items.map((item) => item.label.toLocaleLowerCase())
    );
    const termsToAdd = normalizedTerms.filter(
      (term) => !existingLabels.has(term.toLocaleLowerCase())
    );

    if (termsToAdd.length === 0) {
      window.alert('These terms already exist.');
      return;
    }

    termsToAdd.forEach((term) => {
      if (product) {
        lexicon.addProductItem(product, category, term, { score: 0 });
      } else {
        lexicon.addSharedItem(category, term, { score: 0 });
      }
    });

    setDraftTerm('');
    setShowAddInput(false);
  };

  const handleRemoveTerm = (itemId: string) => {
    const targetItem = items.find((item) => item.id === itemId);
    if (
      !window.confirm(
        `Delete term "${targetItem?.label || 'this term'}"?`
      )
    ) {
      return;
    }

    if (product) {
      lexicon.deleteProductItem(product, category, itemId);
    } else {
      lexicon.deleteSharedItem(category, itemId);
    }
  };

  const updateSelectedItem = (updates: Partial<LexiconItem>) => {
    if (!selectedItem) {
      return;
    }

    if (product) {
      lexicon.updateProductItem(product, category, selectedItem.id, updates);
      return;
    }

    lexicon.updateSharedItem(category, selectedItem.id, updates);
  };

  const updateMetadata = (updates: Partial<LexiconItemMetadata>) => {
    const nextMetadata = {
      ...(currentMetadata || {}),
      ...updates,
    };
    updateSelectedItem({ metadata: nextMetadata });
  };

  const startEditingItem = (item: LexiconItem) => {
    setSelectedTermId(item.id);
    setEditingItemId(item.id);
    setEditingLabelDraft(item.label);
  };

  const cancelEditingItem = () => {
    setEditingItemId(null);
    setEditingLabelDraft('');
  };

  const saveEditedItem = (item: LexiconItem) => {
    const normalized = editingLabelDraft.trim();
    if (!normalized) {
      window.alert('Term cannot be empty.');
      return;
    }

    const hasDuplicate = items.some(
      (entry) =>
        entry.id !== item.id &&
        entry.label.localeCompare(normalized, undefined, { sensitivity: 'base' }) === 0
    );
    if (hasDuplicate) {
      window.alert(`Term "${normalized}" already exists.`);
      return;
    }

    if (normalized !== item.label) {
      updateSelectedItem({ label: normalized });
    }
    cancelEditingItem();
  };

  const getTransferDestinations = (): TransferDestination[] => {
    const sameProductTargets = PRODUCT_CATEGORY_OPTIONS
      .filter((targetCategory) => !(product && targetCategory === category))
      .map((targetCategory) => ({
        target: 'product' as const,
        category: targetCategory,
        product: product || activeProduct,
      }));

    const sharedTargets = SHARED_CATEGORY_OPTIONS
      .filter((targetCategory) => !(product === undefined && targetCategory === category))
      .map((targetCategory) => ({
        target: 'shared' as const,
        category: targetCategory,
      }));

    return [...sameProductTargets, ...sharedTargets];
  };

  const moveItemsToIndex = (itemIds: string[], targetIndex: number) => {
    if (product) {
      lexicon.reorderProductItems(product, category, itemIds, targetIndex);
      return;
    }

    lexicon.reorderSharedItems(category, itemIds, targetIndex);
  };

  const getSelectedItems = () =>
    visibleItems.filter((item) => selectedItemIds.includes(item.id));

  const selectRangeToItem = (itemId: string) => {
    if (!selectionAnchorId) {
      setSelectedItemIds([itemId]);
      return;
    }

    const startIndex = visibleItems.findIndex((item) => item.id === selectionAnchorId);
    const endIndex = visibleItems.findIndex((item) => item.id === itemId);
    if (startIndex < 0 || endIndex < 0) {
      setSelectedItemIds([itemId]);
      return;
    }

    const [from, to] = startIndex <= endIndex ? [startIndex, endIndex] : [endIndex, startIndex];
    setSelectedItemIds(visibleItems.slice(from, to + 1).map((item) => item.id));
  };

  const getContextTargetItems = (contextItemId: string) =>
    selectedItemIds.includes(contextItemId) && selectedItemIds.length > 0
      ? getSelectedItems()
      : visibleItems.filter((item) => item.id === contextItemId);

  const handleGoogleValidationForItems = (itemsToValidate: LexiconItem[]) => {
    openGoogleValidation(itemsToValidate.map((item) => item.label));
  };

  const transferItem = (
    item: LexiconItem,
    destination: TransferDestination,
    options?: { skipConfirm?: boolean }
  ) => {
    const targetLabel =
      destination.target === 'shared'
        ? `Shared / ${getCategoryLabel(destination.category)}`
        : `${destination.product || activeProduct} / ${getCategoryLabel(destination.category)}`;

    if (!options?.skipConfirm && !window.confirm(`Transfer "${item.label}" to ${targetLabel}?`)) {
      return;
    }

    const normalizedLabel = normalizeCoreTerm(item.label);
    const alreadyExists =
      destination.target === 'shared'
        ? lexicon
            .getSharedCategory(destination.category)
            .some((entry) => normalizeCoreTerm(entry.label) === normalizedLabel)
        : lexicon
            .getProductCategory(destination.product || activeProduct, destination.category)
            .some((entry) => normalizeCoreTerm(entry.label) === normalizedLabel);

    if (!alreadyExists) {
      if (destination.target === 'shared') {
        lexicon.addSharedItem(destination.category, item.label, {
          description: item.description,
          score: item.score,
          metadata: item.metadata,
        });
      } else {
        lexicon.addProductItem(destination.product || activeProduct, destination.category, item.label, {
          description: item.description,
          score: item.score,
          metadata: item.metadata,
        });
      }
    }

    if (product) {
      lexicon.deleteProductItem(product, category, item.id);
    } else {
      lexicon.deleteSharedItem(category, item.id);
    }
  };

  const handleTransferItem = (item: LexiconItem, destination: TransferDestination) => {
    transferItem(item, destination);
  };

  const handleDeleteFromContextMenu = (item: LexiconItem) => {
    handleRemoveTerm(item.id);
  };

  const handleTransferItems = (itemsToTransfer: LexiconItem[], destination: TransferDestination) => {
    if (itemsToTransfer.length === 0) {
      return;
    }

    if (itemsToTransfer.length === 1) {
      handleTransferItem(itemsToTransfer[0], destination);
      return;
    }

    const targetLabel =
      destination.target === 'shared'
        ? `Shared / ${getCategoryLabel(destination.category)}`
        : `${destination.product || activeProduct} / ${getCategoryLabel(destination.category)}`;
    if (!window.confirm(`Transfer ${itemsToTransfer.length} selected term(s) to ${targetLabel}?`)) {
      return;
    }

    itemsToTransfer.forEach((item) => transferItem(item, destination, { skipConfirm: true }));
    setSelectedItemIds([]);
  };

  const handleDeleteItems = (itemsToDelete: LexiconItem[]) => {
    if (itemsToDelete.length === 0) {
      return;
    }

    if (itemsToDelete.length === 1) {
      handleDeleteFromContextMenu(itemsToDelete[0]);
      return;
    }

    if (!window.confirm(`Delete ${itemsToDelete.length} selected term(s)?`)) {
      return;
    }

    itemsToDelete.forEach((item) => {
      if (product) {
        lexicon.deleteProductItem(product, category, item.id);
      } else {
        lexicon.deleteSharedItem(category, item.id);
      }
    });
    setSelectedItemIds([]);
  };

  const handleDragStart = (item: LexiconItem) => {
    const itemIds =
      selectedItemIds.length > 0 && selectedItemIds.includes(item.id)
        ? selectedItemIds
        : [item.id];
    setDragState({
      itemIds,
    });
    setSelectedTermId(item.id);
  };

  const handleDropBeforeItem = (targetItemId: string) => {
    if (!dragState || dragState.itemIds.includes(targetItemId)) {
      return;
    }

    const remainingItems = visibleItems.filter((item) => !dragState.itemIds.includes(item.id));
    const targetIndex = remainingItems.findIndex((item) => item.id === targetItemId);
    moveItemsToIndex(dragState.itemIds, targetIndex >= 0 ? targetIndex : remainingItems.length);
    setDragState(null);
  };

  return (
    <div className={styles.editor}>
      {collapsed ? null : (
        <>
        <div className={styles.viewMode}>
          <div className={styles.termActions}>
            <button onClick={() => setShowAddInput(true)} className={styles.buttonEdit}>
              + Add Term
            </button>
          </div>
          {showAddInput && (
            <div className={styles.addInputPanel}>
              <textarea
                value={draftTerm}
                onChange={(e) => {
                  setDraftTerm(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setShowAddInput(false);
                    setDraftTerm('');
                  }
                }}
                className={styles.addInput}
                placeholder="One term per line..."
                autoFocus
              />
              <div className={styles.buttonGroup}>
                <button
                  type="button"
                  onClick={() => openGoogleValidation(parseDraftTerms())}
                  className={styles.buttonValidate}
                  disabled={parseDraftTerms().length === 0}
                >
                  Google 验证
                </button>
                <button onClick={handleAddTerm} className={styles.buttonSave}>
                  Add
                </button>
                <button
                  onClick={() => {
                    setShowAddInput(false);
                    setDraftTerm('');
                  }}
                  className={styles.buttonCancel}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
          {items.length > 0 ? (
            <div className={styles.termSheet}>
              <div className={styles.termSheetHeader}>
                <span className={styles.termSheetValue}>词条</span>
                {selectedItemIds.length > 1 ? (
                  <span className={styles.termSheetMeta}>已选 {selectedItemIds.length}</span>
                ) : null}
              </div>
              <ul className={styles.termsList}>
                {visibleItems.map((item) => (
                  <li
                    key={item.id}
                    className={`${styles.termItem} ${
                      selectedTermId === item.id ? styles.termItemSelected : ''
                    } ${
                      selectedItemIds.includes(item.id) ? styles.termItemChecked : ''
                    }`}
                    draggable
                    onClick={() => setSelectedTermId(item.id)}
                    onMouseDown={(event) => {
                      if (event.button !== 0) {
                        return;
                      }
                      setSelectedTermId(item.id);
                      setSelectionAnchorId(item.id);
                      setSelectedItemIds([item.id]);
                      setIsPointerSelecting(true);
                    }}
                    onMouseEnter={() => {
                      if (isPointerSelecting) {
                        selectRangeToItem(item.id);
                      }
                    }}
                    onDragStart={() => handleDragStart(item)}
                    onDragEnd={() => setDragState(null)}
                    onDragOver={(event) => {
                      if (dragState && !dragState.itemIds.includes(item.id)) {
                        event.preventDefault();
                      }
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      handleDropBeforeItem(item.id);
                    }}
                  >
                    {editingItemId === item.id ? (
                      <div
                        className={styles.termInlineEditor}
                        onClick={(event) => event.stopPropagation()}
                      >
                        <input
                          className={styles.termInlineInput}
                          value={editingLabelDraft}
                          onChange={(event) => setEditingLabelDraft(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.preventDefault();
                              saveEditedItem(item);
                            }
                            if (event.key === 'Escape') {
                              event.preventDefault();
                              cancelEditingItem();
                            }
                          }}
                          autoFocus
                        />
                        <button
                          type="button"
                          className={styles.termActionButton}
                          onClick={() => saveEditedItem(item)}
                        >
                          保存
                        </button>
                        <button
                          type="button"
                          className={styles.termActionButton}
                          onClick={cancelEditingItem}
                        >
                          取消
                        </button>
                      </div>
                    ) : (
                      <span className={styles.termLabel}>{item.label}</span>
                    )}
                    {selectedTermId === item.id ? (
                      <div
                        className={styles.termRowActions}
                        onClick={(event) => event.stopPropagation()}
                      >
                        <button
                          type="button"
                          className={styles.termActionButton}
                          onClick={() => handleGoogleValidationForItems(getContextTargetItems(item.id))}
                        >
                          Google 验证
                        </button>
                        <select
                          className={styles.termActionSelect}
                          defaultValue=""
                          onChange={(event) => {
                            const value = event.target.value;
                            if (!value) {
                              return;
                            }
                            const [target, categoryKey] = value.split(':');
                            if (!target || !categoryKey) {
                              return;
                            }
                            handleTransferItems(getContextTargetItems(item.id), {
                              target: target === 'shared' ? 'shared' : 'product',
                              category: categoryKey as LexiconPanelCategory,
                              product: target === 'product' ? activeProduct : undefined,
                            });
                            event.target.value = '';
                          }}
                        >
                          <option value="">移库到...</option>
                          {getTransferDestinations().map((destination) => (
                            <option
                              key={`${destination.target}:${destination.product || 'shared'}:${destination.category}`}
                              value={`${destination.target}:${destination.category}`}
                            >
                              {destination.target === 'shared'
                                ? `Shared / ${getCategoryLabel(destination.category)}`
                                : `${destination.product || activeProduct} / ${getCategoryLabel(destination.category)}`}
                            </option>
                          ))}
                        </select>
                        <select
                          className={styles.termActionSelect}
                          defaultValue=""
                          onChange={(event) => {
                            const value = event.target.value;
                            if (value === 'edit') {
                              startEditingItem(item);
                            }
                            if (value === 'delete') {
                              handleDeleteItems(getContextTargetItems(item.id));
                            }
                            event.target.value = '';
                          }}
                        >
                          <option value="">编辑</option>
                          <option value="edit">编辑词条</option>
                          <option value="delete">删除</option>
                        </select>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className={styles.emptyState}>No terms added yet</p>
          )}
          {selectedItem && (
            <div className={styles.termDetailPanel}>
              <div className={styles.termDetailHeader}>
                <strong>{selectedItem.label}</strong>
                <span>{getCategoryLabel(category)}</span>
              </div>
              <div className={styles.termDetailGrid}>
                <label className={styles.termField}>
                  <span className={styles.ruleFieldLabel}>Description</span>
                  <input
                    className={styles.termFieldInput}
                    value={selectedItem.description || ''}
                    onChange={(event) => updateSelectedItem({ description: event.target.value })}
                    placeholder="用途、说明、备注"
                  />
                </label>
                <label className={styles.termField}>
                  <span className={styles.ruleFieldLabel}>Canonical Title</span>
                  <input
                    className={styles.termFieldInput}
                    value={typeof currentMetadata.canonicalTitle === 'string' ? currentMetadata.canonicalTitle : ''}
                    onChange={(event) => updateMetadata({ canonicalTitle: event.target.value })}
                    placeholder="统一显示标题"
                  />
                </label>
                <label className={styles.termField}>
                  <span className={styles.ruleFieldLabel}>Scenario Group Key</span>
                  <input
                    className={styles.termFieldInput}
                    value={typeof currentMetadata.scenarioGroupKey === 'string' ? currentMetadata.scenarioGroupKey : ''}
                    onChange={(event) => updateMetadata({ scenarioGroupKey: event.target.value })}
                    placeholder="如 pipe-system"
                  />
                </label>
                <label className={styles.termField}>
                  <span className={styles.ruleFieldLabel}>Scenario Group Label</span>
                  <input
                    className={styles.termFieldInput}
                    value={typeof currentMetadata.scenarioGroupLabel === 'string' ? currentMetadata.scenarioGroupLabel : ''}
                    onChange={(event) => updateMetadata({ scenarioGroupLabel: event.target.value })}
                    placeholder="如 Pipe System"
                  />
                </label>
                <label className={`${styles.termField} ${styles.termFieldWide}`}>
                  <span className={styles.ruleFieldLabel}>Mapped Core Terms</span>
                  <input
                    className={styles.termFieldInput}
                    value={formatMetadataList(currentMetadata.mappedCoreTerms)}
                    onChange={(event) => updateMetadata({ mappedCoreTerms: parseCsvValues(event.target.value) })}
                    placeholder="rock wool, mineral wool"
                  />
                </label>
                <label className={`${styles.termField} ${styles.termFieldWide}`}>
                  <span className={styles.ruleFieldLabel}>Mapped Scenario Groups</span>
                  <input
                    className={styles.termFieldInput}
                    value={formatMetadataList(currentMetadata.mappedScenarioGroups)}
                    onChange={(event) => updateMetadata({ mappedScenarioGroups: parseCsvValues(event.target.value) })}
                    placeholder="pipe-system, facade-system"
                  />
                </label>
              </div>
              <p className={styles.termDetailHint}>
                场景词可以共用同一个 Group Key，并通过 Core / Scenario Group 映射给后续组词使用。
              </p>
            </div>
          )}
        </div>
        </>
      )}
    </div>
  );
};

export default LexiconManagementPanel;
