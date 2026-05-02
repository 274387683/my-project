/**
 * useCandidates Hook
 * Manages candidate pool state and operations with workspace scoping
 */

import { useState, useCallback, useEffect } from 'react';
import { Candidate, CandidateTarget, LexiconCategory } from '../types/candidates';
import { WorkspaceName } from '../types/workspace';
import {
  isCandidateList,
  restoreCandidateDates,
} from '../utils/persistence';
import { appDataRepository } from '../utils/dataRepository';

/**
 * Generate unique ID for candidates
 */
const generateId = (): string => {
  return `candidate_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
};

/**
 * Hook to manage candidate pool state with workspace scoping
 */
export const useCandidateState = () => {
  const [candidates, setCandidates] = useState<Candidate[]>(() => {
    const persistedCandidates = appDataRepository.loadCandidates();
    if (persistedCandidates && isCandidateList(persistedCandidates)) {
      return restoreCandidateDates(persistedCandidates);
    }
    return [];
  });
  const [statusFilter, setStatusFilter] = useState<'pending' | 'approved' | 'rejected' | 'archived' | 'all'>('pending');
  const [productFilter, setProductFilter] = useState<string | 'all'>('all');

  useEffect(() => {
    appDataRepository.saveCandidates(candidates);
  }, [candidates]);

  /**
   * Get candidates for a specific workspace, filtered by current filters
   */
  const getFilteredCandidates = useCallback(
    (workspace: WorkspaceName): Candidate[] => {
      return candidates.filter((c) => {
        const workspaceMatch = c.workspace === workspace;
        const statusMatch = statusFilter === 'all' || c.reviewStatus === statusFilter;
        const productMatch = productFilter === 'all' || c.product === productFilter;
        return workspaceMatch && statusMatch && productMatch;
      });
    },
    [candidates, statusFilter, productFilter]
  );

  /**
   * Get all candidates for a workspace
   */
  const getCandidatesByWorkspace = useCallback(
    (workspace: WorkspaceName): Candidate[] => {
      return candidates.filter((c) => c.workspace === workspace);
    },
    [candidates]
  );

  /**
   * Get candidate by ID
   */
  const getCandidateById = useCallback(
    (id: string): Candidate | undefined => {
      return candidates.find((c) => c.id === id);
    },
    [candidates]
  );

  /**
   * Get candidates by status in a workspace
   */
  const getCandidatesByStatus = useCallback(
    (workspace: WorkspaceName, status: 'pending' | 'approved' | 'rejected' | 'archived'): Candidate[] => {
      return candidates.filter((c) => c.workspace === workspace && c.reviewStatus === status);
    },
    [candidates]
  );

  /**
   * Get candidates by product in a workspace
   */
  const getCandidatesByProduct = useCallback(
    (workspace: WorkspaceName, product: string): Candidate[] => {
      return candidates.filter((c) => c.workspace === workspace && c.product === product);
    },
    [candidates]
  );

  /**
   * Add a new candidate
   */
  const addCandidate = useCallback(
    (
      keyword: string,
      workspace: WorkspaceName,
      product: string,
      suggestedTarget: CandidateTarget,
      suggestedCategory: LexiconCategory,
      reason: string,
      analysisData?: any
    ): Candidate => {
      let candidateToReturn: Candidate | null = null;
      const newCandidate: Candidate = {
        id: generateId(),
        keyword,
        workspace,
        product,
        suggestedTarget,
        suggestedCategory,
        reason,
        analysisData,
        reviewStatus: 'pending',
        createdAt: new Date(),
      };

      setCandidates((prev) => {
        const existing = prev.find(
          (candidate) =>
            candidate.workspace === workspace &&
            candidate.product === product &&
            candidate.keyword === keyword
        );

        if (existing) {
          candidateToReturn = existing;
          return prev;
        }

        candidateToReturn = newCandidate;
        return [...prev, newCandidate];
      });

      return candidateToReturn || newCandidate;
    },
    []
  );

  /**
   * Update candidate status
   */
  const updateCandidateStatus = useCallback(
    (
      id: string,
      status: 'pending' | 'approved' | 'rejected' | 'archived',
      reviewNotes?: string,
      approvedDestination?: Candidate['approvedDestination']
    ) => {
      setCandidates((prev) =>
        prev.map((c) =>
          c.id === id
            ? {
                ...c,
                reviewStatus: status,
                reviewedAt: new Date(),
                reviewNotes: reviewNotes || c.reviewNotes,
                approvedDestination: approvedDestination || c.approvedDestination,
              }
            : c
        )
      );
    },
    []
  );

  const updateCandidate = useCallback(
    (id: string, updater: (candidate: Candidate) => Candidate) => {
      setCandidates((prev) =>
        prev.map((candidate) => (candidate.id === id ? updater(candidate) : candidate))
      );
    },
    []
  );

  /**
   * Approve candidate for addition to lexicon
   */
  const approveCandidateToLexicon = useCallback(
    (
      id: string,
      reviewNotes?: string,
      approvedDestination?: Candidate['approvedDestination']
    ) => {
      updateCandidateStatus(id, 'approved', reviewNotes, approvedDestination);
    },
    [updateCandidateStatus]
  );

  /**
   * Reject candidate
   */
  const rejectCandidate = useCallback(
    (id: string, reviewNotes?: string) => {
      updateCandidateStatus(id, 'rejected', reviewNotes);
    },
    [updateCandidateStatus]
  );

  /**
   * Mark candidate as watch (keep pending but add notes)
   */
  const watchCandidate = useCallback(
    (id: string, reviewNotes?: string) => {
      setCandidates((prev) =>
        prev.map((c) =>
          c.id === id
            ? {
                ...c,
                reviewNotes: reviewNotes || 'Watch for future consideration',
              }
            : c
        )
      );
    },
    []
  );

  /**
   * Delete candidate
   */
  const deleteCandidate = useCallback((id: string) => {
    setCandidates((prev) => prev.filter((c) => c.id !== id));
  }, []);

  /**
   * Clear all rejected candidates in a workspace
   */
  const clearRejected = useCallback((workspace: WorkspaceName) => {
    setCandidates((prev) =>
      prev.filter((c) => !(c.workspace === workspace && c.reviewStatus === 'rejected'))
    );
  }, []);

  const renameProductReferences = useCallback(
    (oldProductName: string, newProductName: string) => {
      setCandidates((prev) =>
        prev.map((candidate) => ({
          ...candidate,
          workspace:
            candidate.workspace === oldProductName ? newProductName : candidate.workspace,
          product:
            candidate.product === oldProductName ? newProductName : candidate.product,
        }))
      );
    },
    []
  );

  const replaceCandidates = useCallback((nextCandidates: Candidate[]) => {
    setCandidates(restoreCandidateDates(nextCandidates));
  }, []);

  return {
    candidates,
    statusFilter,
    productFilter,
    setStatusFilter,
    setProductFilter,
    getFilteredCandidates,
    getCandidatesByWorkspace,
    getCandidateById,
    getCandidatesByStatus,
    getCandidatesByProduct,
    addCandidate,
    updateCandidateStatus,
    updateCandidate,
    approveCandidateToLexicon,
    rejectCandidate,
    watchCandidate,
    deleteCandidate,
    clearRejected,
    renameProductReferences,
    replaceCandidates,
  };
};
