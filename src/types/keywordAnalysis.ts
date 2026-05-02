/**
 * Keyword Analysis Engine Types
 * Defines all interfaces for the scoring system
 */

import { LexiconItem } from './lexicon';
import { RuleLexiconState } from './ruleLexicon';

/**
 * Input for keyword analysis
 */
export interface KeywordAnalysisInput {
  keyword: string;
  product: string;
  sharedLexicon: SharedLexicon;
  productLexicon: ProductLexicon;
  ruleLexicon?: RuleLexiconState;
  searchVolume?: number | null;
  searchVolumeLabel?: string | null;
  searchVolumeState?: 'pending' | 'attempted_empty' | 'loaded';
  competitionLabel?: string | null;
  cpcLabel?: string | null;
}

/**
 * Shared Lexicon structure
 */
export interface SharedLexicon {
  intent: LexiconItem[];
  standards: LexiconItem[];
  applications: LexiconItem[];
  specs: LexiconItem[];
}

/**
 * Product Lexicon structure  
 */
export interface ProductLexicon {
  core: LexiconItem[];
  standards: LexiconItem[];
  applications: LexiconItem[];
  specs: LexiconItem[];
}

/**
 * Score for a single dimension
 */
export interface DimensionScore {
  name: string;
  maxPoints: number;
  score: number;
  percentage: number;
  rationale: string;
}

/**
 * Product match level
 */
export type ProductMatch = 'strong' | 'partial' | 'weak';

/**
 * Fit tag for keyword usage
 */
export type FitTag = 'Ads' | 'SEO' | 'Product' | 'Watch';

/**
 * Lexicon recommendation
 */
export type LexiconRecommendation = 
  | 'add_to_shared' 
  | 'add_to_product' 
  | 'watch_only' 
  | 'reject';

export type MarketPriority = 'High' | 'Medium' | 'Watch' | 'Caution' | 'Low Data';

export type MarketSignal =
  | 'Ads Candidate'
  | 'SEO Opportunity'
  | 'Volume Leader'
  | 'High Cost Caution'
  | 'Broad Caution'
  | 'Long-tail Test'
  | 'Low Data';

export type RelevanceLevel = 'Strong' | 'Relevant' | 'Broad' | 'Review' | 'Exclude';

export type GroupTitleConfidence = 'high' | 'medium' | 'low';

export type GroupTitleSignalCategory =
  | 'core'
  | 'standards'
  | 'applications'
  | 'specs'
  | 'intent';

export interface GroupTitleSignal {
  category: GroupTitleSignalCategory;
  label: string;
  normalizedLabel: string;
  source: 'product' | 'shared' | 'fallback';
}

export interface GroupTitleSuggestion {
  title: string;
  confidence: GroupTitleConfidence;
  rationale: string;
  signals: GroupTitleSignal[];
}

/**
 * Complete keyword analysis result
 */
export interface KeywordAnalysisResult {
  keyword: string;
  product: string;
  groupTitle: GroupTitleSuggestion;
  searchVolume?: number | null;
  searchVolumeLabel?: string | null;
  searchVolumeState?: 'pending' | 'attempted_empty' | 'loaded';
  competitionLabel?: string | null;
  cpcLabel?: string | null;
  relevanceScore?: number;
  relevanceLevel?: RelevanceLevel;
  relevanceReason?: string;
  marketPriority?: MarketPriority;
  marketSignal?: MarketSignal;
  bizScore: number;
  scoreBreakdown: DimensionScore[];
  productMatch: ProductMatch;
  fitTag: FitTag;
  lexiconRecommendation: LexiconRecommendation;
  reason: string;
  shortReason: string;
  source: string;
  timestamp: Date;
}

/**
 * Scoring configuration (tunable)
 */
export interface ScoringConfig {
  dimensions: DimensionConfig[];
  thresholds: {
    strong: number;
    partial: number;
  };
}

export interface DimensionConfig {
  id: string;
  name: string;
  maxPoints: number;
  weight: number;
}

/**
 * Analysis context with additional metadata
 */
export interface AnalysisContext {
  input: KeywordAnalysisInput;
  wordCount: number;
  isCompound: boolean;
  tokens: string[];
  normalizedKeyword: string;
}
