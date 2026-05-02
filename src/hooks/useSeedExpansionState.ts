import { useEffect, useState } from 'react';
import { SeedExpansionState } from '../types/seedExpansion';
import {
  createDefaultSeedExpansionProduct,
  createEmptySeedExpansionProduct,
  createInitialSeedExpansionState,
  hydrateSeedExpansionState,
} from '../utils/seedExpansionFactory';
import { appDataRepository } from '../utils/dataRepository';
import { isSeedExpansionState } from '../utils/persistence';

interface UseSeedExpansionStateOptions {
  defaultProducts?: string[];
}

export const useSeedExpansionState = (options?: UseSeedExpansionStateOptions) => {
  const [state, setState] = useState<SeedExpansionState>(() => {
    const persisted = appDataRepository.loadSeedExpansion();
    if (persisted && isSeedExpansionState(persisted)) {
      return hydrateSeedExpansionState(persisted, options?.defaultProducts);
    }
    return createInitialSeedExpansionState(options?.defaultProducts);
  });

  useEffect(() => {
    appDataRepository.saveSeedExpansion(state);
  }, [state]);

  const updateCategory = (
    product: string,
    category: keyof SeedExpansionState['products'][string],
    values: string[]
  ) => {
    setState((prev) => ({
      products: {
        ...prev.products,
        [product]: {
          ...(prev.products[product] || createEmptySeedExpansionProduct()),
          [category]: values,
        },
      },
    }));
  };

  const addProduct = (product: string) => {
    setState((prev) => {
      if (prev.products[product]) {
        return prev;
      }
      return {
        products: {
          ...prev.products,
          [product]: createDefaultSeedExpansionProduct(product),
        },
      };
    });
  };

  const ensureProductDefaults = (product: string) => {
    setState((prev) => {
      const existing = prev.products[product] || createEmptySeedExpansionProduct();
      const defaults = createDefaultSeedExpansionProduct(product);

      const mergedProduct = {
        seeds: [...new Set([...existing.seeds, ...defaults.seeds])],
        intent: [...new Set([...existing.intent, ...defaults.intent])],
        standards: [...new Set([...existing.standards, ...defaults.standards])],
        applications: [...new Set([...existing.applications, ...defaults.applications])],
        specs: [...new Set([...existing.specs, ...defaults.specs])],
        exclusions: [...new Set([...existing.exclusions, ...defaults.exclusions])],
      };

      const current = prev.products[product];
      if (
        current &&
        current.seeds.length === mergedProduct.seeds.length &&
        current.intent.length === mergedProduct.intent.length &&
        current.standards.length === mergedProduct.standards.length &&
        current.applications.length === mergedProduct.applications.length &&
        current.specs.length === mergedProduct.specs.length &&
        current.exclusions.length === mergedProduct.exclusions.length
      ) {
        return prev;
      }

      return {
        products: {
          ...prev.products,
          [product]: mergedProduct,
        },
      };
    });
  };

  const deleteProduct = (product: string) => {
    setState((prev) => {
      const { [product]: _removed, ...rest } = prev.products;
      return { products: rest };
    });
  };

  const renameProduct = (oldProduct: string, newProduct: string) => {
    setState((prev) => {
      if (!prev.products[oldProduct] || oldProduct === newProduct) {
        return prev;
      }
      const { [oldProduct]: current, ...rest } = prev.products;
      return {
        products: {
          ...rest,
          [newProduct]: current,
        },
      };
    });
  };

  const replaceState = (nextState: SeedExpansionState) => {
    setState(nextState);
  };

  return {
    state,
    updateCategory,
    addProduct,
    ensureProductDefaults,
    deleteProduct,
    renameProduct,
    replaceState,
  };
};
