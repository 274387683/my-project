/**
 * useLexiconState Hook
 * Main hook for managing lexicon state in the app
 */

import { useEffect, useReducer } from 'react';
import { LexiconState, LexiconItem } from '../types/lexicon';
import { lexiconReducer } from '../utils/lexiconReducer';
import {
  createInitialLexiconState,
  createLexiconItem,
  createDefaultProductLexicon,
  hydrateLexiconState,
  seedProductDefaults,
} from '../utils/lexiconFactory';
import {
  hasAppliedMigration,
  isLexiconState,
  markMigrationApplied,
} from '../utils/persistence';
import { appDataRepository } from '../utils/dataRepository';

interface UseLexiconStateOptions {
  defaultProducts?: string[];
}

interface UseLexiconStateReturn {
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
  replaceState: (nextState: LexiconState) => void;
}

/**
 * Main hook for lexicon state management
 */
export const useLexiconState = (
  options?: UseLexiconStateOptions
): UseLexiconStateReturn => {
  const presetMigrationId = 'aluminum-jacketing-lexicon-seed';
  const insulationPresetMigrationId = 'insulation-lexicon-enrichment-v1';
  const shouldSeedPreset = !hasAppliedMigration(presetMigrationId);
  const shouldSeedInsulationPreset = !hasAppliedMigration(insulationPresetMigrationId);
  const initialState = (() => {
    const persistedState = appDataRepository.loadLexicon();
    if (persistedState && isLexiconState(persistedState)) {
      let nextState = hydrateLexiconState(persistedState, options?.defaultProducts);

      if (shouldSeedInsulationPreset) {
        nextState = seedProductDefaults(nextState, ['rockwool', 'fiberglass']);
      }

      return nextState;
    }

    return createInitialLexiconState(options?.defaultProducts);
  })();
  const [state, dispatch] = useReducer(lexiconReducer, initialState);

  useEffect(() => {
    appDataRepository.saveLexicon(state);
  }, [state]);

  useEffect(() => {
    if (shouldSeedPreset) {
      markMigrationApplied(presetMigrationId);
    }
    if (shouldSeedInsulationPreset) {
      markMigrationApplied(insulationPresetMigrationId);
    }
  }, [
    insulationPresetMigrationId,
    presetMigrationId,
    shouldSeedInsulationPreset,
    shouldSeedPreset,
  ]);

  // Shared lexicon operations
  const addSharedItem = (
    category: string,
    label: string,
    options?: Partial<LexiconItem>
  ) => {
    dispatch({
      type: 'ADD_ITEM',
      payload: {
        section: 'shared',
        category,
        item: createLexiconItem(label, options),
      },
    });
  };

  const updateSharedItem = (
    category: string,
    itemId: string,
    updates: Partial<LexiconItem>
  ) => {
    dispatch({
      type: 'UPDATE_ITEM',
      payload: {
        section: 'shared',
        category,
        itemId,
        item: updates,
      },
    });
  };

  const deleteSharedItem = (category: string, itemId: string) => {
    dispatch({
      type: 'DELETE_ITEM',
      payload: {
        section: 'shared',
        category,
        itemId,
      },
    });
  };

  const reorderSharedItems = (category: string, itemIds: string[], targetIndex: number) => {
    dispatch({
      type: 'REORDER_ITEMS',
      payload: {
        category,
        itemIds,
        targetIndex,
      },
    });
  };

  // Product lexicon operations
  const addProductItem = (
    product: string,
    category: string,
    label: string,
    options?: Partial<LexiconItem>
  ) => {
    dispatch({
      type: 'ADD_ITEM',
      payload: {
        section: 'products',
        category,
        item: createLexiconItem(label, options),
        product,
      },
    });
  };

  const updateProductItem = (
    product: string,
    category: string,
    itemId: string,
    updates: Partial<LexiconItem>
  ) => {
    dispatch({
      type: 'UPDATE_ITEM',
      payload: {
        section: 'products',
        category,
        itemId,
        item: updates,
        product,
      },
    });
  };

  const deleteProductItem = (product: string, category: string, itemId: string) => {
    dispatch({
      type: 'DELETE_ITEM',
      payload: {
        section: 'products',
        category,
        itemId,
        product,
      },
    });
  };

  const reorderProductItems = (
    product: string,
    category: string,
    itemIds: string[],
    targetIndex: number
  ) => {
    dispatch({
      type: 'REORDER_ITEMS',
      payload: {
        category,
        itemIds,
        targetIndex,
        product,
      },
    });
  };

  // Product management operations
  const addProduct = (productName: string) => {
    dispatch({
      type: 'ADD_PRODUCT',
      payload: {
        productName,
        lexicon: createDefaultProductLexicon(productName),
      },
    });
  };

  const deleteProduct = (productName: string) => {
    dispatch({
      type: 'DELETE_PRODUCT',
      payload: {
        productName,
      },
    });
  };

  const renameProduct = (oldProductName: string, newProductName: string) => {
    dispatch({
      type: 'RENAME_PRODUCT',
      payload: {
        oldProductName,
        newProductName,
      },
    });
  };

  // Query methods
  const getSharedCategory = (category: string): LexiconItem[] => {
    const sharedLex = state.shared;
    return sharedLex[category as keyof typeof sharedLex] || [];
  };

  const getProductCategory = (product: string, category: string): LexiconItem[] => {
    if (!(product in state.products)) {
      return [];
    }
    const productLex = state.products[product];
    return productLex[category as keyof typeof productLex] || [];
  };

  const hasProduct = (product: string): boolean => {
    return product in state.products;
  };

  const getAllProducts = (): string[] => {
    return Object.keys(state.products);
  };

  const replaceState = (nextState: LexiconState) => {
    dispatch({
      type: 'REPLACE_STATE',
      payload: {
        state: nextState,
      },
    });
  };

  return {
    state,
    // Shared methods
    addSharedItem,
    updateSharedItem,
    deleteSharedItem,
    reorderSharedItems,
    // Product methods
    addProductItem,
    updateProductItem,
    deleteProductItem,
    reorderProductItems,
    // Product management
    addProduct,
    deleteProduct,
    renameProduct,
    // Query methods
    getSharedCategory,
    getProductCategory,
    hasProduct,
    getAllProducts,
    replaceState,
  };
};
