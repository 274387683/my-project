# Project Structure

```
ecoin_CAS/
├── src/
│   ├── types/
│   │   └── lexicon.ts                      # Type definitions for all lexicon structures
│   │
│   ├── utils/
│   │   ├── lexiconFactory.ts               # Factory functions for creating lexicons
│   │   └── lexiconReducer.ts               # Reducer function for state updates
│   │
│   ├── hooks/
│   │   └── useLexiconState.ts              # Main custom hook - complete API
│   │
│   ├── context/
│   │   └── LexiconContext.tsx              # React Context provider & hook
│   │
│   ├── components/
│   │   ├── LexiconEditor.tsx               # Example: Editable lexicon editor
│   │   ├── LexiconViewer.tsx               # Example: Read-only lexicon viewer
│   │   └── App.tsx                         # Example app setup
│   │
│   └── main.tsx                            # React entry point
│
├── README.md                               # Main documentation
├── LEXICON_ARCHITECTURE.md                 # Detailed architecture & API guide
├── EXAMPLES.ts                             # 14 common usage patterns
├── PROJECT_STRUCTURE.md                    # This file
│
├── package.json                            # Dependencies configuration
├── tsconfig.json                           # TypeScript configuration
├── index.html                              # HTML entry point
└── .gitignore                              # Git ignore patterns

```

## Key Files Explanation

### Core System Files

| File | Purpose |
|------|---------|
| `types/lexicon.ts` | TypeScript interfaces for all lexicon data structures |
| `utils/lexiconFactory.ts` | Helper functions to create and initialize lexicons |
| `utils/lexiconReducer.ts` | Redux-like reducer handling state transitions |
| `hooks/useLexiconState.ts` | Custom React hook - primary API |
| `context/LexiconContext.tsx` | Context provider for global state management |

### Example Implementation Files

| File | Purpose |
|------|---------|
| `components/LexiconEditor.tsx` | Interactive editor UI with add/edit/delete |
| `components/LexiconViewer.tsx` | Read-only viewer showing lexicon overview |
| `components/App.tsx` | Shows 2 setup methods (Context & Hook) |

## Data Flow

```
┌─────────────────────────────────────────────────────────────┐
│                    React Component                          │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
        ┌────────────────────────────────────────┐
        │    useLexiconState Hook or             │
        │    useLexicon (from Context)           │
        └────────────┬─────────────────────────┬─┘
                     │                         │
    ┌────────────────▼──────┐    ┌────────────▼──────────┐
    │   Reducer Dispatch    │    │   Query Methods       │
    │   (ADD_ITEM, etc)     │    │   (getSharedCategory) │
    └────────────┬──────────┘    └───────────┬───────────┘
                 │                           │
                 └─────────────┬─────────────┘
                               │
                    ┌──────────▼───────────┐
                    │   LexiconState      │
                    │  (React State)      │
                    └─────────────────────┘
                         │
              ┌──────────┼──────────┐
              │                     │
    ┌─────────▼──────────┐  ┌──────▼─────────┐
    │  Shared Lexicon    │  │ Product Lexons │
    │  (Global)          │  │ (rockwool, ..  │
    └────────────────────┘  └────────────────┘
```

## State Tree

```
LexiconState
├── shared (SharedLexicon)
│   ├── intent[] (LexiconItem[])
│   ├── standards[] (LexiconItem[])
│   ├── applications[] (LexiconItem[])
│   └── specs[] (LexiconItem[])
│
└── products (Map<string, ProductLexicon>)
    ├── rockwool (ProductLexicon)
    │   ├── core[] (LexiconItem[])
    │   ├── standards[] (LexiconItem[])
    │   ├── applications[] (LexiconItem[])
    │   └── specs[] (LexiconItem[])
    │
    ├── fiberglass (ProductLexicon)
    │   ├── core[] (LexiconItem[])
    │   ├── standards[] (LexiconItem[])
    │   ├── applications[] (LexiconItem[])
    │   └── specs[] (LexiconItem[])
    │
    └── [other products...] (ProductLexicon)
        └── Same structure...
```

## LexiconItem Structure

```typescript
interface LexiconItem {
  id: string;                           // Unique identifier (auto-generated)
  label: string;                        // Display name
  description?: string;                 // Optional description
  score?: number;                       // Relevance score (0-10+)
  metadata?: Record<string, unknown>;   // For extensibility
}
```

## Usage Patterns

### Pattern 1: Direct Hook (Local State)
```
Component → useLexiconState() → Operations & State
```

### Pattern 2: Context (Global State)
```
App → LexiconProvider
  └─ Component A → useLexicon() → Shared State
  └─ Component B → useLexicon() → Shared State
```

## Extensibility

### Adding New Products

**Method 1: Default initialization**
```typescript
<LexiconProvider defaultProducts={['rockwool', 'fiberglass', 'aluminum']}>
```

**Method 2: Runtime addition**
```typescript
const { addProduct } = useLexicon();
addProduct('new_product');
```

### Adding New Shared Categories

Currently has: `intent`, `standards`, `applications`, `specs`

To add more: Update `SharedLexicon` interface in `types/lexicon.ts`

### Adding New Product Categories

Currently has: `core`, `standards`, `applications`, `specs`

To add more: Update `ProductLexicon` interface in `types/lexicon.ts`

## Performance Characteristics

| Operation | Complexity | Notes |
|-----------|-----------|-------|
| Add item | O(1) | Direct push |
| Update item | O(n) | Linear search then update |
| Delete item | O(n) | Filter operation |
| Get category | O(1) | Direct array access |
| Add product | O(1) | Direct assign |
| Delete product | O(1) | Object destructure |

Where `n` = number of items in a category (typically small)

## Testing Strategy

Key areas to test:

1. **Reducer Logic** - All action types
2. **Hook Operations** - Add, update, delete
3. **Product Management** - Add/delete products
4. **Query Methods** - Get operations
5. **Context Provider** - State propagation
6. **Edge Cases** - Non-existent products/categories

## Future Features (Roadmap)

- [ ] Persistence layer (localStorage/backend)
- [ ] JSON import/export
- [ ] Full-text search
- [ ] Bulk operations
- [ ] Undo/redo history
- [ ] State validation
- [ ] Analytics
- [ ] Duplicate detection
- [ ] Sorting & filtering UI
- [ ] CSV export

---

For detailed API reference, see: [LEXICON_ARCHITECTURE.md](LEXICON_ARCHITECTURE.md)

For code examples, see: [EXAMPLES.ts](EXAMPLES.ts)
