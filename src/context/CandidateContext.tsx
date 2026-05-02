/**
 * Candidate Context
 * React Context for sharing candidate pool state across the app
 */

import React, { createContext, useContext } from 'react';
import { useCandidateState } from '../hooks/useCandidates';
import { Candidate, CandidateTarget, LexiconCategory } from '../types/candidates';
import { WorkspaceName } from '../types/workspace';

interface CandidateContextType {
  // Candidates list
  candidates: Candidate[];
  
  // Filtering
  statusFilter: 'pending' | 'approved' | 'rejected' | 'archived' | 'all';
  productFilter: string | 'all';
  setStatusFilter: (status: 'pending' | 'approved' | 'rejected' | 'archived' | 'all') => void;
  setProductFilter: (product: string | 'all') => void;

  // Query methods
  getFilteredCandidates: (workspace: WorkspaceName) => Candidate[];
  getCandidatesByWorkspace: (workspace: WorkspaceName) => Candidate[];
  getCandidateById: (id: string) => Candidate | undefined;
  getCandidatesByStatus: (workspace: WorkspaceName, status: 'pending' | 'approved' | 'rejected' | 'archived') => Candidate[];
  getCandidatesByProduct: (workspace: WorkspaceName, product: string) => Candidate[];

  // Candidate management
  addCandidate: (
    keyword: string,
    workspace: WorkspaceName,
    product: string,
    suggestedTarget: CandidateTarget,
    suggestedCategory: LexiconCategory,
    reason: string,
    analysisData?: any
  ) => Candidate;

  updateCandidateStatus: (
    id: string,
    status: 'pending' | 'approved' | 'rejected' | 'archived',
    reviewNotes?: string,
    approvedDestination?: Candidate['approvedDestination']
  ) => void;

  updateCandidate: (
    id: string,
    updater: (candidate: Candidate) => Candidate
  ) => void;

  approveCandidateToLexicon: (
    id: string,
    reviewNotes?: string,
    approvedDestination?: Candidate['approvedDestination']
  ) => void;

  rejectCandidate: (
    id: string,
    reviewNotes?: string
  ) => void;

  watchCandidate: (
    id: string,
    reviewNotes?: string
  ) => void;

  deleteCandidate: (id: string) => void;
  clearRejected: (workspace: WorkspaceName) => void;
  renameProductReferences: (oldProductName: string, newProductName: string) => void;
  replaceCandidates: (candidates: Candidate[]) => void;
}

const CandidateContext = createContext<CandidateContextType | undefined>(undefined);

interface CandidateProviderProps {
  children: React.ReactNode;
}

/**
 * CandidateProvider - Wrap your app with this to provide candidate context
 */
export const CandidateProvider: React.FC<CandidateProviderProps> = ({ children }) => {
  const candidateState = useCandidateState();

  return (
    <CandidateContext.Provider value={candidateState}>
      {children}
    </CandidateContext.Provider>
  );
};

/**
 * useCandidateContext - Hook to access candidate context
 */
export const useCandidateContext = (): CandidateContextType => {
  const context = useContext(CandidateContext);
  if (!context) {
    throw new Error('useCandidateContext must be used within a CandidateProvider');
  }
  return context;
};
