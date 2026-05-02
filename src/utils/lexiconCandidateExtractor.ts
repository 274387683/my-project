import { LexiconCategory, CandidateTarget } from '../types/candidates';
import { KeywordAnalysisResult } from '../types/keywordAnalysis';
import { LexiconState } from '../types/lexicon';

export interface LexiconCandidateSuggestion {
  phrase: string;
  product: string;
  suggestedTarget: CandidateTarget;
  suggestedCategory: LexiconCategory;
  reason: string;
  sourceCount: number;
  sourceExamples: string[];
  avgRelevanceScore: number | null;
  avgBizScore: number | null;
  totalSearchVolume: number | null;
  maxSearchVolume: number | null;
  searchVolumeLabel: string | null;
  searchVolumeExamples: string[];
  competitionLabel: string | null;
  cpcLabel: string | null;
}

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'by',
  'for',
  'from',
  'in',
  'into',
  'near',
  'of',
  'on',
  'or',
  'per',
  'the',
  'to',
  'with',
]);

const INTENT_HINTS = new Set([
  'buy',
  'cost',
  'factory',
  'manufacturer',
  'price',
  'supplier',
  'wholesale',
]);

const STANDARD_HINTS = new Set([
  'astm',
  'bs',
  'ce',
  'en',
  'fm',
  'iso',
  'ul',
]);

const APPLICATION_HINTS = new Set([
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

const PRODUCT_FORM_HINTS = new Set([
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

const MATERIAL_STRUCTURE_HINTS = new Set([
  'aerogel',
  'calcium',
  'ceramic',
  'fiber',
  'fibre',
  'fiberglass',
  'glass',
  'mineral',
  'rock',
  'silicate',
  'stone',
  'wool',
]);

const SPEC_HINTS = new Set([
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

const GENERIC_CORE_MODIFIERS = new Set([
  ...Array.from(APPLICATION_HINTS),
  ...Array.from(SPEC_HINTS),
  'material',
  'product',
  'solution',
  'system',
]);

const normalizePhrase = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');

const tokenize = (value: string) => normalizePhrase(value).split(' ').filter(Boolean);

const getLexiconLabels = (lexicon: LexiconState, product: string) => {
  const productLexicon = lexicon.products[product];
  const labels = [
    ...lexicon.shared.intent,
    ...lexicon.shared.standards,
    ...lexicon.shared.applications,
    ...lexicon.shared.specs,
    ...(productLexicon?.core || []),
    ...(productLexicon?.standards || []),
    ...(productLexicon?.applications || []),
    ...(productLexicon?.specs || []),
  ];

  return new Set(labels.map((item) => normalizePhrase(item.label)).filter(Boolean));
};

const hasAnyToken = (tokens: string[], hints: Set<string>) =>
  tokens.some((token) => hints.has(token));

const hasMaterialStructure = (tokens: string[]) => {
  const materialHits = tokens.filter((token) => MATERIAL_STRUCTURE_HINTS.has(token));
  return materialHits.length >= 2 || tokens.some((token) => ['aerogel', 'fiberglass', 'rockwool'].includes(token));
};

const includesTokenSequence = (tokens: string[], sequence: string[]) => {
  if (sequence.length === 0 || sequence.length > tokens.length) {
    return false;
  }

  return tokens.some((_, index) =>
    sequence.every((token, offset) => tokens[index + offset] === token)
  );
};

const getMatchedCorePhrase = (tokens: string[], coreLabels: string[]) => {
  const sortedCoreLabels = coreLabels
    .map((label) => tokenize(label))
    .filter((coreTokens) => coreTokens.length > 0)
    .sort((a, b) => b.length - a.length);

  return sortedCoreLabels.find((coreTokens) => includesTokenSequence(tokens, coreTokens)) || null;
};

const hasOnlyGenericModifiersOutsideCore = (tokens: string[], coreTokens: string[]) => {
  const remainingTokens = [...tokens];
  coreTokens.forEach((coreToken) => {
    const index = remainingTokens.indexOf(coreToken);
    if (index >= 0) {
      remainingTokens.splice(index, 1);
    }
  });

  return remainingTokens.length > 0 && remainingTokens.every((token) => GENERIC_CORE_MODIFIERS.has(token));
};

const GOOGLE_CORE_VALIDATION_RULE =
  '推荐 Core 只代表本地规则初筛；最终需要 Google 首页 10 个自然结果标题验证，若 7 个以上标题直接把该词当产品/类目名使用，再确认入 Core';

const getModifierCategoryReason = (tokens: string[]) =>
  hasAnyToken(tokens, APPLICATION_HINTS)
    ? '额外词更像应用场景/使用位置，所以转入 Applications'
    : '额外词更像性能/属性/规格，所以转入 Specs';

const chooseCategory = (
  phrase: string,
  lexicon: LexiconState,
  product: string,
  sourceCount: number,
  avgRelevanceScore: number | null
): { target: CandidateTarget; category: LexiconCategory; rationale: string } => {
  const tokens = tokenize(phrase);
  const productCore = lexicon.products[product]?.core.map((item) => item.label) || [];
  const matchedCorePhrase = getMatchedCorePhrase(tokens, productCore);
  const hasProductForm = hasAnyToken(tokens, PRODUCT_FORM_HINTS);
  const isHighFrequency = sourceCount >= 3 || (sourceCount >= 2 && (avgRelevanceScore ?? 0) >= 75);
  const frequencyReason = isHighFrequency
    ? `高频短语：来源 ${sourceCount} 条，平均相关度 ${avgRelevanceScore ?? '-'}`
    : `低频短语：来源 ${sourceCount} 条，先作为普通候选`;

  if (hasAnyToken(tokens, INTENT_HINTS)) {
    return { target: 'shared', category: 'intent', rationale: `${frequencyReason}；含采购/价格/供应商意图词` };
  }

  if (hasAnyToken(tokens, STANDARD_HINTS)) {
    return { target: 'shared', category: 'standards', rationale: `${frequencyReason}；含标准/认证词` };
  }

  if (matchedCorePhrase && hasProductForm) {
    return {
      target: 'product',
      category: 'core',
      rationale: `${frequencyReason}；命中完整短 Core「${matchedCorePhrase.join(
        ' '
      )}」，且包含产品形态词，说明它可能是「短 Core + 具体产品形态」形成的独立产品/类目名，因此进入推荐 Core；${GOOGLE_CORE_VALIDATION_RULE}`,
    };
  }

  if (matchedCorePhrase && hasOnlyGenericModifiersOutsideCore(tokens, matchedCorePhrase)) {
    return {
      target: 'product',
      category: hasAnyToken(tokens, APPLICATION_HINTS) ? 'applications' : 'specs',
      rationale: `${frequencyReason}；已有短 Core「${matchedCorePhrase.join(
        ' '
      )}」覆盖产品本体，额外部分只是泛修饰词；${getModifierCategoryReason(
        tokens
      )}，不建议重复进入 Core`,
    };
  }

  if (isHighFrequency && (hasProductForm || hasMaterialStructure(tokens))) {
    return {
      target: 'product',
      category: 'core',
      rationale: `${frequencyReason}；未命中现有短 Core，但短语结构像材料/产品类目${
        hasProductForm ? '，且包含产品形态词' : ''
      }，说明它可能是新出现的产品名/材料类目，先进入推荐 Core，标记为新 Core 待验证；${GOOGLE_CORE_VALIDATION_RULE}`,
    };
  }

  if (hasAnyToken(tokens, APPLICATION_HINTS)) {
    return { target: 'product', category: 'applications', rationale: `${frequencyReason}；含应用场景/使用位置词` };
  }

  if (hasAnyToken(tokens, SPEC_HINTS)) {
    return { target: 'product', category: 'specs', rationale: `${frequencyReason}；含性能/属性/规格词` };
  }

  return { target: 'product', category: 'applications', rationale: `${frequencyReason}；未形成稳定产品本体，先按应用候选处理` };
};

const makeNgrams = (tokens: string[]) => {
  const phrases: string[] = [];

  for (let size = 2; size <= 4; size += 1) {
    for (let index = 0; index <= tokens.length - size; index += 1) {
      const slice = tokens.slice(index, index + size);
      if (STOP_WORDS.has(slice[0]) || STOP_WORDS.has(slice[slice.length - 1])) {
        continue;
      }
      phrases.push(slice.join(' '));
    }
  }

  return phrases;
};

export const extractLexiconCandidates = (
  results: KeywordAnalysisResult[],
  lexicon: LexiconState,
  product: string,
  limit = 80
): LexiconCandidateSuggestion[] => {
  const existingLabels = getLexiconLabels(lexicon, product);
  const phraseMap = new Map<
    string,
    {
      phrase: string;
      product: string;
      examples: Set<string>;
      relevanceScores: number[];
      bizScores: number[];
      searchVolumes: number[];
      searchVolumeExamples: Set<string>;
      competitionLabels: Set<string>;
      cpcLabels: Set<string>;
    }
  >();

  results
    .filter((result) => result.product === product && result.relevanceLevel !== 'Exclude')
    .forEach((result) => {
      const tokens = tokenize(result.keyword);
      makeNgrams(tokens).forEach((phrase) => {
        if (existingLabels.has(phrase)) {
          return;
        }

        const phraseTokens = tokenize(phrase);
        if (phraseTokens.every((token) => STOP_WORDS.has(token))) {
          return;
        }

        const current =
          phraseMap.get(phrase) ||
          {
            phrase,
            product: result.product,
            examples: new Set<string>(),
            relevanceScores: [],
            bizScores: [],
            searchVolumes: [],
            searchVolumeExamples: new Set<string>(),
            competitionLabels: new Set<string>(),
            cpcLabels: new Set<string>(),
          };

        current.examples.add(result.keyword);
        if (typeof result.searchVolume === 'number') {
          current.searchVolumes.push(result.searchVolume);
          current.searchVolumeExamples.add(`${result.keyword}: ${result.searchVolumeLabel ?? result.searchVolume}`);
        } else if (result.searchVolumeLabel) {
          current.searchVolumeExamples.add(`${result.keyword}: ${result.searchVolumeLabel}`);
        }
        if (result.competitionLabel) {
          current.competitionLabels.add(result.competitionLabel);
        }
        if (result.cpcLabel) {
          current.cpcLabels.add(result.cpcLabel);
        }
        if (typeof result.relevanceScore === 'number') {
          current.relevanceScores.push(result.relevanceScore);
        }
        if (typeof result.bizScore === 'number') {
          current.bizScores.push(result.bizScore);
        }
        phraseMap.set(phrase, current);
      });
    });

  return Array.from(phraseMap.values())
    .map((entry) => {
      const avgRelevanceScore =
        entry.relevanceScores.length > 0
          ? Math.round(
              entry.relevanceScores.reduce((sum, value) => sum + value, 0) /
                entry.relevanceScores.length
            )
          : null;
      const avgBizScore =
        entry.bizScores.length > 0
          ? Math.round(
              entry.bizScores.reduce((sum, value) => sum + value, 0) / entry.bizScores.length
            )
          : null;
      const placement = chooseCategory(
        entry.phrase,
        lexicon,
        product,
        entry.examples.size,
        avgRelevanceScore
      );
      const sourceExamples = Array.from(entry.examples).slice(0, 5);
      const totalSearchVolume =
        entry.searchVolumes.length > 0
          ? entry.searchVolumes.reduce((sum, value) => sum + value, 0)
          : null;
      const maxSearchVolume =
        entry.searchVolumes.length > 0 ? Math.max(...entry.searchVolumes) : null;
      const searchVolumeLabel =
        totalSearchVolume !== null
          ? `总 ${totalSearchVolume} / 最高 ${maxSearchVolume}`
          : Array.from(entry.searchVolumeExamples)[0] || null;

      return {
        phrase: entry.phrase,
        product: entry.product,
        suggestedTarget: placement.target,
        suggestedCategory: placement.category,
        reason: `从 ${entry.examples.size} 条分析结果中拆出；建议进入 ${
          placement.target === 'shared' ? '共享' : '产品'
        } ${placement.category}。${placement.rationale}。`,
        sourceCount: entry.examples.size,
        sourceExamples,
        avgRelevanceScore,
        avgBizScore,
        totalSearchVolume,
        maxSearchVolume,
        searchVolumeLabel,
        searchVolumeExamples: Array.from(entry.searchVolumeExamples).slice(0, 5),
        competitionLabel: Array.from(entry.competitionLabels)[0] || null,
        cpcLabel: Array.from(entry.cpcLabels)[0] || null,
      };
    })
    .filter((candidate) => candidate.sourceCount >= 1)
    .sort((a, b) => {
      if (b.sourceCount !== a.sourceCount) {
        return b.sourceCount - a.sourceCount;
      }
      if ((b.avgRelevanceScore || 0) !== (a.avgRelevanceScore || 0)) {
        return (b.avgRelevanceScore || 0) - (a.avgRelevanceScore || 0);
      }
      return (b.avgBizScore || 0) - (a.avgBizScore || 0);
    })
    .slice(0, limit);
};
