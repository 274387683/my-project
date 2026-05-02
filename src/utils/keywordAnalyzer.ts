/**
 * Keyword Analysis Engine
 * Main scoring and recommendation engine
 */

import {
  KeywordAnalysisInput,
  KeywordAnalysisResult,
  DimensionScore,
  ProductMatch,
  FitTag,
  LexiconRecommendation,
  AnalysisContext,
  MarketPriority,
  MarketSignal,
  RelevanceLevel,
} from '../types/keywordAnalysis';
import {
  scoreB2bIntent,
  scorePrecision,
  scoreScenario,
  scoreSpecCompliance,
  scoreProductSpecificity,
  scorePotential,
} from './dimensionEvaluators';
import {
  REJECT_KEYWORDS,
  WATCH_LIST_KEYWORDS,
  B2B_INTENT_PATTERNS,
  COMPLIANCE_KEYWORDS,
  normalizeProductLookupKey,
  getProductSpecificTerms,
} from './analysisRules';
import { generateGroupTitle } from './groupTitleGenerator';

/**
 * Create analysis context from input
 */
function createContext(input: KeywordAnalysisInput): AnalysisContext {
  const normalizedKeyword = input.keyword.toLowerCase().trim();
  const tokens = normalizedKeyword.split(/[\s\-_/]+/).filter((t) => t.length > 0);
  const wordCount = tokens.length;
  const isCompound = wordCount > 1;

  return {
    input,
    wordCount,
    isCompound,
    tokens,
    normalizedKeyword,
  };
}

function mergeTerms(...groups: string[][]): string[] {
  return groups.flat().filter((term, index, array) => array.indexOf(term) === index);
}

/**
 * Evaluate all scoring dimensions
 */
function evaluateDimensions(context: AnalysisContext): DimensionScore[] {
  const { input } = context;

  const dimensions: DimensionScore[] = [
    scoreB2bIntent(context, input.sharedLexicon.intent),
    scorePrecision(context),
    scoreScenario(context, input.sharedLexicon.applications),
    scoreSpecCompliance(
      context,
      input.sharedLexicon.specs,
      input.sharedLexicon.standards
    ),
    scoreProductSpecificity(
      context,
      input.productLexicon.core,
      input.product
    ),
    scorePotential(context),
  ];

  return dimensions;
}

/**
 * Calculate weighted business score (0-100)
 */
function calculateBizScore(dimensions: DimensionScore[]): number {
  // Weights for each dimension
  const weights: Record<string, number> = {
    'B2B Intent': 0.25,
    'Precision': 0.20,
    'Scenario': 0.20,
    'Spec/Compliance': 0.20,
    'Product Specificity': 0.10,
    'Potential': 0.05,
  };

  const totalScore = dimensions.reduce((sum, dim) => {
    const weight = weights[dim.name] || 0;
    return sum + (dim.score / dim.maxPoints) * 100 * weight;
  }, 0);

  return Math.round(totalScore);
}

function countMatches(keyword: string, terms: string[]): number {
  return terms.filter((term) => keyword.includes(term.toLowerCase())).length;
}

function isHighConfidenceProductTerm(term: string): boolean {
  const normalized = term.toLowerCase().trim();
  if (!normalized) {
    return false;
  }

  // Avoid treating broad single words such as "stone" as standalone strong products.
  return normalized.includes(' ') || normalized.length >= 6;
}

function getTermTokens(term: string): string[] {
  return term
    .toLowerCase()
    .split(/[\s\-_\/]+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 1);
}

function hasOrderVariant(keywordTokens: string[], term: string): boolean {
  const termTokens = getTermTokens(term);
  if (termTokens.length < 2) {
    return false;
  }

  if (!termTokens.every((token) => keywordTokens.includes(token))) {
    return false;
  }

  const termPhrase = termTokens.join(' ');
  const keywordPhrase = keywordTokens.join(' ');
  return !keywordPhrase.includes(termPhrase);
}

function determineRelevance(
  context: AnalysisContext,
  dimensions: DimensionScore[]
): { relevanceScore: number; relevanceLevel: RelevanceLevel; relevanceReason: string } {
  const keyword = context.normalizedKeyword;
  const input = context.input;
  const productTerms = getProductSpecificTerms(input.product);
  const otherProductTerms = ['rockwool', 'fiberglass']
    .filter((product) => normalizeProductLookupKey(product) !== normalizeProductLookupKey(input.product))
    .flatMap((product) => getProductSpecificTerms(product));
  const sharedApplications = input.sharedLexicon.applications.map((item) => item.label);
  const sharedSpecs = input.sharedLexicon.specs.map((item) => item.label);
  const sharedStandards = input.sharedLexicon.standards.map((item) => item.label);
  const productApplications = input.productLexicon.applications.map((item) => item.label);
  const productSpecs = input.productLexicon.specs.map((item) => item.label);
  const productStandards = input.productLexicon.standards.map((item) => item.label);
  const productSpecificity = dimensions.find((dimension) => dimension.name === 'Product Specificity');

  let score = 0;
  const reasons: string[] = [];
  const rejectTerms = mergeTerms(REJECT_KEYWORDS, input.ruleLexicon?.shared.reject || []);
  const rejectMatches = countMatches(keyword, rejectTerms);

  if (rejectMatches > 0) {
    score -= Math.min(rejectMatches * 25, 50);
    reasons.push('排除词命中');
  }

  const matchedProductTerms = productTerms.filter((term) =>
    keyword.includes(term.toLowerCase())
  );
  const productMatches = matchedProductTerms.length;
  const highConfidenceMatches = matchedProductTerms.filter(isHighConfidenceProductTerm);
  const exactCoreProductMatch = highConfidenceMatches.some(
    (term) => keyword === term.toLowerCase().trim()
  );

  if (productMatches > 0) {
    score += highConfidenceMatches.length >= 2 ? 72 : highConfidenceMatches.length === 1 ? 62 : 30;
    reasons.push('产品核心词命中');

    if (exactCoreProductMatch) {
      score = Math.max(score, 88);
      reasons.push('核心产品词本身');
    } else if (highConfidenceMatches.length >= 2) {
      score = Math.max(score, 86);
      reasons.push('多产品同义词组合');
    }
  } else if ((productSpecificity?.score || 0) >= 3) {
    score += 22;
    reasons.push('产品词库泛匹配');
  }

  const orderVariantMatches = productTerms.filter((term) =>
    hasOrderVariant(context.tokens, term)
  );
  if (orderVariantMatches.length > 0 && productMatches === 0) {
    score = Math.max(score, 58);
    reasons.push('词序变体命中');
  }

  const otherProductMatches = countMatches(keyword, otherProductTerms);
  if (otherProductMatches > 0 && productMatches === 0) {
    score -= 20;
    reasons.push('疑似其它产品');
  }

  const scenarioMatches = countMatches(
    keyword,
    mergeTerms(sharedApplications, productApplications)
  );
  if (scenarioMatches > 0) {
    score += Math.min(20, 8 + scenarioMatches * 6);
    reasons.push('应用场景命中');
  }

  const specMatches = countMatches(
    keyword,
    mergeTerms(sharedSpecs, sharedStandards, productSpecs, productStandards)
  );
  if (specMatches > 0) {
    score += Math.min(20, 8 + specMatches * 6);
    reasons.push('规格/标准命中');
  }

  const b2bMatches = countMatches(
    keyword,
    mergeTerms(B2B_INTENT_PATTERNS.high, B2B_INTENT_PATTERNS.medium)
  );
  if (b2bMatches > 0) {
    score += Math.min(15, 5 + b2bMatches * 4);
    reasons.push('B2B/工程意图命中');
  }

  if (context.isCompound && context.wordCount >= 3) {
    score += 5;
    reasons.push('长尾结构');
  }

  const relevanceScore = Math.max(0, Math.min(100, Math.round(score)));
  let relevanceLevel: RelevanceLevel = 'Exclude';
  if (relevanceScore >= 85) {
    relevanceLevel = 'Strong';
  } else if (relevanceScore >= 70) {
    relevanceLevel = 'Relevant';
  } else if (relevanceScore >= 50) {
    relevanceLevel = 'Broad';
  } else if (relevanceScore >= 30) {
    relevanceLevel = 'Review';
  }

  return {
    relevanceScore,
    relevanceLevel,
    relevanceReason: reasons.slice(0, 4).join(' + ') || '未命中核心相关信号',
  };
}

function parseCpcValue(label?: string | null): number | null {
  if (!label) {
    return null;
  }

  const normalized = label.replace(/[,￥$€£]/g, '').trim();
  if (!normalized || normalized === '-' || normalized === '—') {
    return null;
  }

  const rangeParts = normalized
    .replace(/[–—]/g, '-')
    .split('-')
    .map((part) => Number(part.trim()))
    .filter((value) => Number.isFinite(value));

  if (rangeParts.length === 2) {
    return (rangeParts[0] + rangeParts[1]) / 2;
  }

  return rangeParts[0] ?? null;
}

function normalizeCompetition(label?: string | null): 'low' | 'medium' | 'high' | null {
  if (!label) {
    return null;
  }

  const normalized = label.toLowerCase().trim();
  if (!normalized || normalized === '-' || normalized === '—') {
    return null;
  }

  if (normalized.includes('low') || normalized.includes('低')) {
    return 'low';
  }

  if (normalized.includes('medium') || normalized.includes('中')) {
    return 'medium';
  }

  if (normalized.includes('high') || normalized.includes('高')) {
    return 'high';
  }

  return null;
}

function determineMarketSignals(
  input: KeywordAnalysisInput,
  bizScore: number,
  fitTag: FitTag
): { marketPriority: MarketPriority; marketSignal: MarketSignal } {
  const volume = input.searchVolume;
  const competition = normalizeCompetition(input.competitionLabel);
  const cpc = parseCpcValue(input.cpcLabel);
  const hasVolume = typeof volume === 'number' && volume > 0;
  const hasMarketData =
    hasVolume ||
    !!competition ||
    cpc !== null ||
    input.searchVolumeState === 'attempted_empty' ||
    input.searchVolumeState === 'loaded';

  if (!hasMarketData || input.searchVolumeState === 'pending') {
    return {
      marketPriority: 'Low Data',
      marketSignal: 'Low Data',
    };
  }

  if (hasVolume && volume >= 1000 && bizScore < 45) {
    return {
      marketPriority: 'Caution',
      marketSignal: 'Broad Caution',
    };
  }

  if (competition === 'high' && cpc !== null && cpc >= 3 && bizScore < 60) {
    return {
      marketPriority: 'Caution',
      marketSignal: 'High Cost Caution',
    };
  }

  if (hasVolume && volume >= 1000 && bizScore >= 55) {
    return {
      marketPriority: 'High',
      marketSignal: 'Volume Leader',
    };
  }

  if (
    bizScore >= 60 &&
    fitTag === 'Ads' &&
    (competition === 'medium' || competition === 'high' || (cpc !== null && cpc >= 1.5))
  ) {
    return {
      marketPriority: 'High',
      marketSignal: 'Ads Candidate',
    };
  }

  if (bizScore >= 55 && hasVolume && volume >= 10 && competition === 'low') {
    return {
      marketPriority: 'Medium',
      marketSignal: 'SEO Opportunity',
    };
  }

  if (bizScore >= 55 && hasVolume && volume >= 10) {
    return {
      marketPriority: volume >= 100 ? 'High' : 'Medium',
      marketSignal: 'Long-tail Test',
    };
  }

  if (bizScore >= 65 && (!hasVolume || volume < 10)) {
    return {
      marketPriority: 'Watch',
      marketSignal: 'Long-tail Test',
    };
  }

  return {
    marketPriority: 'Watch',
    marketSignal: hasVolume ? 'Long-tail Test' : 'Low Data',
  };
}

/**
 * Determine product match level
 */
function determineProductMatch(
  dimensions: DimensionScore[],
  context: AnalysisContext,
  relevanceScore: number
): ProductMatch {
  const specificity = dimensions.find((d) => d.name === 'Product Specificity');
  const specificity_score = specificity?.score || 0;

  const keyword = context.normalizedKeyword;
  const product = normalizeProductLookupKey(context.input.product);

  // Check for competitor products
  if (product === 'rockwool' && getProductSpecificTerms('fiberglass').some((term) => keyword.includes(term))) {
    return 'weak';
  }
  if (product === 'fiberglass' && getProductSpecificTerms('rockwool').some((term) => keyword.includes(term))) {
    return 'weak';
  }

  if (relevanceScore >= 75) {
    return 'strong';
  }

  if (relevanceScore >= 50) {
    return 'partial';
  }

  // Strong match: high product specificity
  if (specificity_score >= 7) {
    return 'strong';
  }

  // Partial match: medium product specificity
  if (specificity_score >= 3) {
    return 'partial';
  }

  // Weak match: low product specificity
  return 'weak';
}

/**
 * Determine fit tag (Ads | SEO | Product | Watch)
 */
function determineFitTag(
  bizScore: number,
  dimensions: DimensionScore[],
  context: AnalysisContext,
  productMatch: ProductMatch
): FitTag {
  const keyword = context.normalizedKeyword;
  const watchTerms = mergeTerms(
    WATCH_LIST_KEYWORDS,
    context.input.ruleLexicon?.shared.watch || []
  );

  // Watch: Emerging keywords or low-medium score
  if (watchTerms.some((term) => keyword.includes(term))) {
    return 'Watch';
  }

  if (bizScore < 35) {
    return 'Watch';
  }

  // Ads: High B2B intent + decent precision
  const b2bIntent = dimensions.find((d) => d.name === 'B2B Intent');
  const precision = dimensions.find((d) => d.name === 'Precision');

  if (b2bIntent && b2bIntent.score >= 15 && precision && precision.score >= 12) {
    if (bizScore >= 60) {
      return 'Ads';
    }
  }

  // Product: High specificity + strong scenario match
  const specificity = dimensions.find((d) => d.name === 'Product Specificity');
  const scenario = dimensions.find((d) => d.name === 'Scenario');

  if (
    specificity &&
    specificity.score >= 6 &&
    scenario &&
    scenario.score >= 12 &&
    bizScore >= 55
  ) {
    return 'Product';
  }

  // SEO: High precision + decent intent + good score
  if (
    precision &&
    precision.score >= 14 &&
    b2bIntent &&
    b2bIntent.score >= 12 &&
    bizScore >= 50
  ) {
    return 'SEO';
  }

  // Default
  return bizScore >= 50 ? 'SEO' : 'Watch';
}

/**
 * Determine lexicon recommendation
 */
function determineLexiconRecommendation(
  bizScore: number,
  context: AnalysisContext,
  productMatch: ProductMatch,
  fitTag: FitTag
): LexiconRecommendation {
  const keyword = context.normalizedKeyword;
  const { input } = context;
  const rejectTerms = mergeTerms(REJECT_KEYWORDS, input.ruleLexicon?.shared.reject || []);
  const productTerms = getProductSpecificTerms(input.product);
  const hasDirectProductSignal = productTerms.some((term) => keyword.includes(term));

  // Reject low-quality keywords
  if (rejectTerms.some((term) => keyword.includes(term))) {
    return 'reject';
  }

  // Core product terms should be watch candidates even when short or low-scoring.
  if (hasDirectProductSignal && productMatch !== 'weak') {
    return bizScore >= 45 ? 'add_to_product' : 'watch_only';
  }

  // Score too low without any meaningful product signal
  if (bizScore < 25 && productMatch === 'weak') {
    return 'reject';
  }

  // Watch-only: score 25-40 or specific patterns
  if (bizScore < 40) {
    return 'watch_only';
  }

  // Check if already in shared lexicon
  const inSharedIntent = input.sharedLexicon.intent.some(
    (item) => item.label.toLowerCase() === keyword
  );
  const inSharedSpecs = input.sharedLexicon.specs.some(
    (item) => item.label.toLowerCase() === keyword
  );
  const inSharedApps = input.sharedLexicon.applications.some(
    (item) => item.label.toLowerCase() === keyword
  );

  // Already in some shared category
  if (inSharedIntent || inSharedSpecs || inSharedApps) {
    return 'add_to_product';
  }

  // Check if already in product lexicon
  const inProductAny = Object.values(input.productLexicon).some(
    (items) =>
      Array.isArray(items) &&
      items.some((item) => item.label.toLowerCase() === keyword)
  );

  if (inProductAny) {
    return 'watch_only';
  }

  // Strong product match + good score = add to product
  if (productMatch === 'strong' && bizScore >= 55) {
    return 'add_to_product';
  }

  // High score + good fit = add to shared
  if (bizScore >= 60 && fitTag === 'SEO') {
    return 'add_to_shared';
  }

  // Medium score but strong match = add to product
  if (bizScore >= 45 && productMatch === 'strong') {
    return 'add_to_product';
  }

  // Default to watch
  return 'watch_only';
}

/**
 * Generate human-readable reason
 */
function generateReason(
  bizScore: number,
  dimensions: DimensionScore[],
  productMatch: ProductMatch,
  fitTag: FitTag,
  recommendation: LexiconRecommendation
): string {
  const topDimension = dimensions.reduce((max, dim) =>
    dim.score > max.score ? dim : max
  );

  const reasons: string[] = [];

  // Score assessment
  if (bizScore >= 70) {
    reasons.push('Strong business relevance');
  } else if (bizScore >= 50) {
    reasons.push('Good business fit');
  } else if (bizScore >= 35) {
    reasons.push('Moderate relevance');
  } else {
    reasons.push('Limited relevance');
  }

  // Top scoring dimension
  reasons.push(`Top strength: ${topDimension.name.toLowerCase()}`);

  // Product match
  if (productMatch === 'strong') {
    reasons.push('Strong product specificity');
  } else if (productMatch === 'partial') {
    reasons.push('Partial product match');
  }

  // Fit tag
  reasons.push(`Best for: ${fitTag}`);

  // Recommendation rationale
  if (recommendation === 'add_to_shared') {
    reasons.push('Universal value across products');
  } else if (recommendation === 'add_to_product') {
    reasons.push('High value for this product');
  } else if (recommendation === 'watch_only') {
    reasons.push('Monitor for future potential');
  } else if (recommendation === 'reject') {
    reasons.push('Does not meet quality standards');
  }

  return reasons.join('; ');
}

/**
 * Generate a short reason summary for table display.
 */
function generateShortReason(
  context: AnalysisContext,
  productMatch: ProductMatch,
  recommendation: LexiconRecommendation
): string {
  const keyword = context.normalizedKeyword;
  const parts: string[] = [];
  const b2bTerms = B2B_INTENT_PATTERNS.high;
  const standardTerms = COMPLIANCE_KEYWORDS.standards;

  const hasB2b = b2bTerms.some((term) =>
    keyword.includes(term)
  );
  if (hasB2b) {
    parts.push('hit supplier');
  }

  const hasCompliance = standardTerms.some((term) =>
    keyword.includes(term)
  );
  if (hasCompliance) {
    parts.push('ASTM/ISO match');
  }

  const productTerms = getProductSpecificTerms(context.input.product);
  const hasProduct = productTerms.some((term) => keyword.includes(term));
  if (hasProduct) {
    parts.push(`${context.input.product} relevance`);
  }

  if (!hasB2b && !hasCompliance && !hasProduct) {
    parts.push('rule-based assessment');
  }

  if (recommendation === 'reject') {
    parts.push('reject candidate');
  } else if (recommendation === 'watch_only') {
    parts.push('watch list');
  }

  return parts.slice(0, 3).join(' + ');
}

/**
 * Main keyword analysis function
 */
export function analyzeKeyword(input: KeywordAnalysisInput): KeywordAnalysisResult {
  // Validate input
  if (!input.keyword || input.keyword.trim().length === 0) {
    throw new Error('Keyword cannot be empty');
  }

  // Create analysis context
  const context = createContext(input);

  // Evaluate all dimensions
  const scoreBreakdown = evaluateDimensions(context);

  // Calculate business score
  const bizScore = calculateBizScore(scoreBreakdown);

  const relevance = determineRelevance(context, scoreBreakdown);

  // Determine product match
  const productMatch = determineProductMatch(
    scoreBreakdown,
    context,
    relevance.relevanceScore
  );

  // Determine fit tag
  const fitTag = determineFitTag(bizScore, scoreBreakdown, context, productMatch);

  // Determine lexicon recommendation
  const lexiconRecommendation = determineLexiconRecommendation(
    bizScore,
    context,
    productMatch,
    fitTag
  );

  // Generate reason
  const reason = generateReason(
    bizScore,
    scoreBreakdown,
    productMatch,
    fitTag,
    lexiconRecommendation
  );

  const shortReason = generateShortReason(
    context,
    productMatch,
    lexiconRecommendation
  );

  const market = determineMarketSignals(input, bizScore, fitTag);
  const groupTitle = generateGroupTitle(input);

  return {
    keyword: input.keyword,
    product: input.product,
    groupTitle,
    searchVolume: input.searchVolume ?? null,
    searchVolumeLabel: input.searchVolumeLabel ?? null,
    searchVolumeState: input.searchVolumeState ?? 'pending',
    competitionLabel: input.competitionLabel ?? null,
    cpcLabel: input.cpcLabel ?? null,
    relevanceScore: relevance.relevanceScore,
    relevanceLevel: relevance.relevanceLevel,
    relevanceReason: relevance.relevanceReason,
    marketPriority: market.marketPriority,
    marketSignal: market.marketSignal,
    bizScore,
    scoreBreakdown,
    productMatch,
    fitTag,
    lexiconRecommendation,
    reason,
    shortReason,
    source: 'Rule-based',
    timestamp: new Date(),
  };
}

/**
 * Batch analyze multiple keywords
 */
export function analyzeKeywords(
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
): KeywordAnalysisResult[] {
  return keywords.map(
    ({
      keyword,
      searchVolume,
      searchVolumeLabel,
      searchVolumeState,
      competitionLabel,
      cpcLabel,
    }) =>
    analyzeKeyword({
      ...input,
      keyword,
      searchVolume: searchVolume ?? null,
      searchVolumeLabel: searchVolumeLabel ?? null,
      searchVolumeState: searchVolumeState ?? 'pending',
      competitionLabel: competitionLabel ?? null,
      cpcLabel: cpcLabel ?? null,
    })
  );
}

/**
 * Filter and sort analysis results
 */
export function filterResults(
  results: KeywordAnalysisResult[],
  options?: {
    minScore?: number;
    maxScore?: number;
    fitTags?: FitTag[];
    productMatches?: ProductMatch[];
    recommendations?: LexiconRecommendation[];
  }
): KeywordAnalysisResult[] {
  return results.filter((result) => {
    if (options?.minScore && result.bizScore < options.minScore) {
      return false;
    }
    if (options?.maxScore && result.bizScore > options.maxScore) {
      return false;
    }
    if (options?.fitTags && !options.fitTags.includes(result.fitTag)) {
      return false;
    }
    if (
      options?.productMatches &&
      !options.productMatches.includes(result.productMatch)
    ) {
      return false;
    }
    if (
      options?.recommendations &&
      !options.recommendations.includes(result.lexiconRecommendation)
    ) {
      return false;
    }
    return true;
  });
}
