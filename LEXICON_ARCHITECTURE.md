# Lexicon State Architecture

## Overview

A modular, extensible state management system for a keyword scoring app with shared and product-specific lexicons.

**Key Features:**
- ✅ Shared lexicon across all products (intent, standards, applications, specs)
- ✅ Product-specific lexicons (for rockwool, fiberglass, etc.)
- ✅ Fully editable in React state - no backend storage
- ✅ Modular and easy to extend for new products
- ✅ TypeScript types for type safety
- ✅ Context API support for global state
- ✅ Custom hooks for local state

---

## Architecture

### File Structure

```
src/
├── types/
│   └── lexicon.ts                 # Type definitions
├── utils/
│   ├── lexiconFactory.ts          # Factory functions
│   └── lexiconReducer.ts          # State reducer logic
├── hooks/
│   └── useLexiconState.ts         # Main React hook
├── context/
│   └── LexiconContext.tsx         # Context provider
└── components/
    ├── LexiconEditor.tsx          # Example editor component
    ├── LexiconViewer.tsx          # Example viewer component
    └── App.tsx                    # App setup examples
```

### Type Definitions

```typescript
// Core structures
interface LexiconItem {
  id: string;
  label: string;
  description?: string;
  score?: number;
  metadata?: Record<string, unknown>;
}

// Shared across all products
interface SharedLexicon {
  intent: LexiconItem[];
  standards: LexiconItem[];
  applications: LexiconItem[];
  specs: LexiconItem[];
}

// Per product
interface ProductLexicon {
  core: LexiconItem[];
  standards: LexiconItem[];
  applications: LexiconItem[];
  specs: LexiconItem[];
}

// Complete state
interface LexiconState {
  shared: SharedLexicon;
  products: {
    [productName: string]: ProductLexicon;
  };
}
```

---

## Usage

### Method 1: Using Context (Recommended for Global State)

Wrap your app with the `LexiconProvider`:

```typescript
import { LexiconProvider } from './context/LexiconContext';
import { LexiconEditor } from './components/LexiconEditor';

function App() {
  return (
    <LexiconProvider defaultProducts={['rockwool', 'fiberglass']}>
      <LexiconEditor />
    </LexiconProvider>
  );
}
```

Then use the `useLexicon` hook in any component:

```typescript
import { useLexicon } from '../context/LexiconContext';

function MyComponent() {
  const {
    state,
    addSharedItem,
    getSharedCategory,
    getAllProducts,
  } = useLexicon();

  return (
    <div>
      {/* Your component code */}
    </div>
  );
}
```

### Method 2: Using Hook Directly

For isolated components, use `useLexiconState` without a provider:

```typescript
import { useLexiconState } from '../hooks/useLexiconState';

function LocalComponent() {
  const {
    state,
    addSharedItem,
    addProductItem,
  } = useLexiconState({
    defaultProducts: ['rockwool', 'fiberglass'],
  });

  return (
    <div>
      {/* Your component code */}
    </div>
  );
}
```

---

## API Reference

### Hook Return Type: `UseLexiconStateReturn`

#### Shared Lexicon Operations

```typescript
// Add item to shared lexicon
addSharedItem(
  category: string,     // 'intent' | 'standards' | 'applications' | 'specs'
  label: string,
  options?: Partial<LexiconItem>
): void

// Update item in shared lexicon
updateSharedItem(
  category: string,
  itemId: string,
  updates: Partial<LexiconItem>
): void

// Delete item from shared lexicon
deleteSharedItem(category: string, itemId: string): void
```

#### Product Lexicon Operations

```typescript
// Add item to product lexicon
addProductItem(
  product: string,      // 'rockwool' | 'fiberglass' | etc.
  category: string,     // 'core' | 'standards' | 'applications' | 'specs'
  label: string,
  options?: Partial<LexiconItem>
): void

// Update item in product lexicon
updateProductItem(
  product: string,
  category: string,
  itemId: string,
  updates: Partial<LexiconItem>
): void

// Delete item from product lexicon
deleteProductItem(product: string, category: string, itemId: string): void
```

#### Product Management

```typescript
// Add a new product (e.g., 'aluminum', 'rubber_foam')
addProduct(productName: string): void

// Delete a product
deleteProduct(productName: string): void
```

#### Query Operations

```typescript
// Get all items in a shared category
getSharedCategory(category: string): LexiconItem[]

// Get all items in a product category
getProductCategory(product: string, category: string): LexiconItem[]

// Check if product exists
hasProduct(product: string): boolean

// Get list of all products
getAllProducts(): string[]
```

---

## Common Patterns

### Adding a Shared Intent Item

```typescript
const { addSharedItem } = useLexicon();

addSharedItem('intent', 'thermal_insulation', {
  description: 'Related to heat transfer reduction',
  score: 8.5,
});
```

### Adding a Product-Specific Standard

```typescript
const { addProductItem } = useLexicon();

addProductItem(
  'rockwool',
  'standards',
  'EN 13162',
  {
    description: 'European insulation standard',
    score: 9.2,
  }
);
```

### Updating Item Score

```typescript
const { updateSharedItem } = useLexicon();

updateSharedItem('intent', 'item_id_123', { score: 7.5 });
```

### Adding a New Product (e.g., Aluminum)

```typescript
const { addProduct } = useLexicon();

addProduct('aluminum');
```

### Iterating Over All Products and Their Items

```typescript
const { state, getAllProducts } = useLexicon();

getAllProducts().forEach((product) => {
  const coreItems = state.products[product].core;
  console.log(`${product} has ${coreItems.length} core items`);
});
```

---

## Extending for New Products

The architecture is designed to be easily extensible:

### 1. Default Products

Add new default products when initializing:

```typescript
<LexiconProvider defaultProducts={['rockwool', 'fiberglass', 'aluminum', 'rubber_foam']}>
  <App />
</LexiconProvider>
```

### 2. Dynamic Product Addition

Add products at runtime:

```typescript
const { addProduct } = useLexicon();

// Add new product dynamically
addProduct('polystyrene');
addProduct('polyurethane');
```

### 3. Pre-populated Product Lexicons

Create factory functions for specific products:

```typescript
// In lexiconFactory.ts

export const createRockwoolLexicon = (): ProductLexicon => ({
  core: [
    createLexiconItem('High Temperature Insulation'),
    createLexiconItem('Fire Resistance'),
  ],
  standards: [
    createLexiconItem('EN 13162'),
  ],
  applications: [
    createLexiconItem('Industrial Furnaces'),
  ],
  specs: [
    createLexiconItem('Melting Point: 1000°C'),
  ],
});

export const createFiberglassLexicon = (): ProductLexicon => {
  // Similar structure
};
```

Then use when adding products:

```typescript
const { addProduct } = useLexicon();

// Can be called immediately or on-demand
addProduct('rockwool');
// Or with pre-populated data:
// dispatch({ type: 'ADD_PRODUCT', payload: { productName: 'rockwool', lexicon: createRockwoolLexicon() } })
```

---

## State Shape Example

```json
{
  "shared": {
    "intent": [
      {
        "id": "item_1234567890_abc123",
        "label": "thermal_insulation",
        "description": "Related to heat transfer",
        "score": 8.5,
        "metadata": {}
      }
    ],
    "standards": [],
    "applications": [],
    "specs": []
  },
  "products": {
    "rockwool": {
      "core": [
        {
          "id": "item_1234567890_def456",
          "label": "Fire Resistant",
          "description": "Resistant to high temperatures",
          "score": 9.2
        }
      ],
      "standards": [
        {
          "id": "item_1234567890_ghi789",
          "label": "EN 13162",
          "score": 9.0
        }
      ],
      "applications": [],
      "specs": []
    },
    "fiberglass": {
      "core": [],
      "standards": [],
      "applications": [],
      "specs": []
    }
  }
}
```

---

## Performance Considerations

- State updates trigger re-renders of components using the context/hook
- Items are identified by unique IDs for efficient updates
- Reducer uses immutable patterns for React optimization
- Consider memoization for components rendering large lists:

```typescript
import { useMemo } from 'react';

function LexiconList({ product, category }) {
  const { getProductCategory } = useLexicon();
  
  const items = useMemo(
    () => getProductCategory(product, category),
    [product, category]
  );

  return (
    <ul>
      {items.map(item => <li key={item.id}>{item.label}</li>)}
    </ul>
  );
}
```

---

## Future Enhancements

Ready for implementation when needed:

1. **Persistence**
   - Save state to localStorage
   - Sync with backend
   - Implement undo/redo

2. **Validation**
   - Schema validation for items
   - Duplicate detection
   - Score range validation

3. **Search & Filtering**
   - Full-text search across items
   - Filter by score range
   - Multi-product search

4. **Scoring Engine**
   - Keyword matching
   - Score aggregation
   - Analytics

5. **Bulk Operations**
   - Import/export lexicons
   - Batch updates
   - Version control
