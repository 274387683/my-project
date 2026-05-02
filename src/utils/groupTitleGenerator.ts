import { LexiconItem } from '../types/lexicon';
import {
  GroupTitleConfidence,
  GroupTitleSignal,
  GroupTitleSignalCategory,
  GroupTitleSuggestion,
  KeywordAnalysisInput,
} from '../types/keywordAnalysis';

interface RankedSignal extends GroupTitleSignal {
  tokenCount: number;
  priority: number;
}

const ACRONYM_TOKENS = new Set([
  'astm',
  'bs',
  'ce',
  'din',
  'en',
  'fm',
  'hvac',
  'iso',
  'jis',
  'nfpa',
  'nrc',
  'osha',
  'pfmb',
  'r',
  'rohs',
  'ul',
  'uv',
]);

const normalizeValue = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');

const tokenize = (value: string) => normalizeValue(value).split(' ').filter(Boolean);

const getTitlePriority = (item: LexiconItem) =>
  typeof item.metadata?.titlePriority === 'number' ? item.metadata.titlePriority : 0;

const getCanonicalLabel = (item: LexiconItem) => {
  const metadataTitle = item.metadata?.canonicalTitle;
  if (typeof metadataTitle === 'string' && metadataTitle.trim()) {
    return metadataTitle.trim();
  }

  return formatDisplayLabel(item.label);
};

const formatDisplayLabel = (value: string) =>
  value
    .trim()
    .split(/[\s\-_]+/)
    .filter(Boolean)
    .map((part) => {
      const normalized = part.toLowerCase();
      if (ACRONYM_TOKENS.has(normalized)) {
        return normalized === 'r' ? 'R' : normalized.toUpperCase();
      }

      if (/^[a-z]+\d+[a-z0-9]*$/i.test(part) || /^\d+[a-z]+[a-z0-9]*$/i.test(part)) {
        return part.toUpperCase();
      }

      return normalized.charAt(0).toUpperCase() + normalized.slice(1);
    })
    .join(' ');

const includesTokenSequence = (keywordTokens: string[], targetTokens: string[]) => {
  if (targetTokens.length === 0 || targetTokens.length > keywordTokens.length) {
    return false;
  }

  return keywordTokens.some((_, index) =>
    targetTokens.every((token, offset) => keywordTokens[index + offset] === token)
  );
};

const matchSignals = (
  keyword: string,
  items: LexiconItem[],
  category: GroupTitleSignalCategory,
  source: 'product' | 'shared'
): RankedSignal[] => {
  const keywordTokens = tokenize(keyword);
  const normalizedKeyword = normalizeValue(keyword);
  const matches: Array<RankedSignal | null> = items.map((item) => {
    const normalizedLabel = normalizeValue(item.label);
    const tokens = tokenize(item.label);
    const matched =
      normalizedLabel.length > 0 &&
      (normalizedKeyword.includes(normalizedLabel) || includesTokenSequence(keywordTokens, tokens));

    if (!matched) {
      return null;
    }

    return {
      category,
      label: getCanonicalLabel(item),
      normalizedLabel,
      source,
      tokenCount: tokens.length,
      priority: getTitlePriority(item),
    };
  });

  return matches
    .filter((signal): signal is RankedSignal => signal !== null)
    .sort((left, right) => {
      if (right.priority !== left.priority) {
        return right.priority - left.priority;
      }

      if (right.tokenCount !== left.tokenCount) {
        return right.tokenCount - left.tokenCount;
      }

      return right.normalizedLabel.length - left.normalizedLabel.length;
    });
};

const dedupeSignals = (signals: RankedSignal[]) => {
  const seen = new Set<string>();

  return signals.filter((signal) => {
    const key = `${signal.category}:${signal.normalizedLabel}`;
    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
};

const chooseModifier = (signals: RankedSignal[]) => {
  const priorityOrder: GroupTitleSignalCategory[] = [
    'standards',
    'applications',
    'specs',
    'intent',
  ];

  for (const category of priorityOrder) {
    const signal = signals.find((item) => item.category === category);
    if (signal) {
      return signal;
    }
  }

  return null;
};

const createFallbackCore = (product: string): RankedSignal => ({
  category: 'core',
  label: formatDisplayLabel(product),
  normalizedLabel: normalizeValue(product),
  source: 'fallback',
  tokenCount: tokenize(product).length,
  priority: -1,
});

const getConfidence = (
  coreSignal: RankedSignal,
  modifierSignal: RankedSignal | null
): GroupTitleConfidence => {
  if (coreSignal.source !== 'fallback' && modifierSignal) {
    return 'high';
  }

  if (coreSignal.source !== 'fallback') {
    return 'medium';
  }

  return 'low';
};

export const generateGroupTitle = (input: KeywordAnalysisInput): GroupTitleSuggestion => {
  const productCoreSignals = matchSignals(input.keyword, input.productLexicon.core, 'core', 'product');
  const productStandardSignals = matchSignals(
    input.keyword,
    input.productLexicon.standards,
    'standards',
    'product'
  );
  const sharedStandardSignals = matchSignals(
    input.keyword,
    input.sharedLexicon.standards,
    'standards',
    'shared'
  );
  const productApplicationSignals = matchSignals(
    input.keyword,
    input.productLexicon.applications,
    'applications',
    'product'
  );
  const sharedApplicationSignals = matchSignals(
    input.keyword,
    input.sharedLexicon.applications,
    'applications',
    'shared'
  );
  const productSpecSignals = matchSignals(input.keyword, input.productLexicon.specs, 'specs', 'product');
  const sharedSpecSignals = matchSignals(input.keyword, input.sharedLexicon.specs, 'specs', 'shared');
  const sharedIntentSignals = matchSignals(input.keyword, input.sharedLexicon.intent, 'intent', 'shared');
  const coreSignal = dedupeSignals(productCoreSignals)[0] || createFallbackCore(input.product);
  const modifierSignal = chooseModifier(
    dedupeSignals([
      ...productStandardSignals,
      ...sharedStandardSignals,
      ...productApplicationSignals,
      ...sharedApplicationSignals,
      ...productSpecSignals,
      ...sharedSpecSignals,
      ...sharedIntentSignals,
    ]).filter((signal) => signal.normalizedLabel !== coreSignal.normalizedLabel)
  );

  const title =
    modifierSignal && modifierSignal.label !== coreSignal.label
      ? `${coreSignal.label} - ${modifierSignal.label}`
      : coreSignal.label;

  const confidence = getConfidence(coreSignal, modifierSignal);
  const signals: GroupTitleSignal[] = modifierSignal
    ? [
        {
          category: coreSignal.category,
          label: coreSignal.label,
          normalizedLabel: coreSignal.normalizedLabel,
          source: coreSignal.source,
        },
        {
          category: modifierSignal.category,
          label: modifierSignal.label,
          normalizedLabel: modifierSignal.normalizedLabel,
          source: modifierSignal.source,
        },
      ]
    : [
        {
          category: coreSignal.category,
          label: coreSignal.label,
          normalizedLabel: coreSignal.normalizedLabel,
          source: coreSignal.source,
        },
      ];

  const rationaleParts = [
    coreSignal.source === 'fallback'
      ? `未命中现有 Core，回退到产品名 ${coreSignal.label}`
      : `命中 Core ${coreSignal.label}`,
  ];

  if (modifierSignal) {
    rationaleParts.push(`补充 ${modifierSignal.category} 信号 ${modifierSignal.label}`);
  } else {
    rationaleParts.push('未命中更强修饰信号，保留主类目标题');
  }

  return {
    title,
    confidence,
    rationale: rationaleParts.join('；'),
    signals,
  };
};
