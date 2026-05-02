import React, { createContext, useContext } from 'react';
import { SeedExpansionState } from '../types/seedExpansion';
import { useSeedExpansionState } from '../hooks/useSeedExpansionState';

interface SeedExpansionContextType {
  state: SeedExpansionState;
  updateCategory: (
    product: string,
    category: keyof SeedExpansionState['products'][string],
    values: string[]
  ) => void;
  addProduct: (product: string) => void;
  ensureProductDefaults: (product: string) => void;
  deleteProduct: (product: string) => void;
  renameProduct: (oldProduct: string, newProduct: string) => void;
  replaceState: (state: SeedExpansionState) => void;
}

const SeedExpansionContext = createContext<SeedExpansionContextType | undefined>(undefined);

interface SeedExpansionProviderProps {
  children: React.ReactNode;
  defaultProducts?: string[];
}

export const SeedExpansionProvider: React.FC<SeedExpansionProviderProps> = ({
  children,
  defaultProducts,
}) => {
  const seedExpansionState = useSeedExpansionState({ defaultProducts });

  return (
    <SeedExpansionContext.Provider value={seedExpansionState}>
      {children}
    </SeedExpansionContext.Provider>
  );
};

export const useSeedExpansion = (): SeedExpansionContextType => {
  const context = useContext(SeedExpansionContext);
  if (!context) {
    throw new Error('useSeedExpansion must be used within a SeedExpansionProvider');
  }
  return context;
};
