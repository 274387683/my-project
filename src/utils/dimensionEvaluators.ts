/**
 * Scoring Dimension Evaluators
 * Individual functions for each scoring dimension
 */

import {
  DimensionScore,
  KeywordAnalysisInput,
  AnalysisContext,
} from '../types/keywordAnalysis';
import { LexiconItem } from '../types/lexicon';
import {
  B2B_INTENT_PATTERNS,
  PRECISION_PATTERNS,
  SCENARIO_KEYWORDS,
  COMPLIANCE_KEYWORDS,
  HIGH_VALUE_KEYWORDS,
  PRODUCT_SPECIFIC,
  WATCH_LIST_KEYWORDS,
  getProductSpecificTerms,
} from './analysisRules';
import { RuleLexiconState } from '../types/ruleLexicon';

/**
 * Match term against keyword
 */
function matchesKeyword(keyword: string, term: string): boolean {
  return keyword.toLowerCase().includes(term.toLowerCase());
}

function matchesPattern(keyword: string, pattern: string | RegExp): boolean {
  return pattern instanceof RegExp ? pattern.test(keyword) : keyword.includes(pattern);
}

/**
 * Count matches in lexicon items
 */
function countLexiconMatches(keyword: string, items: LexiconItem[]): number {
  return items.filter((item) => matchesKeyword(keyword, item.label)).length;
}

function mergeTerms(...groups: string[][]): string[] {
  return groups.flat().filter((term, index, array) => array.indexOf(term) === index);
}

/**
 * Dimension 1: B2B Intent (25 points max)
 * Indicates how well the keyword aligns with B2B business intent
 */
export function scoreB2bIntent(
  context: AnalysisContext,
  sharedIntentItems: LexiconItem[]
): DimensionScore {
  const keyword = context.normalizedKeyword;
  let score = 0;
  let rationale = '';
  const highIntentTerms = B2B_INTENT_PATTERNS.high;
  const mediumIntentTerms = B2B_INTENT_PATTERNS.medium;
  const lowIntentTerms = B2B_INTENT_PATTERNS.low;

  // Check against high-intent keywords
  const highMatches = highIntentTerms.filter((term) =>
    matchesKeyword(keyword, term)
  ).length;
  score += highMatches * 8;

  // Check against medium-intent keywords
  const mediumMatches = mediumIntentTerms.filter((term) =>
    matchesKeyword(keyword, term)
  ).length;
  score += mediumMatches * 4;

  // Check against low-intent keywords (penalty)
  const lowMatches = lowIntentTerms.filter((term) =>
    matchesKeyword(keyword, term)
  ).length;
  score -= lowMatches * 5;

  // Check against shared intent lexicon
  const intentMatches = countLexiconMatches(keyword, sharedIntentItems);
  score += intentMatches * 3;

  // Compound keywords usually indicate higher intent
  if (context.isCompound) {
    score += 3;
  }

  // Keyword length signal (longer = more specific intent)
  if (context.wordCount >= 3) {
    score += 2;
  }

  score = Math.max(0, Math.min(score, 25));

  if (highMatches > 0) {
    rationale = `Strong B2B intent: matches ${highMatches} high-intent pattern(s)`;
  } else if (mediumMatches > 0) {
    rationale = `Moderate B2B intent: matches ${mediumMatches} medium-intent pattern(s)`;
  } else if (intentMatches > 0) {
    rationale = `Intent detected: matches ${intentMatches} shared intent item(s)`;
  } else {
    rationale = 'Limited B2B intent indicators';
  }

  return {
    name: 'B2B Intent',
    maxPoints: 25,
    score,
    percentage: (score / 25) * 100,
    rationale,
  };
}

/**
 * Dimension 2: Precision (20 points max)
 * How specific and technical the keyword is
 */
export function scorePrecision(context: AnalysisContext): DimensionScore {
  const keyword = context.normalizedKeyword;
  let score = 0;
  let rationale = '';
  const factors: string[] = [];

  // Check high-precision patterns
  const highPrecisionMatches = PRECISION_PATTERNS.high.filter((pattern) =>
    matchesPattern(keyword, pattern)
  ).length;
  score += highPrecisionMatches * 8;
  if (highPrecisionMatches > 0) {
    factors.push(`${highPrecisionMatches} technical pattern(s)`);
  }

  // Check medium-precision patterns
  const mediumPrecisionMatches = PRECISION_PATTERNS.medium.filter((pattern) =>
    matchesPattern(keyword, pattern)
  ).length;
  score += mediumPrecisionMatches * 4;
  if (mediumPrecisionMatches > 0) {
    factors.push(`${mediumPrecisionMatches} application-specific term(s)`);
  }

  // Keyword length indicator
  if (context.wordCount >= 2) {
    score += 3;
    factors.push('multi-word term');
  }

  // Special characters or numbers (usually more precise)
  if (/[-_/()]/.test(keyword) || /\d/.test(keyword)) {
    score += 2;
    factors.push('contains delimiters or numbers');
  }

  score = Math.max(0, Math.min(score, 20));
  rationale = factors.length > 0 
    ? `Precise keyword: ${factors.join(', ')}`
    : 'Generic keyword with limited specificity';

  return {
    name: 'Precision',
    maxPoints: 20,
    score,
    percentage: (score / 20) * 100,
    rationale,
  };
}

/**
 * Dimension 3: Scenario (20 points max)
 * How well the keyword matches known application scenarios
 */
export function scoreScenario(
  context: AnalysisContext,
  sharedApplicationItems: LexiconItem[]
): DimensionScore {
  const keyword = context.normalizedKeyword;
  let score = 0;
  const scenarioTerms = mergeTerms(
    SCENARIO_KEYWORDS.industrial,
    SCENARIO_KEYWORDS.construction,
    SCENARIO_KEYWORDS.hvac,
    SCENARIO_KEYWORDS.marine,
    SCENARIO_KEYWORDS.automotive
  );
  const scenarioMatches = scenarioTerms.filter((term) => matchesKeyword(keyword, term)).length;
  if (scenarioMatches > 0) {
    score += Math.min(scenarioMatches * 5, 15);
  }

  // Check against shared applications
  const appMatches = countLexiconMatches(keyword, sharedApplicationItems);
  score += appMatches * 3;

  // Cap the score
  score = Math.max(0, Math.min(score, 20));

  const rationale =
    scenarioMatches > 0
      ? `Matches ${scenarioMatches} scenario term(s)`
      : appMatches > 0
      ? `${appMatches} application(s) matched`
      : 'No clear application scenario match';

  return {
    name: 'Scenario',
    maxPoints: 20,
    score,
    percentage: (score / 20) * 100,
    rationale,
  };
}

/**
 * Dimension 4: Spec/Compliance (20 points max)
 * Relevance to technical specs and compliance
 */
export function scoreSpecCompliance(
  context: AnalysisContext,
  sharedSpecsItems: LexiconItem[],
  sharedStandardsItems: LexiconItem[]
): DimensionScore {
  const keyword = context.normalizedKeyword;
  let score = 0;
  const factors: string[] = [];
  const standards = COMPLIANCE_KEYWORDS.standards;
  const certifications = COMPLIANCE_KEYWORDS.certifications;
  const compliance = COMPLIANCE_KEYWORDS.compliance;

  // Check standards
  const standardMatches = standards.filter((std) =>
    matchesKeyword(keyword, std)
  ).length;
  score += standardMatches * 8;
  if (standardMatches > 0) {
    factors.push(`${standardMatches} standard(s)`);
  }

  // Check certifications
  const certMatches = certifications.filter((term) =>
    matchesKeyword(keyword, term)
  ).length;
  score += certMatches * 6;
  if (certMatches > 0) {
    factors.push(`${certMatches} certification term(s)`);
  }

  // Check compliance keywords
  const complianceMatches = compliance.filter((term) =>
    matchesKeyword(keyword, term)
  ).length;
  score += complianceMatches * 4;
  if (complianceMatches > 0) {
    factors.push('compliance-related');
  }

  // Check against shared specs/standards
  const specMatches = countLexiconMatches(keyword, sharedSpecsItems);
  const stdMatches = countLexiconMatches(keyword, sharedStandardsItems);
  score += (specMatches + stdMatches) * 2;

  score = Math.max(0, Math.min(score, 20));
  const rationale =
    factors.length > 0
      ? `Compliance/Spec relevance: ${factors.join(', ')}`
      : 'Limited compliance relevance';

  return {
    name: 'Spec/Compliance',
    maxPoints: 20,
    score,
    percentage: (score / 20) * 100,
    rationale,
  };
}

/**
 * Dimension 5: Product Specificity (10 points max)
 * How specific to the current product
 */
export function scoreProductSpecificity(
  context: AnalysisContext,
  productCoreItems: LexiconItem[],
  product: string
): DimensionScore {
  const keyword = context.normalizedKeyword;
  let score = 0;
  let factors: string[] = [];

  // Check product-specific keywords
  const productKeywords = mergeTerms(
    getProductSpecificTerms(product)
  );
  const productMatches = productKeywords.filter((term) =>
    matchesKeyword(keyword, term)
  ).length;
  score += productMatches * 5;
  if (productMatches > 0) {
    factors.push(`${productMatches} product name(s)`);
  }

  // Check against product core items
  const coreMatches = countLexiconMatches(keyword, productCoreItems);
  score += coreMatches * 3;
  if (coreMatches > 0) {
    factors.push(`${coreMatches} core item(s)`);
  }

  // Penalize if keyword mentions competitor
  const otherProducts = Object.keys(PRODUCT_SPECIFIC)
    .filter((key) => key !== product)
    .flatMap((key) => getProductSpecificTerms(key));
  const competitor = otherProducts.filter(
    (p) => !productKeywords.includes(p) && matchesKeyword(keyword, p)
  ).length;
  score -= competitor * 5;

  score = Math.max(0, Math.min(score, 10));
  const rationale =
    productMatches + coreMatches > 0
      ? `Product-specific: ${factors.join(', ')}`
      : 'Not product-specific';

  return {
    name: 'Product Specificity',
    maxPoints: 10,
    score,
    percentage: (score / 10) * 100,
    rationale,
  };
}

/**
 * Dimension 6: Potential (5 points max)
 * Growth potential and market opportunity
 */
export function scorePotential(context: AnalysisContext): DimensionScore {
  const keyword = context.normalizedKeyword;
  const sharedRules = context.input.ruleLexicon?.shared;
  let score = 0;
  let factors: string[] = [];
  const highValueTerms = HIGH_VALUE_KEYWORDS;
  const watchTerms = mergeTerms(WATCH_LIST_KEYWORDS, sharedRules?.watch || []);

  // High-value keywords
  const highValueMatch = highValueTerms.filter((term) =>
    matchesKeyword(keyword, term)
  ).length;
  score += highValueMatch * 2;
  if (highValueMatch > 0) {
    factors.push('high-value keyword');
  }

  // Watch-list keywords (emerging)
  const watchListMatch = watchTerms.filter((term) =>
    matchesKeyword(keyword, term)
  ).length;
  score += watchListMatch * 1;
  if (watchListMatch > 0) {
    factors.push('emerging trend');
  }

  // Compound keywords often have more potential
  if (context.isCompound && context.wordCount >= 3) {
    score += 1;
    factors.push('long-tail indicator');
  }

  score = Math.max(0, Math.min(score, 5));
  const rationale =
    factors.length > 0
      ? `Potential: ${factors.join(', ')}`
      : 'Moderate growth potential';

  return {
    name: 'Potential',
    maxPoints: 5,
    score,
    percentage: (score / 5) * 100,
    rationale,
  };
}
