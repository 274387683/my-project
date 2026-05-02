import React, { createContext, useContext } from 'react';
import { RuleLexiconState } from '../types/ruleLexicon';
import { useRuleLexiconState } from '../hooks/useRuleLexiconState';

interface RuleLexiconContextType {
  state: RuleLexiconState;
  updateSharedCategory: (category: keyof RuleLexiconState['shared'], values: string[]) => void;
  addProduct: (product: string) => void;
  deleteProduct: (product: string) => void;
  renameProduct: (oldProduct: string, newProduct: string) => void;
  replaceState: (state: RuleLexiconState) => void;
}

const RuleLexiconContext = createContext<RuleLexiconContextType | undefined>(undefined);

interface RuleLexiconProviderProps {
  children: React.ReactNode;
  defaultProducts?: string[];
}

export const RuleLexiconProvider: React.FC<RuleLexiconProviderProps> = ({
  children,
  defaultProducts,
}) => {
  const ruleLexiconState = useRuleLexiconState({ defaultProducts });

  return (
    <RuleLexiconContext.Provider value={ruleLexiconState}>
      {children}
    </RuleLexiconContext.Provider>
  );
};

export const useRuleLexicon = (): RuleLexiconContextType => {
  const context = useContext(RuleLexiconContext);
  if (!context) {
    throw new Error('useRuleLexicon must be used within a RuleLexiconProvider');
  }
  return context;
};
