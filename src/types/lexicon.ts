/**
 * Lexicon Type Definitions
 * Core types for managing keyword scoring app lexicons
 */

export type LexiconCategory = string;

export interface LexiconItemMetadata {
  canonicalTitle?: string;
  titlePriority?: number;
  scenarioGroupKey?: string;
  scenarioGroupLabel?: string;
  mappedCoreTerms?: string[];
  mappedScenarioGroups?: string[];
}

export interface LexiconItem {
  id: string;
  label: string;
  description?: string;
  score?: number;
  metadata?: LexiconItemMetadata;
}

export interface LexiconSection {
  [key: string]: LexiconItem[];
}

/**
 * Shared Lexicon: Global keywords applicable across all products
 */
export interface SharedLexicon {
  intent: LexiconItem[];
  standards: LexiconItem[];
  applications: LexiconItem[];
  specs: LexiconItem[];
}

/**
 * Product-specific lexicon with both shared and product-specific categories
 */
export interface ProductLexicon {
  core: LexiconItem[];
  standards: LexiconItem[];
  applications: LexiconItem[];
  specs: LexiconItem[];
}

/**
 * Complete lexicon state for the app
 * Indexed by product name for easy access and extensibility
 */
export interface LexiconState {
  shared: SharedLexicon;
  products: {
    [productName: string]: ProductLexicon;
  };
}

/**
 * Actions for updating lexicon items
 */
export type LexiconAction =
  | {
      type: 'ADD_ITEM';
      payload: {
        section: string;
        category: string;
        item: LexiconItem;
        product?: string; // undefined for shared
      };
    }
  | {
      type: 'UPDATE_ITEM';
      payload: {
        section: string;
        category: string;
        itemId: string;
        item: Partial<LexiconItem>;
        product?: string;
      };
    }
  | {
      type: 'DELETE_ITEM';
      payload: {
        section: string;
        category: string;
        itemId: string;
        product?: string;
      };
    }
  | {
      type: 'ADD_PRODUCT';
      payload: {
        productName: string;
        lexicon?: ProductLexicon;
      };
    }
  | {
      type: 'DELETE_PRODUCT';
      payload: {
        productName: string;
      };
    }
  | {
      type: 'RENAME_PRODUCT';
      payload: {
        oldProductName: string;
        newProductName: string;
      };
    }
  | {
      type: 'REPLACE_STATE';
      payload: {
        state: LexiconState;
      };
    }
  | {
      type: 'REORDER_ITEMS';
      payload: {
        category: string;
        itemIds: string[];
        targetIndex: number;
        product?: string;
      };
    };
