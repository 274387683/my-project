/**
 * Keyword Analysis Engine Configuration
 * Tunable parameters and utilities
 */

import {
  DimensionConfig,
  ScoringConfig,
} from '../types/keywordAnalysis';

/**
 * Default scoring configuration
 * Easily tuned for different use cases
 */
export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  dimensions: [
    {
      id: 'b2b_intent',
      name: 'B2B Intent',
      maxPoints: 25,
      weight: 0.25,
    },
    {
      id: 'precision',
      name: 'Precision',
      maxPoints: 20,
      weight: 0.20,
    },
    {
      id: 'scenario',
      name: 'Scenario',
      maxPoints: 20,
      weight: 0.20,
    },
    {
      id: 'spec_compliance',
      name: 'Spec/Compliance',
      maxPoints: 20,
      weight: 0.20,
    },
    {
      id: 'product_specificity',
      name: 'Product Specificity',
      maxPoints: 10,
      weight: 0.10,
    },
    {
      id: 'potential',
      name: 'Potential',
      maxPoints: 5,
      weight: 0.05,
    },
  ],
  thresholds: {
    strong: 70,  // 70+ = strong product match
    partial: 50, // 50-69 = partial match
  },
};

/**
 * Configuration presets for different strategies
 */
export const STRATEGY_PRESETS = {
  /**
   * Aggressive SEO: Prioritize volume and precision
   */
  aggressive_seo: {
    ...DEFAULT_SCORING_CONFIG,
    dimensions: DEFAULT_SCORING_CONFIG.dimensions.map((d) => ({
      ...d,
      weight:
        d.id === 'precision' ? 0.30 :
        d.id === 'b2b_intent' ? 0.20 :
        d.id === 'scenario' ? 0.15 :
        d.id === 'spec_compliance' ? 0.15 :
        d.id === 'product_specificity' ? 0.15 :
        0.05,
    })),
  },

  /**
   * Conservative: High precision and specificity
   */
  conservative: {
    ...DEFAULT_SCORING_CONFIG,
    dimensions: DEFAULT_SCORING_CONFIG.dimensions.map((d) => ({
      ...d,
      weight:
        d.id === 'product_specificity' ? 0.30 :
        d.id === 'spec_compliance' ? 0.25 :
        d.id === 'precision' ? 0.20 :
        d.id === 'b2b_intent' ? 0.15 :
        d.id === 'scenario' ? 0.05 :
        0.05,
    })),
  },

  /**
   * Balanced: All dimensions equally important
   */
  balanced: DEFAULT_SCORING_CONFIG,

  /**
   * Product-focused: Prioritize product specificity
   */
  product_focused: {
    ...DEFAULT_SCORING_CONFIG,
    dimensions: DEFAULT_SCORING_CONFIG.dimensions.map((d) => ({
      ...d,
      weight:
        d.id === 'product_specificity' ? 0.35 :
        d.id === 'scenario' ? 0.25 :
        d.id === 'b2b_intent' ? 0.20 :
        d.id === 'precision' ? 0.10 :
        d.id === 'spec_compliance' ? 0.05 :
        0.05,
    })),
  },

  /**
   * Compliance-focused: High standards and specs
   */
  compliance_focused: {
    ...DEFAULT_SCORING_CONFIG,
    dimensions: DEFAULT_SCORING_CONFIG.dimensions.map((d) => ({
      ...d,
      weight:
        d.id === 'spec_compliance' ? 0.35 :
        d.id === 'b2b_intent' ? 0.30 :
        d.id === 'product_specificity' ? 0.15 :
        d.id === 'precision' ? 0.10 :
        d.id === 'scenario' ? 0.05 :
        0.05,
    })),
  },
};

/**
 * Tuning utilities for config adjustment
 */
export const ConfigTuning = {
  /**
   * Adjust threshold for product match levels
   */
  adjustThresholds: (
    strongThreshold: number,
    partialThreshold: number
  ): ScoringConfig => ({
    ...DEFAULT_SCORING_CONFIG,
    thresholds: {
      strong: strongThreshold,
      partial: partialThreshold,
    },
  }),

  /**
   * Increase weight of specific dimension
   */
  increaseDimensionWeight: (
    config: ScoringConfig,
    dimensionId: string,
    increase: number
  ): ScoringConfig => {
    const totalWeight = config.dimensions.reduce((sum, d) => sum + d.weight, 0);
    const remainingWeight = totalWeight - increase;

    return {
      ...config,
      dimensions: config.dimensions.map((d) =>
        d.id === dimensionId
          ? { ...d, weight: d.weight + increase }
          : {
              ...d,
              weight: (d.weight / remainingWeight) * (1 - (d.weight + increase)),
            }
      ),
    };
  },

  /**
   * Create custom preset
   */
  createPreset: (weights: Record<string, number>): ScoringConfig => ({
    ...DEFAULT_SCORING_CONFIG,
    dimensions: DEFAULT_SCORING_CONFIG.dimensions.map((d) => ({
      ...d,
      weight: weights[d.id] || d.weight,
    })),
  }),

  /**
   * Normalize weights (ensure they sum to 1.0)
   */
  normalizeWeights: (config: ScoringConfig): ScoringConfig => {
    const totalWeight = config.dimensions.reduce((sum, d) => sum + d.weight, 0);
    return {
      ...config,
      dimensions: config.dimensions.map((d) => ({
        ...d,
        weight: d.weight / totalWeight,
      })),
    };
  },
};

/**
 * Score interpretation guide
 */
export const SCORE_INTERPRETATION = {
  '90_100': 'Excellent - Highly recommended',
  '80_89': 'Very Good - Strong candidate',
  '70_79': 'Good - Recommended',
  '60_69': 'Fair - Consider adding',
  '50_59': 'Acceptable - Monitor',
  '40_49': 'Weak - Low priority',
  '30_39': 'Poor - Not recommended',
  '0_29': 'Very Poor - Reject',
};

/**
 * Get score interpretation
 */
export function interpretScore(score: number): string {
  if (score >= 90) return SCORE_INTERPRETATION['90_100'];
  if (score >= 80) return SCORE_INTERPRETATION['80_89'];
  if (score >= 70) return SCORE_INTERPRETATION['70_79'];
  if (score >= 60) return SCORE_INTERPRETATION['60_69'];
  if (score >= 50) return SCORE_INTERPRETATION['50_59'];
  if (score >= 40) return SCORE_INTERPRETATION['40_49'];
  if (score >= 30) return SCORE_INTERPRETATION['30_39'];
  return SCORE_INTERPRETATION['0_29'];
}
