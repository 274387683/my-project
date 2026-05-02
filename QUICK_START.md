# Quick Start Guide

## 📦 What You've Got

A complete, production-ready lexicon state architecture for a keyword scoring app with:

- **Shared Lexicon**: Global keywords (intent, standards, applications, specs)
- **Product Lexicons**: Per-product keywords (rockwool, fiberglass, with templating for more)
- **React Hooks & Context**: State management with no backend required
- **TypeScript**: Fully typed for safety
- **Example Components**: Working UI examples

---

## 🚀 5-Minute Setup

### 1. Install Dependencies
```bash
cd ecoin_CAS
npm install
```

### 2. Run the Example
```bash
npm run dev
```

The example app will start with:
- Lexicon Editor (working UI to add/edit/delete)
- Lexicon Viewer (read-only overview)
- Live state preview

### 3. Try the Example

1. Open http://localhost:5173
2. Add items to Shared or Product lexicons
3. Watch the state update in real-time
4. Try different categories

---

## 💡 Common Tasks

### Add a Keyword to Shared Lexicon

```typescript
import { useLexicon } from './context/LexiconContext';

export function MyComponent() {
  const { addSharedItem } = useLexicon();

  return (
    <button onClick={() => 
      addSharedItem('intent', 'thermal_insulation', { 
        score: 8.5,
        description: 'Keywords about thermal properties'
      })
    }>
      Add Keyword
    </button>
  );
}
```

### Add a Product-Specific Keyword

```typescript
const { addProductItem } = useLexicon();

addProductItem(
  'rockwool',
  'core', 
  'Fire Resistant Mineral',
  { score: 9.2 }
);
```

### Query All Keywords in a Category

```typescript
const { getSharedCategory } = useLexicon();

const allIntents = getSharedCategory('intent');
console.log(`Found ${allIntents.length} intent keywords`);
```

### Add a New Product

```typescript
const { addProduct } = useLexicon();

addProduct('aluminum');
addProduct('rubber_foam');
addProduct('polystyrene');
```

---

## 📚 Documentation Files

| File | Purpose |
|------|---------|
| **README.md** | High-level overview & setup |
| **LEXICON_ARCHITECTURE.md** | Detailed API reference & patterns |
| **PROJECT_STRUCTURE.md** | File organization & data flow |
| **EXAMPLES.ts** | 14 ready-to-use code examples |

---

## 🏗️ Architecture Overview

```
Your Component
      ↓
   useLexicon() Hook
      ↓
   ┌─────────────────────────┐
   │  LexiconContext.tsx     │
   │  (Global state layer)   │
   └─────────────────────────┘
      ↓
   ┌─────────────────────────┐
   │  useLexiconState.ts     │
   │  (State & operations)   │
   └─────────────────────────┘
      ↓
   ┌─────────────────────────┐
   │  lexiconReducer.ts      │
   │  (State updates)        │
   └─────────────────────────┘
      ↓
   ┌─────────────────────────┐
   │  React useState         │
   │  (Immutable state)      │
   └─────────────────────────┘
```

---

## 🔄 Two Ways to Use

### Option 1: Global Context (Recommended)

```typescript
// App.tsx
import { LexiconProvider } from './context/LexiconContext';

export default function App() {
  return (
    <LexiconProvider defaultProducts={['rockwool', 'fiberglass']}>
      <YourApp />
    </LexiconProvider>
  );
}
```

Then use anywhere:
```typescript
const { addSharedItem, getSharedCategory } = useLexicon();
```

### Option 2: Direct Hook

```typescript
function MyComponent() {
  const { addSharedItem, getSharedCategory } = useLexiconState({
    defaultProducts: ['rockwool', 'fiberglass']
  });
  
  // Use locally
}
```

---

## 📊 State Structure

```json
{
  "shared": {
    "intent": [
      {
        "id": "item_1234567890_abc123",
        "label": "thermal_efficiency",
        "description": "Keywords about thermal performance",
        "score": 8.5
      }
    ],
    "standards": [],
    "applications": [],
    "specs": []
  },
  "products": {
    "rockwool": {
      "core": [{ "id": "...", "label": "Mineral Fiber", "score": 9 }],
      "standards": [],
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

## 🛠️ API Quick Reference

### Add Items
```typescript
addSharedItem(category, label, options?)      // Add to shared
addProductItem(product, category, label, options?)  // Add to product
```

### Query Items
```typescript
getSharedCategory(category)                   // Get items from shared
getProductCategory(product, category)         // Get items from product
getAllProducts()                              // List all products
hasProduct(product)                           // Check if product exists
```

### Update Items
```typescript
updateSharedItem(category, itemId, updates)   // Update in shared
updateProductItem(product, category, itemId, updates)  // Update in product
```

### Delete Items
```typescript
deleteSharedItem(category, itemId)            // Delete from shared
deleteProductItem(product, category, itemId)  // Delete from product
```

### Manage Products
```typescript
addProduct(productName)                       // Add new product
deleteProduct(productName)                    // Delete product
```

---

## 🎯 Next Steps

1. **Review the docs**
   - Start with README.md for overview
   - Check LEXICON_ARCHITECTURE.md for API details
   - Look at PROJECT_STRUCTURE.md for file organization

2. **Study the example components**
   - LexiconEditor.tsx - Shows how to add/edit/delete
   - LexiconViewer.tsx - Shows how to display items
   - App.tsx - Shows setup approaches

3. **Try the code examples**
   - Open EXAMPLES.ts
   - Copy-paste patterns you need
   - Adapt them to your app

4. **Start building**
   - Replace example components with your own
   - Add items programmatically
   - Connect to your scoring algorithm

---

## 🚦 Common Patterns

### Bulk Add Keywords

```typescript
const keywords = [
  { label: 'efficiency', score: 9 },
  { label: 'durability', score: 8 },
  { label: 'cost', score: 7 }
];

keywords.forEach(({ label, score }) => {
  addSharedItem('intent', label, { score });
});
```

### Search Keywords

```typescript
function search(category, query) {
  const items = getSharedCategory(category);
  return items.filter(item =>
    item.label.toLowerCase().includes(query.toLowerCase())
  );
}

const results = search('intent', 'thermal');
```

### Filter by Score

```typescript
function getHighScore(category, minScore = 8) {
  const items = getSharedCategory(category);
  return items.filter(item => (item.score ?? 0) >= minScore);
}
```

---

## ❓ Troubleshooting

**"useLexicon must be used within a LexiconProvider"**
- Make sure your component is inside `<LexiconProvider>`
- Or use `useLexiconState` hook directly instead

**Changes not showing up**
- Check browser console for errors
- Verify category name is correct (case-sensitive)
- Make sure product exists before adding to it

**Performance issues**
- For large item lists, use React.memo on list items
- Use useMemo for computed values
- Avoid re-rendering entire state, just read what you need

---

## 📝 Example: Full Component

```typescript
import React from 'react';
import { useLexicon } from '../context/LexiconContext';

export function MyApp() {
  const [category, setCategory] = React.useState('intent');
  const { addSharedItem, getSharedCategory, state } = useLexicon();

  const items = getSharedCategory(category);

  return (
    <div>
      <h1>Lexicon Manager</h1>
      
      <select value={category} onChange={(e) => setCategory(e.target.value)}>
        <option>intent</option>
        <option>standards</option>
        <option>applications</option>
        <option>specs</option>
      </select>

      <button onClick={() => 
        addSharedItem(category, 'New Keyword', { score: 5 })
      }>
        Add Item
      </button>

      <ul>
        {items.map(item => (
          <li key={item.id}>
            {item.label} (Score: {item.score})
          </li>
        ))}
      </ul>
    </div>
  );
}
```

---

## 🎓 Ready to Add Features?

The system is designed for easy extension:

- **Search** - Filter items by label/metadata
- **Validation** - Add item schema validation  
- **Persistence** - Save to localStorage or backend
- **Import/Export** - JSON or CSV support
- **Analytics** - Track keyword usage
- **Versioning** - Track changes over time

All can be added without changing the core architecture!

---

## 📖 Full Documentation

- **Complete Types**: See `src/types/lexicon.ts`
- **All Operations**: See `src/utils/lexiconReducer.ts`
- **API Reference**: See `LEXICON_ARCHITECTURE.md`
- **Code Examples**: See `EXAMPLES.ts`

---

**You're all set!** Start with the example app and build from there. 🚀
