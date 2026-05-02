/**
 * Lexicon State Reducer
 * Handles all state transitions for the lexicon
 */

import { LexiconState, LexiconAction } from '../types/lexicon';
import {
  createEmptyProductLexicon,
  createEmptySharedLexicon,
  productExists,
} from './lexiconFactory';

export const lexiconReducer = (
  state: LexiconState,
  action: LexiconAction
): LexiconState => {
  switch (action.type) {
    case 'ADD_ITEM': {
      const { section, category, item, product } = action.payload;

      if (product) {
        // Add to product lexicon
        if (!productExists(state, product)) {
          console.warn(`Product "${product}" does not exist`);
          return state;
        }

        const productLexicon = state.products[product];
        if (!(category in productLexicon)) {
          console.warn(`Category "${category}" not found in product lexicon`);
          return state;
        }

        return {
          ...state,
          products: {
            ...state.products,
            [product]: {
              ...productLexicon,
              [category]: [...productLexicon[category as keyof typeof productLexicon], item],
            },
          },
        };
      } else {
        // Add to shared lexicon
        const sharedLexicon = state.shared;
        if (!(category in sharedLexicon)) {
          console.warn(`Category "${category}" not found in shared lexicon`);
          return state;
        }

        return {
          ...state,
          shared: {
            ...sharedLexicon,
            [category]: [
              ...sharedLexicon[category as keyof typeof sharedLexicon],
              item,
            ],
          },
        };
      }
    }

    case 'UPDATE_ITEM': {
      const { section, category, itemId, item: updatedItem, product } = action.payload;

      if (product) {
        // Update product lexicon item
        if (!productExists(state, product)) {
          console.warn(`Product "${product}" does not exist`);
          return state;
        }

        const productLexicon = state.products[product];
        if (!(category in productLexicon)) {
          console.warn(`Category "${category}" not found in product lexicon`);
          return state;
        }

        const categoryKey = category as keyof typeof productLexicon;
        return {
          ...state,
          products: {
            ...state.products,
            [product]: {
              ...productLexicon,
              [categoryKey]: productLexicon[categoryKey].map((item) =>
                item.id === itemId ? { ...item, ...updatedItem } : item
              ),
            },
          },
        };
      } else {
        // Update shared lexicon item
        const sharedLexicon = state.shared;
        if (!(category in sharedLexicon)) {
          console.warn(`Category "${category}" not found in shared lexicon`);
          return state;
        }

        const categoryKey = category as keyof typeof sharedLexicon;
        return {
          ...state,
          shared: {
            ...sharedLexicon,
            [categoryKey]: sharedLexicon[categoryKey].map((item) =>
              item.id === itemId ? { ...item, ...updatedItem } : item
            ),
          },
        };
      }
    }

    case 'DELETE_ITEM': {
      const { section, category, itemId, product } = action.payload;

      if (product) {
        // Delete from product lexicon
        if (!productExists(state, product)) {
          console.warn(`Product "${product}" does not exist`);
          return state;
        }

        const productLexicon = state.products[product];
        if (!(category in productLexicon)) {
          console.warn(`Category "${category}" not found in product lexicon`);
          return state;
        }

        const categoryKey = category as keyof typeof productLexicon;
        return {
          ...state,
          products: {
            ...state.products,
            [product]: {
              ...productLexicon,
              [categoryKey]: productLexicon[categoryKey].filter(
                (item) => item.id !== itemId
              ),
            },
          },
        };
      } else {
        // Delete from shared lexicon
        const sharedLexicon = state.shared;
        if (!(category in sharedLexicon)) {
          console.warn(`Category "${category}" not found in shared lexicon`);
          return state;
        }

        const categoryKey = category as keyof typeof sharedLexicon;
        return {
          ...state,
          shared: {
            ...sharedLexicon,
            [categoryKey]: sharedLexicon[categoryKey].filter(
              (item) => item.id !== itemId
            ),
          },
        };
      }
    }

    case 'ADD_PRODUCT': {
      const { productName, lexicon } = action.payload;

      if (productExists(state, productName)) {
        console.warn(`Product "${productName}" already exists`);
        return state;
      }

      return {
        ...state,
        products: {
          ...state.products,
          [productName]: lexicon || createEmptyProductLexicon(),
        },
      };
    }

    case 'DELETE_PRODUCT': {
      const { productName } = action.payload;

      if (!productExists(state, productName)) {
        console.warn(`Product "${productName}" does not exist`);
        return state;
      }

      const { [productName]: _, ...remainingProducts } = state.products;
      return {
        ...state,
        products: remainingProducts,
      };
    }

    case 'RENAME_PRODUCT': {
      const { oldProductName, newProductName } = action.payload;

      if (!productExists(state, oldProductName) || oldProductName === newProductName) {
        return state;
      }

      if (productExists(state, newProductName)) {
        console.warn(`Product "${newProductName}" already exists`);
        return state;
      }

      const { [oldProductName]: currentProduct, ...remainingProducts } = state.products;
      return {
        ...state,
        products: {
          ...remainingProducts,
          [newProductName]: currentProduct,
        },
      };
    }

    case 'REPLACE_STATE': {
      return action.payload.state;
    }

    case 'REORDER_ITEMS': {
      const { category, itemIds, targetIndex, product } = action.payload;
      const moveSet = new Set(itemIds);

      if (product) {
        if (!productExists(state, product)) {
          console.warn(`Product "${product}" does not exist`);
          return state;
        }

        const productLexicon = state.products[product];
        if (!(category in productLexicon)) {
          console.warn(`Category "${category}" not found in product lexicon`);
          return state;
        }

        const categoryKey = category as keyof typeof productLexicon;
        const currentItems = productLexicon[categoryKey];
        const movingItems = currentItems.filter((item) => moveSet.has(item.id));
        const remainingItems = currentItems.filter((item) => !moveSet.has(item.id));
        const safeIndex = Math.max(0, Math.min(targetIndex, remainingItems.length));
        const nextItems = [
          ...remainingItems.slice(0, safeIndex),
          ...movingItems,
          ...remainingItems.slice(safeIndex),
        ];

        return {
          ...state,
          products: {
            ...state.products,
            [product]: {
              ...productLexicon,
              [categoryKey]: nextItems,
            },
          },
        };
      }

      const sharedLexicon = state.shared;
      if (!(category in sharedLexicon)) {
        console.warn(`Category "${category}" not found in shared lexicon`);
        return state;
      }

      const categoryKey = category as keyof typeof sharedLexicon;
      const currentItems = sharedLexicon[categoryKey];
      const movingItems = currentItems.filter((item) => moveSet.has(item.id));
      const remainingItems = currentItems.filter((item) => !moveSet.has(item.id));
      const safeIndex = Math.max(0, Math.min(targetIndex, remainingItems.length));
      const nextItems = [
        ...remainingItems.slice(0, safeIndex),
        ...movingItems,
        ...remainingItems.slice(safeIndex),
      ];

      return {
        ...state,
        shared: {
          ...sharedLexicon,
          [categoryKey]: nextItems,
        },
      };
    }

    default:
      return state;
  }
};
