/**
 * LexiconContext
 * React Context for sharing lexicon state across the app
 */

import React, { createContext, useContext } from 'react';
import { LexiconState, LexiconItem } from '../types/lexicon';
import { useLexiconState } from '../hooks/useLexiconState';

interface LexiconContextType {
  state: LexiconState;
  // Shared lexicon methods
  addSharedItem: (category: string, label: string, options?: Partial<LexiconItem>) => void;
  updateSharedItem: (category: string, itemId: string, updates: Partial<LexiconItem>) => void;
  deleteSharedItem: (category: string, itemId: string) => void;
  reorderSharedItems: (category: string, itemIds: string[], targetIndex: number) => void;
  // Product lexicon methods
  addProductItem: (
    product: string,
    category: string,
    label: string,
    options?: Partial<LexiconItem>
  ) => void;
  updateProductItem: (
    product: string,
    category: string,
    itemId: string,
    updates: Partial<LexiconItem>
  ) => void;
  deleteProductItem: (product: string, category: string, itemId: string) => void;
  reorderProductItems: (
    product: string,
    category: string,
    itemIds: string[],
    targetIndex: number
  ) => void;
  // Product management methods
  addProduct: (productName: string) => void;
  deleteProduct: (productName: string) => void;
  renameProduct: (oldProductName: string, newProductName: string) => void;
  // Query methods
  getSharedCategory: (category: string) => LexiconItem[];
  getProductCategory: (product: string, category: string) => LexiconItem[];
  hasProduct: (product: string) => boolean;
  getAllProducts: () => string[];
  replaceState: (state: LexiconState) => void;
}

const LexiconContext = createContext<LexiconContextType | undefined>(undefined);

interface LexiconProviderProps {
  children: React.ReactNode;
  defaultProducts?: string[];
}

/**
 * LexiconProvider - Wrap your app with this to provide lexicon context
 */
export const LexiconProvider: React.FC<LexiconProviderProps> = ({
  children,
  defaultProducts,
}) => {
  const lexiconState = useLexiconState({ defaultProducts });

  return (
    <LexiconContext.Provider value={lexiconState}>
      {children}
    </LexiconContext.Provider>
  );
};

/**
 * useLexicon - Hook to access lexicon context
 */
export const useLexicon = (): LexiconContextType => {
  const context = useContext(LexiconContext);
  if (!context) {
    throw new Error('useLexicon must be used within a LexiconProvider');
  }
  return context;
};
