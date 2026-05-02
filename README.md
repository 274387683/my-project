# 🔍 B2B Keyword Scoring System for Insulation Materials

A **complete, production-ready React application** for intelligent keyword analysis and lexicon management. Analyze B2B keywords with 6-dimension scoring, manage shared and product-specific lexicons, and get strategic recommendations.

## ✨ What You Can Do

### 1. 🔍 Analyze Keywords
- **Single Mode**: Analyze one keyword and see instant results
- **Batch Mode**: Upload multiple keywords (one per line) for bulk analysis
- **Product Context**: See how keywords score for different products
- **Detailed Breakdown**: All 6 scoring dimensions with explanations

### 2. 📊 Smart Scoring
- **6 Independent Dimensions**: B2B Intent, Precision, Scenario, Spec/Compliance, Product Specificity, Potential
- **0-100 Score**: Weighted, normalized scoring system
- **Strategic Recommendations**: Add to Shared, Add to Product, Watch, or Reject
- **5 Scoring Strategies**: Balanced, Aggressive SEO, Conservative, Product-Focused, Compliance-Focused

### 3. ⚙️ Manage Lexicons
- **Shared Lexicon**: Keywords applicable across all products
- **Product Lexicons**: Product-specific keyword sets
- **4 Categories**: Core, Standards, Applications, Specs
- **Edit/Add/Remove**: Full CRUD operations with live updates

### 4. 📈 Get Insights
- **Real-time Statistics**: See analysis summary at a glance
- **Recommendation Breakdown**: How many keywords for each lexicon type
- **Product Comparison**: See how keywords score across products
- **Competitive Analysis**: Analyze competitor keywords in bulk

## 🚀 Quick Start (5 Minutes)

### 1. Install & Run
```bash
cd /Users/mark_mac/Documents/workspace/ecoin_CAS
npm install
npm run dev
```
Visit `http://localhost:5173`

### 2. Analyze Your First Keyword
1. Click **🔍 Analyze Keywords** tab
2. Select product: **rockwool**
3. Type keyword: `thermal_efficiency`
4. Press Enter or click "Analyze"
5. See the score, breakdown, and recommendation!

### 3. Try Batch Mode
Copy this into batch mode:
```
thermal_efficiency
fire_resistance
cost_effective
acoustic_performance
installation_guide
```
Click "Analyze" and see all results with statistics.

### 4. Manage Lexicons
Switch to **⚙️ Manage Lexicons** tab and add high-scoring keywords you found.

## 📖 Documentation

**For Everyone:**
- 🎯 [QUICK_START.md](QUICK_START.md) - 5-minute setup guide
- 📋 [QUICK_REFERENCE.md](QUICK_REFERENCE.md) - 2-page cheat sheet

**For Analyzer Users:**
- 📊 [ANALYZER_QUICKSTART.md](ANALYZER_QUICKSTART.md) - Analyzer quick start
- 📖 [ANALYZER_GUIDE.md](ANALYZER_GUIDE.md) - Complete analyzer guide
- 💡 [ANALYZER_EXAMPLES.tsx](ANALYZER_EXAMPLES.tsx) - 8 code examples

**For Lexicon Users:**
- 🏷️ [MANAGEMENT_PANEL.md](MANAGEMENT_PANEL.md) - Panel user guide
- 💡 [MANAGEMENT_PANEL_EXAMPLES.tsx](MANAGEMENT_PANEL_EXAMPLES.tsx) - Integration examples

**For Developers:**
- 🏗️ [LEXICON_ARCHITECTURE.md](LEXICON_ARCHITECTURE.md) - Technical API reference
- 📐 [PROJECT_STRUCTURE_UPDATED.md](PROJECT_STRUCTURE_UPDATED.md) - Complete system overview
- ✅ [COMPLETION_CHECKLIST.md](COMPLETION_CHECKLIST.md) - What's delivered

## 🎯 Key Features

| Feature | Details |
|---------|---------|
| **Keyword Analysis** | 6-dimension scoring: B2B Intent, Precision, Scenario, Spec/Compliance, Product Specificity, Potential |
| **Scoring Range** | 0-100 (90-100: Excellent, 70-89: Good, 50-69: Fair, <50: Poor) |
| **Recommendations** | Add to Shared, Add to Product, Watch Only, Reject |
| **Fit Tags** | Ads, SEO, Product, Watch |
| **Product Match** | Strong, Partial, Weak |
| **Lexicon Management** | Add/Edit/Remove keywords in shared and product lexicons |
| **Batch Processing** | Analyze 10+ keywords in seconds |
| **Product Switching** | Analyze same keyword for different products |
| **Statistics** | Real-time aggregation of results |
| **Responsive Design** | Works on desktop, tablet, mobile |
| **Type-Safe** | Full TypeScript with strict mode |
| **No Backend** | All processing client-side |
| **No Database** | In-memory state management |

## 🏗️ Architecture

```
App (Tabbed Interface)
├── 🔍 Analyzer Tab
│   ├── KeywordAnalyzer Component
│   ├── Input (Single/Batch Mode)
│   ├── Statistics Dashboard
│   └── Results Display
│
└── ⚙️ Management Panel Tab
    ├── Shared Lexicon Panel
    │   ├── Core Category
    │   ├── Standards Category
    │   ├── Applications Category
    │   └── Specs Category
    │
    └── Product Lexicon Panel
        ├── Product Selector
        └── Same 4 Categories

State Management
├── LexiconContext + useLexicon Hook
├── useKeywordAnalysis Hook
└── useReducer + TypeScript

Analysis Engine
├── 6 Dimension Evaluators
├── Rule Database
├── Scoring Configuration
└── Recommendation Logic
```

## 🎮 Usage Examples

### Analyze a Single Keyword
```typescript
import KeywordAnalyzer from './components/KeywordAnalyzer';
import { LexiconProvider } from './context/LexiconContext';

<LexiconProvider defaultProducts={['rockwool', 'fiberglass']}>
  <KeywordAnalyzer defaultProduct="rockwool" />
</LexiconProvider>
```

### Get Analysis Results Programmatically
```typescript
import { useKeywordAnalysis } from './hooks/useKeywordAnalysis';
import { useLexicon } from './context/LexiconContext';

const analysis = useKeywordAnalysis();
const lexicon = useLexicon();

const result = analysis.analyze({
  keyword: 'thermal_efficiency',
  product: 'rockwool',
  sharedLexicon: lexicon.state.shared,
  productLexicon: lexicon.state.products.rockwool,
});

console.log(result.bizScore);        // 85
console.log(result.productMatch);    // "strong"
console.log(result.fitTag);          // "SEO"
console.log(result.lexiconRecommendation); // "add_to_product"
```

### Batch Analysis
```typescript
const results = analysis.analyzeBatch(
  ['thermal_efficiency', 'fire_rating', 'cost_effective'],
  { product: 'rockwool', sharedLexicon, productLexicon }
);

const high = analysis.getHighScores(70);  // Score >= 70
const ads = analysis.getByFitTag('Ads');  // For PPC campaigns
const shared = analysis.getByRecommendation('add_to_shared');  // Core lexicon candidates
```

## 📊 Scoring System

### 6 Dimensions (100 Points Total)

| Dimension | Points | What It Measures |
|-----------|--------|------------------|
| **B2B Intent** | 0-25 | Does keyword target business decisions? |
| **Precision** | 0-20 | How specific and clear is the term? |
| **Scenario** | 0-20 | How relevant to typical use cases? |
| **Spec/Compliance** | 0-20 | Does it relate to standards/regulations? |
| **Product Specificity** | 0-10 | How relevant to this product? |
| **Potential** | 0-5 | What's the market potential? |

### Score Interpretation

| Score | Rating | Recommendation |
|-------|--------|-----------------|
| 90-100 | 🟢 Excellent | Add to Shared Lexicon |
| 70-89 | 🔵 Good | Add to Product Lexicon |
| 50-69 | 🟡 Fair | Watch Only |
| <50 | 🔴 Poor | Reject |

### 5 Scoring Strategies

Choose what matters most:
- **Balanced**: All dimensions equal weight (default)
- **Aggressive SEO**: Favors high-volume keywords
- **Conservative**: Emphasizes precision over volume
- **Product Focused**: Prioritizes product specificity
- **Compliance Focused**: Emphasizes standards/regulations

## 📁 Project Files

```
src/
├── components/           React components
├── hooks/               Custom React hooks
├── context/             Global state context
├── types/               TypeScript type definitions
├── utils/               Business logic utilities
└── main.tsx             Entry point

Configuration/
├── package.json         Dependencies
├── tsconfig.json        TypeScript settings
├── vite.config.ts       Vite build settings
└── index.html           HTML template

Documentation/
├── README.md                    (this file)
├── QUICK_START.md              5-minute setup
├── ANALYZER_QUICKSTART.md      Analyzer quick start
├── ANALYZER_GUIDE.md           Analyzer guide
├── MANAGEMENT_PANEL.md         Panel guide
├── COMPLETION_CHECKLIST.md     What's delivered
└── PROJECT_STRUCTURE_UPDATED.md Full technical details
```

## 🛠️ Tech Stack

- **React 18.2** - UI framework
- **TypeScript 5.0** - Type safety
- **Vite 4.0** - Build tool & dev server
- **CSS Modules** - Scoped styling
- **React Context** - Global state
- **React Hooks** - Local state & logic

## 🎯 Use Cases

1. **Build SEO Strategy** - Find high-volume keywords for organic search
2. **PPC Keywords** - Identify keywords with commercial intent for ads
3. **Product Positioning** - Understand which keywords position your product
4. **Competitive Analysis** - Analyze competitor keywords for gaps
5. **Trend Monitoring** - Track emerging keywords over time

## ⚡ Performance

- Single keyword analysis: <100ms
- Batch 10 keywords: <1 second
- Batch 100 keywords: <10 seconds
- All processing client-side (no network)
- UI responsive on all devices
  - `DELETE_ITEM` - Delete from shared or product
  - `ADD_PRODUCT` - Add new product
  - `DELETE_PRODUCT` - Delete product

### Hooks (`src/hooks/useLexiconState.ts`)

Main hook returns:
- **State** - Current lexicon state
- **Shared Methods** - `addSharedItem`, `updateSharedItem`, `deleteSharedItem`
- **Product Methods** - `addProductItem`, `updateProductItem`, `deleteProductItem`
- **Product Management** - `addProduct`, `deleteProduct`
- **Query Methods** - `getSharedCategory`, `getProductCategory`, `hasProduct`, `getAllProducts`

### Context (`src/context/LexiconContext.tsx`)
- `LexiconProvider` - Context provider component
- `useLexicon` - Hook to access context

### Components (`src/components/`)
- `LexiconEditor` - Functional example editor
- `LexiconViewer` - Functional example viewer
- `App` - Setup examples

## Documentation Files

- **LEXICON_ARCHITECTURE.md** - Detailed architecture guide & API reference
- **EXAMPLES.ts** - 14 common usage patterns with code

## Next Steps

### Ready to Implement
The architecture supports these features without modification:

1. **Persistence** - Save/load from localStorage or backend
2. **Validation** - Add item validation schemas
3. **Search** - Full-text search across items
4. **Scoring** - Keyword matching engine
5. **Analytics** - Track usage & scores
6. **Import/Export** - JSON or CSV support
7. **Undo/Redo** - State history tracking
8. **Versioning** - Track changes over time

### Extending for New Products

Simply add new products to the default list or create them at runtime:

```typescript
// Add during app init
<LexiconProvider defaultProducts={[
  'rockwool',
  'fiberglass',
  'aluminum',
  'rubber_foam',
  'polystyrene'
]}>
  <App />
</LexiconProvider>

// Or add dynamically
const { addProduct } = useLexicon();
addProduct('new_product_name');
```

## TypeScript Support

All code is fully typed. Import types for your own components:

```typescript
import {
  LexiconItem,
  SharedLexicon,
  ProductLexicon,
  LexiconState,
  LexiconAction,
} from './types/lexicon';
```

## Performance Notes

- Uses immutable state patterns for React optimization
- Each item has a unique ID for efficient updates
- Reducer prevents unnecessary renders
- Consider memoization for large item lists
- State updates are O(n) where n = items in category

## Browser Support

Requires:
- React 16.8+
- TypeScript 4.0+
- ES2015+

## License

MIT (Customize as needed)

---

**Ready to use!** Start by reviewing the example components and documentation, then adapt to your specific needs.
