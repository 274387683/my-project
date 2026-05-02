import { useEffect, useState } from 'react';
import { RuleLexiconState } from '../types/ruleLexicon';
import {
  createDefaultProductRuleLexicon,
  hydrateRuleLexiconState,
  createInitialRuleLexiconState,
} from '../utils/ruleLexiconFactory';
import { appDataRepository } from '../utils/dataRepository';
import {
  hasAppliedMigration,
  isRuleLexiconState,
  markMigrationApplied,
} from '../utils/persistence';

interface UseRuleLexiconStateOptions {
  defaultProducts?: string[];
}

export const useRuleLexiconState = (options?: UseRuleLexiconStateOptions) => {
  const presetMigrationId = 'aluminum-jacketing-rule-lexicon-seed';
  const insulationPresetMigrationId = 'insulation-rule-alias-enrichment-v1';
  const shouldSeedPreset = !hasAppliedMigration(presetMigrationId);
  const shouldSeedInsulationPreset = !hasAppliedMigration(insulationPresetMigrationId);
  const [state, setState] = useState<RuleLexiconState>(() => {
    const persistedState = appDataRepository.loadRuleLexicon();
    if (persistedState && isRuleLexiconState(persistedState)) {
      return hydrateRuleLexiconState(persistedState, options?.defaultProducts);
    }
    return createInitialRuleLexiconState(options?.defaultProducts);
  });

  useEffect(() => {
    appDataRepository.saveRuleLexicon(state);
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

  const updateSharedCategory = (category: keyof RuleLexiconState['shared'], values: string[]) => {
    setState((prev) => ({
      ...prev,
      shared: {
        ...prev.shared,
        [category]: values,
      },
    }));
  };

  const addProduct = (product: string) => {
    setState((prev) => {
      if (prev.products[product]) {
        return prev;
      }

      return {
        ...prev,
        products: {
          ...prev.products,
          [product]: createDefaultProductRuleLexicon(),
        },
      };
    });
  };

  const deleteProduct = (product: string) => {
    setState((prev) => {
      const { [product]: _removed, ...rest } = prev.products;
      return {
        ...prev,
        products: rest,
      };
    });
  };

  const renameProduct = (oldProduct: string, newProduct: string) => {
    setState((prev) => {
      if (!prev.products[oldProduct] || oldProduct === newProduct) {
        return prev;
      }

      const { [oldProduct]: current, ...rest } = prev.products;
      return {
        ...prev,
        products: {
          ...rest,
          [newProduct]: current,
        },
      };
    });
  };

  const replaceState = (nextState: RuleLexiconState) => {
    setState(nextState);
  };

  return {
    state,
    updateSharedCategory,
    addProduct,
    deleteProduct,
    renameProduct,
    replaceState,
  };
};
