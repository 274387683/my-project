/**
 * Candidate Pool Types
 * Defines interfaces for the candidate workflow
 */

import { WorkspaceName } from './workspace';

/**
 * Suggested target for a candidate keyword
 */
export type CandidateTarget = 'shared' | 'product';

/**
 * Lexicon category that a candidate can be added to
 */
export type LexiconCategory =
  | 'intent'
  | 'standards'
  | 'applications'
  | 'specs'
  | 'core';

/**
 * Review status for a candidate
 */
export type ReviewStatus = 'pending' | 'approved' | 'rejected' | 'archived';

/**
 * A keyword candidate for lexicon addition
 */
export interface Candidate {
  /** Unique identifier */
  id: string;
  
  /** The keyword being considered */
  keyword: string;

  /** Workspace this candidate belongs to */
  workspace: WorkspaceName;

  /** Product context (e.g., 'rockwool', 'fiberglass') */
  product: string;

  /** Suggested target (shared or product-specific lexicon) */
  suggestedTarget: CandidateTarget;

  /** Suggested category within the lexicon */
  suggestedCategory: LexiconCategory;

  /** Short reason why this keyword is a candidate */
  reason: string;

  /** Analysis source data */
  analysisData?: {
    candidateType?: 'keyword_result' | 'lexicon_phrase';
    bizScore: number;
    productMatch: string;
    fitTag: string;
    shortReason: string;
    reservedAt?: string | null;
    relevanceScore?: number | null;
    relevanceLevel?: string | null;
    relevanceReason?: string | null;
    searchVolume?: number | null;
    searchVolumeLabel?: string | null;
    searchVolumeState?: 'pending' | 'attempted_empty' | 'loaded';
    competitionLabel?: string | null;
    cpcLabel?: string | null;
    marketPriority?: string | null;
    marketSignal?: string | null;
    sourceCount?: number;
    sourceExamples?: string[];
    avgRelevanceScore?: number | null;
    avgBizScore?: number | null;
    totalSearchVolume?: number | null;
    maxSearchVolume?: number | null;
    searchVolumeExamples?: string[];
  };

  /** Current review status */
  reviewStatus: ReviewStatus;

  /** Timestamp when candidate was created */
  createdAt: Date;

  /** Timestamp when candidate was last reviewed */
  reviewedAt?: Date;

  /** Notes from reviewer */
  reviewNotes?: string;

  /** Where this keyword was added after approval */
  approvedDestination?: {
    target: CandidateTarget;
    category: LexiconCategory;
  };
}

/**
 * Candidate action types
 */
export type CandidateAction = 'add' | 'watch' | 'reject';

/**
 * State for the candidate pool
 */
export interface CandidatePoolState {
  /** All candidates */
  candidates: Candidate[];

  /** Current filter for review status */
  statusFilter: ReviewStatus | 'all';

  /** Current product filter */
  productFilter: string | 'all';
}
