/**
 * Keyword Analyzer Component
 * Main UI for analyzing keywords
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLexicon } from '../context/LexiconContext';
import { useRuleLexicon } from '../context/RuleLexiconContext';
import { useCandidateContext } from '../context/CandidateContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useKeywordAnalysis } from '../hooks/useKeywordAnalysis';
import { AdsSyncLatestResponse } from '../types/adsSync';
import KeywordAnalysisResultComponent from './KeywordAnalysisResult';
import KeywordAnalysisTable from './KeywordAnalysisTable';
import { exportAndDownloadResults } from '../utils/csvExport';
import { rerunAnalysisBatch } from '../utils/analysisRerun';
import { analyzeKeyword } from '../utils/keywordAnalyzer';
import { parseSearchVolume } from '../utils/searchVolume';
import { extractLexiconCandidates } from '../utils/lexiconCandidateExtractor';
import {
  clearExternalExpansionHandoff,
  readExternalExpansionHandoff,
} from '../utils/externalExpansionHandoff';
import { KeywordAnalysisResult } from '../types/keywordAnalysis';
import { requestLocalServerBackup } from '../utils/dataRepository';
import { addIgnoredKeywords, addIgnoredProduct } from '../utils/analysisExclusions';
import styles from './KeywordAnalyzer.module.css';

const ADS_SYNC_BASE_URL = import.meta.env.VITE_SYNC_SERVER_URL || 'http://localhost:3001';

const normalizeCandidatePhrase = (value: string) =>
  value.trim().toLowerCase().replace(/\s+/g, ' ');

interface KeywordAnalyzerProps {
  defaultProduct?: string;
}

interface SearchVolumeMeta {
  value: number | null;
  label: string | null;
  syncState: 'pending' | 'attempted_empty' | 'loaded';
}

interface KeywordInputRow {
  keyword: string;
  searchVolume: number | null;
  searchVolumeLabel: string | null;
  competitionLabel?: string | null;
  cpcLabel?: string | null;
}

type CleanupFilterKey = 'all' | 'keep' | 'product' | 'seo' | 'ads' | 'watch' | 'delete';

const shouldSuggestDelete = (result: KeywordAnalysisResult) => {
  // Conservative delete: these keywords are already Google-validated product terms,
  // so weak/low-data signals should usually become Watch, not automatic deletion.
  return (
    (result.relevanceLevel === 'Exclude' && (result.relevanceScore ?? 0) < 30) ||
    (result.lexiconRecommendation === 'reject' && result.bizScore < 30)
  );
};

const matchesCleanupFilter = (
  result: KeywordAnalysisResult,
  filter: CleanupFilterKey
) => {
  switch (filter) {
    case 'keep':
      return !shouldSuggestDelete(result);
    case 'product':
      return result.fitTag === 'Product' && !shouldSuggestDelete(result);
    case 'seo':
      return result.fitTag === 'SEO' && !shouldSuggestDelete(result);
    case 'ads':
      return result.fitTag === 'Ads' && !shouldSuggestDelete(result);
    case 'watch':
      return result.fitTag === 'Watch' && !shouldSuggestDelete(result);
    case 'delete':
      return shouldSuggestDelete(result);
    case 'all':
    default:
      return true;
  }
};

/**
 * Main keyword analyzer component
 */
export const KeywordAnalyzer: React.FC<KeywordAnalyzerProps> = ({
  defaultProduct = 'rockwool',
}) => {
  const lexicon = useLexicon();
  const ruleLexicon = useRuleLexicon();
  const candidates = useCandidateContext();
  const workspace = useWorkspace();
  const analysis = useKeywordAnalysis();
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedProduct, setSelectedProduct] = useState(defaultProduct);
  const [batchKeywords, setBatchKeywords] = useState('');
  const [searchVolumeMap, setSearchVolumeMap] = useState<Record<string, SearchVolumeMeta>>({});
  const [selectedResult, setSelectedResult] = useState<
    import('../types/keywordAnalysis').KeywordAnalysisResult | null
  >(null);
  const [isRerunning, setIsRerunning] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [syncMessage, setSyncMessage] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [copyMessage, setCopyMessage] = useState('');
  const [reserveMessage, setReserveMessage] = useState('');
  const [cleanupFilter, setCleanupFilter] = useState<CleanupFilterKey>('all');
  const [keywordFilter, setKeywordFilter] = useState('');

  const products: string[] = [workspace.current];

  useEffect(() => {
    if (defaultProduct === workspace.current) {
      setSelectedProduct(defaultProduct);
    }
  }, [defaultProduct, workspace.current]);

  useEffect(() => {
    if (
      analysis.results.length === 0 ||
      analysis.results.every((result) => typeof result.relevanceScore === 'number')
    ) {
      return;
    }

    const refreshedResults = rerunAnalysisBatch(
      analysis.results,
      lexicon.state.shared,
      (product) => lexicon.state.products[product] || lexicon.state.products[selectedProduct],
      ruleLexicon.state
    );

    analysis.setResults(refreshedResults);
  }, [
    analysis,
    lexicon.state.products,
    lexicon.state.shared,
    ruleLexicon.state,
    selectedProduct,
  ]);

  const parseLineKeywords = (value: string): string[] =>
    value
      .split('\n')
      .map((keyword) => keyword.trim())
      .filter((keyword) => keyword.length > 0);

  useEffect(() => {
    const handoffKeywords = readExternalExpansionHandoff();
    if (handoffKeywords.length === 0) {
      return;
    }

    setBatchKeywords((current) => {
      const seen = new Set(parseLineKeywords(current).map((keyword) => keyword.toLowerCase()));
      const nextKeywords = [
        ...parseLineKeywords(current),
        ...handoffKeywords.filter((keyword) => {
          const key = keyword.toLowerCase();
          if (seen.has(key)) {
            return false;
          }
          seen.add(key);
          return true;
        }),
      ];
      return nextKeywords.join('\n');
    });
    setSyncMessage(`已从 External Expansion 导入 ${handoffKeywords.length} 个词，确认后可分析。`);
    clearExternalExpansionHandoff();
  }, []);

  const parseUploadRows = (value: string): KeywordInputRow[] => {
    const lines = value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    return lines
      .map((line) => {
        const cells = line
          .split(/\t|,|;|\|/)
          .map((cell) => cell.trim())
          .filter((cell) => cell.length > 0);
        const keyword = cells[0] || '';
        const parsedVolume = parseSearchVolume(cells[1] || '');
        return {
          keyword,
          searchVolume: parsedVolume.value,
          searchVolumeLabel: parsedVolume.label,
        };
      })
      .filter(
        (row, index, array) =>
          row.keyword.length > 0 &&
          array.findIndex((candidate) => candidate.keyword === row.keyword) === index
      );
  };

  const applyKeywordRows = (rows: KeywordInputRow[]) => {
    setBatchKeywords(rows.map((row) => row.keyword).join('\n'));
    setSearchVolumeMap(
      rows.reduce<Record<string, SearchVolumeMeta>>((acc, row) => {
        acc[row.keyword] = {
          value: row.searchVolume,
          label: row.searchVolumeLabel,
          syncState:
            row.searchVolume !== null || row.searchVolumeLabel
              ? 'loaded'
              : 'pending',
        };
        return acc;
      }, {})
    );
  };

  const analyzeKeywordRows = (rows: KeywordInputRow[]) => {
    if (rows.length === 0) {
      return;
    }

    analysis.analyzeBatch(
      rows.map((row) => ({
        keyword: row.keyword,
        searchVolume: row.searchVolume,
        searchVolumeLabel: row.searchVolumeLabel,
        searchVolumeState:
          searchVolumeMap[row.keyword]?.syncState ??
          (row.searchVolume !== null || row.searchVolumeLabel ? 'loaded' : 'pending'),
        competitionLabel: row.competitionLabel ?? null,
        cpcLabel: row.cpcLabel ?? null,
      })),
      {
        product: selectedProduct,
        sharedLexicon: lexicon.state.shared,
        productLexicon: lexicon.state.products[selectedProduct],
        ruleLexicon: ruleLexicon.state,
      }
    );
  };

  const handleBatchAnalyze = () => {
    const keywords = parseLineKeywords(batchKeywords);
    if (keywords.length === 0) return;

    setCleanupFilter('all');
    setKeywordFilter('');
    analyzeKeywordRows(
      keywords.map((keyword) => ({
        keyword,
        searchVolume: searchVolumeMap[keyword]?.value ?? null,
        searchVolumeLabel: searchVolumeMap[keyword]?.label ?? null,
        searchVolumeState: searchVolumeMap[keyword]?.syncState ?? 'pending',
      }))
    );

    setBatchKeywords('');
    setSearchVolumeMap({});
    setSyncMessage('');
  };

  const handleKeywordInputChange = (value: string) => {
    setBatchKeywords(value);
    setSearchVolumeMap((prev) => {
      const nextKeywords = parseLineKeywords(value);
      return nextKeywords.reduce<Record<string, SearchVolumeMeta>>((acc, keyword) => {
        if (keyword in prev) {
          acc[keyword] = prev[keyword];
        } else {
          acc[keyword] = {
            value: null,
            label: null,
            syncState: 'pending',
          };
        }
        return acc;
      }, {});
    });

    if (uploadError) {
      setUploadError('');
    }

    if (syncMessage) {
      setSyncMessage('');
    }
  };

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      const content = await file.text();
      const rows = parseUploadRows(content);
      if (rows.length === 0) {
        setUploadError('No keywords found in column A.');
        return;
      }

      applyKeywordRows(rows);
      setUploadError('');
      setSyncMessage('');
    } catch (error) {
      console.error('Error reading upload:', error);
      setUploadError('Unable to read this file. Please use CSV or TXT.');
    } finally {
      event.target.value = '';
    }
  };

  const handlePullAdsSync = async () => {
    setIsSyncing(true);
    setSyncMessage('');
    setUploadError('');

    try {
      const response = await fetch(`${ADS_SYNC_BASE_URL}/api/extension/latest`);
      if (!response.ok) {
        throw new Error(`Unable to load sync batch (${response.status})`);
      }

      const payload = (await response.json()) as AdsSyncLatestResponse;
      const rows =
        payload.batch?.keywords
          .map((entry) => {
            const parsedVolume = parseSearchVolume(entry.searchVolume);
            return {
              keyword: entry.keyword.trim(),
              searchVolume: parsedVolume.value,
              searchVolumeLabel: parsedVolume.label,
              competitionLabel: entry.competition?.trim() || null,
              cpcLabel: entry.cpc?.trim() || null,
            };
          })
          .filter((row) => row.keyword.length > 0) || [];

      if (rows.length === 0) {
        setSyncMessage('还没有从 Ads 同步回来的关键词。');
        return;
      }

      const syncedRowsByKeyword = rows.reduce<Record<string, KeywordInputRow>>((acc, row) => {
        acc[row.keyword] = row;
        return acc;
      }, {});

      const nextResults = analysis.results.map((result) => {
        const syncedRow = syncedRowsByKeyword[result.keyword];
        if (!syncedRow) {
          return result;
        }

        const nextSearchVolumeState =
          syncedRow.searchVolume !== null || syncedRow.searchVolumeLabel
            ? 'loaded'
            : 'attempted_empty';

        const refreshedResult = analyzeKeyword({
          keyword: result.keyword,
          product: result.product,
          searchVolume: syncedRow.searchVolume,
          searchVolumeLabel: syncedRow.searchVolumeLabel,
          searchVolumeState: nextSearchVolumeState,
          competitionLabel: syncedRow.competitionLabel ?? null,
          cpcLabel: syncedRow.cpcLabel ?? null,
          sharedLexicon: lexicon.state.shared,
          productLexicon: lexicon.state.products[result.product],
          ruleLexicon: ruleLexicon.state,
        });

        return {
          ...refreshedResult,
          source: result.source,
        };
      });

      const matchedCount = nextResults.filter((result, index) => {
        const previous = analysis.results[index];
        return (
          previous.keyword === result.keyword &&
          syncedRowsByKeyword[result.keyword] !== undefined
        );
      }).length;

      if (matchedCount === 0) {
        setSyncMessage('同步成功，但没有匹配到当前列表中的关键词。');
        return;
      }

      analysis.setResults(nextResults);
      setSearchVolumeMap((prev) => {
        const next = { ...prev };
        for (const result of nextResults) {
          if (!syncedRowsByKeyword[result.keyword]) {
            continue;
          }

          next[result.keyword] = {
            value: result.searchVolume ?? null,
            label: result.searchVolumeLabel ?? null,
            syncState: result.searchVolumeState ?? 'pending',
          };
        }
        return next;
      });
      setSyncMessage(`已同步 ${matchedCount} 条当前关键词的搜索量。`);
    } catch (error) {
      console.error('Error loading Ads sync batch:', error);
      setSyncMessage('读取 Ads 同步数据失败，请确认本地同步服务正在运行。');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleCopyKeywords = async () => {
    const pendingKeywords = analysis.results
      .filter((result) => (result.searchVolumeState ?? 'pending') === 'pending')
      .map((result) => result.keyword);

    if (pendingKeywords.length === 0) {
      setCopyMessage('没有未同步的关键词。');
      return;
    }

    try {
      await navigator.clipboard.writeText(pendingKeywords.join('\n'));
      setCopyMessage(`已复制 ${pendingKeywords.length} 条待补搜索量关键词。`);
    } catch (error) {
      console.error('Error copying keywords:', error);
      setCopyMessage('复制失败，请检查浏览器剪贴板权限。');
    }
  };

  const filteredResults = useMemo(
    () => {
      const normalizedKeywordFilter = keywordFilter.trim().toLowerCase();
      return analysis.results.filter((result) => {
        const cleanupMatch = matchesCleanupFilter(result, cleanupFilter);
        const keywordMatch =
          normalizedKeywordFilter.length === 0 ||
          result.keyword.toLowerCase().includes(normalizedKeywordFilter);

        return cleanupMatch && keywordMatch;
      });
    },
    [analysis.results, cleanupFilter, keywordFilter]
  );

  const cleanupStats = useMemo(
    () => ({
      all: analysis.results.length,
      keep: analysis.results.filter((result) => matchesCleanupFilter(result, 'keep')).length,
      product: analysis.results.filter((result) => matchesCleanupFilter(result, 'product')).length,
      seo: analysis.results.filter((result) => matchesCleanupFilter(result, 'seo')).length,
      ads: analysis.results.filter((result) => matchesCleanupFilter(result, 'ads')).length,
      watch: analysis.results.filter((result) => matchesCleanupFilter(result, 'watch')).length,
      delete: analysis.results.filter((result) => matchesCleanupFilter(result, 'delete')).length,
    }),
    [analysis.results]
  );

  const handleExtractLexiconCandidates = () => {
    if (analysis.results.length === 0) {
      return;
    }

    const processedCandidateKeys = new Set(
      candidates.candidates
        .filter(
          (candidate) =>
            candidate.workspace === workspace.current &&
            candidate.product === selectedProduct &&
            ['approved', 'rejected', 'archived'].includes(candidate.reviewStatus)
        )
        .map((candidate) => `${candidate.product}::${normalizeCandidatePhrase(candidate.keyword)}`)
    );

    const allExtractedCandidates = extractLexiconCandidates(
      analysis.results,
      lexicon.state,
      selectedProduct
    );
    const extractedCandidates = allExtractedCandidates.filter(
      (candidate) =>
        !processedCandidateKeys.has(
          `${candidate.product}::${normalizeCandidatePhrase(candidate.phrase)}`
        )
    );
    const skippedCount = allExtractedCandidates.length - extractedCandidates.length;

    extractedCandidates.forEach((candidate) => {
      candidates.addCandidate(
        candidate.phrase,
        workspace.current,
        candidate.product,
        candidate.suggestedTarget,
        candidate.suggestedCategory,
        candidate.reason,
        {
          candidateType: 'lexicon_phrase',
          bizScore: candidate.avgBizScore ?? 0,
          productMatch: candidate.suggestedTarget === 'product' ? 'partial' : 'weak',
          fitTag: candidate.suggestedCategory === 'intent' ? 'SEO' : 'Product',
          shortReason: candidate.reason,
          relevanceScore: candidate.avgRelevanceScore,
          relevanceLevel: null,
          relevanceReason: candidate.sourceExamples.join(' / '),
          searchVolume: candidate.totalSearchVolume,
          searchVolumeLabel: candidate.searchVolumeLabel,
          searchVolumeState: candidate.searchVolumeLabel || candidate.totalSearchVolume !== null ? 'loaded' : 'pending',
          competitionLabel: candidate.competitionLabel,
          cpcLabel: candidate.cpcLabel,
          marketPriority: null,
          marketSignal: null,
          sourceCount: candidate.sourceCount,
          sourceExamples: candidate.sourceExamples,
          avgRelevanceScore: candidate.avgRelevanceScore,
          avgBizScore: candidate.avgBizScore,
          totalSearchVolume: candidate.totalSearchVolume,
          maxSearchVolume: candidate.maxSearchVolume,
          searchVolumeExamples: candidate.searchVolumeExamples,
        }
      );
    });

    setReserveMessage(
      `已提取 ${extractedCandidates.length} 个词库候选${
        skippedCount > 0 ? `，跳过 ${skippedCount} 个已处理过的候选` : ''
      }，去候选区人工确认后再入库。`
    );
  };

  const handleDeleteFilteredResults = () => {
    if (filteredResults.length === 0) {
      return;
    }

    const label = cleanupFilter === 'delete' ? '建议删除' : '当前筛选';
    if (!window.confirm(`删除 ${filteredResults.length} 条${label}关键词？`)) {
      return;
    }

    void requestLocalServerBackup('before:delete-filtered-analysis');

    const removeKeys = new Set(
      filteredResults.map((result) => `${result.product}::${result.keyword}`)
    );
    const nextResults = analysis.results.filter(
      (result) => !removeKeys.has(`${result.product}::${result.keyword}`)
    );
    addIgnoredKeywords(
      selectedProduct,
      filteredResults.map((result) => result.keyword)
    );

    analysis.setResults(nextResults);
    setCleanupFilter('all');
    setKeywordFilter('');
    setSelectedResult(nextResults[0] || null);
    setReserveMessage(`已删除 ${filteredResults.length} 条${label}关键词，后续同词新进来也会自动跳过。`);
  };

  const handleIgnoreKeyword = (result: KeywordAnalysisResult) => {
    addIgnoredKeywords(result.product, [result.keyword]);
    const nextResults = analysis.results.filter(
      (item) => !(item.product === result.product && item.keyword === result.keyword)
    );
    analysis.setResults(nextResults);
    setSelectedResult(nextResults[0] || null);
    setReserveMessage(`已忽略关键词“${result.keyword}”，以后再导入会自动跳过。`);
  };

  const handleIgnoreProduct = (result: KeywordAnalysisResult) => {
    if (!window.confirm(`忽略产品 ${result.product} 后，后续这个产品的新分析结果都会自动跳过。继续吗？`)) {
      return;
    }

    addIgnoredProduct(result.product);
    const nextResults = analysis.results.filter((item) => item.product !== result.product);
    analysis.setResults(nextResults);
    setSelectedResult(nextResults[0] || null);
    setReserveMessage(`已忽略产品 ${result.product}，后续新进来也会自动跳过。`);
  };

  const handleDeleteVisibleResults = (visibleResults: KeywordAnalysisResult[]) => {
    if (visibleResults.length === 0) {
      return;
    }

    if (!window.confirm(`删除当前表头筛选出的 ${visibleResults.length} 条关键词？`)) {
      return;
    }

    void requestLocalServerBackup('before:delete-table-filtered-analysis');

    const removeKeys = new Set(
      visibleResults.map((result) => `${result.product}::${result.keyword}`)
    );
    const nextResults = analysis.results.filter(
      (result) => !removeKeys.has(`${result.product}::${result.keyword}`)
    );

    const keywordsByProduct = new Map<string, string[]>();
    visibleResults.forEach((result) => {
      const existing = keywordsByProduct.get(result.product) || [];
      existing.push(result.keyword);
      keywordsByProduct.set(result.product, existing);
    });
    keywordsByProduct.forEach((keywords, product) => {
      addIgnoredKeywords(product, keywords);
    });

    analysis.setResults(nextResults);
    setSelectedResult(nextResults[0] || null);
    setReserveMessage(`已删除 ${visibleResults.length} 条当前表头筛选关键词，后续同词再导入也会自动跳过。`);
  };

  useEffect(() => {
    if (filteredResults.length > 0) {
      setSelectedResult((current) =>
        current && filteredResults.some((result) => result.keyword === current.keyword)
          ? current
          : filteredResults[0]
      );
    } else {
      setSelectedResult(null);
    }
  }, [filteredResults]);

  const handleExport = () => {
    if (analysis.results.length > 0) {
      const timestamp = new Date().toISOString().split('T')[0];
      const filename = `keyword-analysis-${selectedProduct}-${timestamp}.csv`;
      exportAndDownloadResults(analysis.results, filename);
    }
  };

  const handleRerun = async () => {
    setIsRerunning(true);
    try {
      const rerunResults = rerunAnalysisBatch(
        analysis.results,
        lexicon.state.shared,
        (product) => lexicon.state.products[product] || lexicon.state.products[selectedProduct],
        ruleLexicon.state
      );
      analysis.setResults(rerunResults);
      setSelectedResult(rerunResults[0] || null);
    } catch (error) {
      console.error('Error re-running analysis:', error);
    } finally {
      setIsRerunning(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>🔍 Keyword Analysis Engine (B2B Insulation)</h1>
        <p className={styles.subtitle}>
          Analyze keywords for insulation materials with AI scoring
        </p>
      </div>

      <div className={styles.mainLayout}>
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Keyword Input</h2>

          <div className={styles.formGroup}>
            <label className={styles.label}>Select Product</label>
            <select
              value={selectedProduct}
              onChange={(e) => setSelectedProduct(e.target.value)}
              className={styles.select}
            >
              {products.map((product) => (
                <option key={product} value={product}>
                  {product.charAt(0).toUpperCase() + product.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.formGroup}>
            <div className={styles.inputHeader}>
              <label className={styles.label}>Keywords</label>
              <button
                type="button"
                className={styles.uploadButton}
                onClick={() => uploadInputRef.current?.click()}
                title="Upload table and read column A"
              >
                ⤴
              </button>
              <input
                ref={uploadInputRef}
                type="file"
                accept=".csv,.txt,.tsv"
                className={styles.hiddenInput}
                onChange={handleUpload}
              />
            </div>
            <textarea
              value={batchKeywords}
              onChange={(e) => handleKeywordInputChange(e.target.value)}
              placeholder={`One keyword per line\nrock wool board\nfire resistant insulation\nthermal insulation supplier`}
              className={styles.textarea}
            />
            <p className={styles.helperText}>
              Paste multiple keywords here. Uploading a CSV / TXT / TSV file will read column A into
              this box and keep column B as search volume.
            </p>
            {uploadError && <p className={styles.uploadError}>{uploadError}</p>}
            <div className={styles.primaryActions}>
              <button
                onClick={handleBatchAnalyze}
                disabled={!batchKeywords.trim() || analysis.isLoading}
                className={styles.buttonAnalyze}
              >
                {analysis.isLoading
                  ? 'Analyzing...'
                  : `Analyze (${parseLineKeywords(batchKeywords).length} keywords)`}
              </button>
            </div>
          </div>

          {analysis.error && (
            <div className={styles.error}>
              <p>{analysis.error}</p>
            </div>
          )}
        </section>

        {analysis.results.length > 0 && (
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>清理后留存</h2>
            <p className={styles.cleanupHint}>
              这些词已在 Google 搜索验证过，默认按产品资产保留；“建议删除”只放极低分且明确 Reject 的词，其余按用途进入留存或观察。
            </p>
            <div className={styles.statsGrid}>
              <StatCard
                label="全部结果"
                value={cleanupStats.all}
                color="#667eea"
                active={cleanupFilter === 'all'}
                onClick={() => setCleanupFilter('all')}
              />
              <StatCard
                label="建议留存"
                value={cleanupStats.keep}
                color="#2f855a"
                active={cleanupFilter === 'keep'}
                onClick={() => setCleanupFilter('keep')}
              />
              <StatCard
                label="做产品页"
                value={cleanupStats.product}
                color="#3182ce"
                active={cleanupFilter === 'product'}
                onClick={() => setCleanupFilter('product')}
              />
              <StatCard
                label="SEO写文章"
                value={cleanupStats.seo}
                color="#38a169"
                active={cleanupFilter === 'seo'}
                onClick={() => setCleanupFilter('seo')}
              />
              <StatCard
                label="Ads测试"
                value={cleanupStats.ads}
                color="#805ad5"
                active={cleanupFilter === 'ads'}
                onClick={() => setCleanupFilter('ads')}
              />
              <StatCard
                label="观察再说"
                value={cleanupStats.watch}
                color="#ed8936"
                active={cleanupFilter === 'watch'}
                onClick={() => setCleanupFilter('watch')}
              />
              <StatCard
                label="建议删除"
                value={cleanupStats.delete}
                color="#f56565"
                active={cleanupFilter === 'delete'}
                onClick={() => setCleanupFilter('delete')}
              />
            </div>
            <div className={styles.cleanupActions}>
              <input
                type="search"
                className={styles.keywordFilterInput}
                value={keywordFilter}
                onChange={(event) => setKeywordFilter(event.target.value)}
                placeholder="筛选关键词..."
              />
              <span className={styles.cleanupSummary}>
                当前显示 {filteredResults.length} / 剩余总数 {analysis.results.length}
              </span>
              {keywordFilter && (
                <button
                  type="button"
                  className={styles.buttonClearFilter}
                  onClick={() => setKeywordFilter('')}
                >
                  清空关键词筛选
                </button>
              )}
              <button
                type="button"
                className={styles.buttonControl}
                onClick={handleExtractLexiconCandidates}
                disabled={analysis.results.length === 0}
                title="从剩余分析结果拆出可复用短语，进入词库候选区"
              >
                提取词库候选
              </button>
            </div>
          </section>
        )}
      </div>

      {analysis.results.length > 0 && (
        <section className={styles.resultsSection}>
          <div className={styles.resultsHeader}>
            <h2 className={styles.sectionTitle}>Analysis Results</h2>
            <div className={styles.resultControls}>
              {(copyMessage || syncMessage || reserveMessage) && (
                <div className={styles.resultMessages}>
                  {copyMessage && <p className={styles.copyMessage}>{copyMessage}</p>}
                  {syncMessage && <p className={styles.syncMessage}>{syncMessage}</p>}
                  {reserveMessage && <p className={styles.syncMessage}>{reserveMessage}</p>}
                </div>
              )}
              <button
                type="button"
                className={styles.copyButton}
                onClick={handleCopyKeywords}
                title="Copy only keywords that still need search volume"
              >
                ⎘ Copy
              </button>
              <button
                type="button"
                className={styles.syncButton}
                onClick={handlePullAdsSync}
                title="Import and analyze latest keywords synced from Google Ads"
                disabled={isSyncing}
              >
                {isSyncing ? '⏳ Importing...' : 'Import Ads'}
              </button>
              <button
                onClick={handleExport}
                className={styles.buttonControl}
                title="Export results to CSV"
              >
                📥 Export CSV
              </button>
              <button
                onClick={handleRerun}
                disabled={isRerunning}
                className={styles.buttonControl}
                title="Re-run analysis with current lexicon"
              >
                {isRerunning ? '⟳ Re-analyzing...' : '⟳ Re-run Analysis'}
              </button>
              <button
                onClick={() => {
                  if (!window.confirm('Clear all analysis results?')) {
                    return;
                  }
                  void requestLocalServerBackup('before:clear-analysis-results');
                  analysis.clearResults();
                  setSelectedResult(null);
                }}
                className={styles.buttonClear}
              >
                Clear Results
              </button>
            </div>
          </div>

          <KeywordAnalysisTable
            results={filteredResults}
            selectedKeyword={selectedResult?.keyword ?? null}
            onSelect={setSelectedResult}
            product={selectedProduct}
            workspace={workspace.current}
            onIgnoreKeyword={handleIgnoreKeyword}
            onIgnoreProduct={handleIgnoreProduct}
            onDeleteVisibleResults={handleDeleteVisibleResults}
          />

          {selectedResult && (
            <div className={styles.detailPanel}>
              <h3 className={styles.detailTitle}>Selected Keyword Details</h3>
              <KeywordAnalysisResultComponent
                result={selectedResult}
                showBreakdown={true}
                compact={true}
              />
            </div>
          )}
        </section>
      )}
    </div>
  );
};

interface StatCardProps {
  label: string;
  value: number;
  color: string;
  active?: boolean;
  onClick?: () => void;
}

const StatCard: React.FC<StatCardProps> = ({ label, value, color, active = false, onClick }) => (
  <button
    type="button"
    className={`${styles.statCard} ${active ? styles.statCardActive : ''}`}
    onClick={onClick}
  >
    <div
      className={styles.statIcon}
      style={{ background: color }}
    >
      {value}
    </div>
    <p className={styles.statLabel}>{label}</p>
  </button>
);

export default KeywordAnalyzer;
