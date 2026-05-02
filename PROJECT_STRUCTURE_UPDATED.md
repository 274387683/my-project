# Complete Project Structure & Integration Guide

## Project Overview

A **B2B keyword scoring system** for insulation materials with:
- **Lexicon Management** - Define shared and product-specific keyword lexicons
- **Keyword Analysis** - AI-powered scoring with 6 dimensions (100 total points)
- **Strategic Insights** - Recommendations for SEO, ads, and product positioning

### Tech Stack
- React 18.2 + TypeScript 5.0 (Type-safe components)
- Vite 4.0 (Build tool)
- CSS Modules (Scoped styling)
- React Context + Custom Hooks (State management)
- Rule-based engine (Modular, tunable)

---

## Directory Structure

```
ecoin_CAS/
├── src/
│   ├── components/
│   │   ├── App.tsx                          ✅ Main app with tabs
│   │   ├── App.module.css                   ✅ Tab navigation styling
│   │   ├── KeywordAnalyzer.tsx              ✅ Main analyzer component
│   │   ├── KeywordAnalyzer.module.css       ✅ Analyzer styling
│   │   ├── KeywordAnalysisResult.tsx        ✅ Result display (score, dimensions, badges)
│   │   ├── KeywordAnalysisResult.module.css ✅ Result styling
│   │   ├── LexiconManagementPanel.tsx       ✅ Lexicon management UI
│   │   ├── LexiconManagementPanel.module.css ✅ Panel styling
│   │   ├── LexiconEditor.tsx                ✅ Example component (testing)
│   │   └── LexiconViewer.tsx                ✅ Example component (read-only)
│   │
│   ├── context/
│   │   └── LexiconContext.tsx               ✅ Global lexicon state provider
│   │
│   ├── hooks/
│   │   ├── useLexiconState.ts               ✅ Lexicon state management hook
│   │   └── useKeywordAnalysis.ts            ✅ Keyword analysis hook
│   │
│   ├── types/
│   │   ├── lexicon.ts                       ✅ Lexicon type definitions
│   │   └── keywordAnalysis.ts               ✅ Analysis type definitions
│   │
│   ├── utils/
│   │   ├── lexiconFactory.ts                ✅ Factory functions for lexicons
│   │   ├── lexiconReducer.ts                ✅ State reducer (Redux-like)
│   │   ├── analysisRules.ts                 ✅ Rule database (keywords, patterns)
│   │   ├── dimensionEvaluators.ts           ✅ 6 scoring functions
│   │   ├── keywordAnalyzer.ts               ✅ Main analysis engine
│   │   └── analysisConfig.ts                ✅ Config + scoring presets
│   │
│   ├── main.tsx                             ✅ Entry point
│   └── index.css                            ✅ Global styles
│
├── index.html                               ✅ HTML template
├── package.json                             ✅ Dependencies
├── tsconfig.json                            ✅ TypeScript config
├── tsconfig.node.json                       ✅ TypeScript for Vite
├── vite.config.ts                           ✅ Vite configuration
│
├── README.md                                ✅ Project overview
├── QUICK_START.md                           ✅ 5-minute getting started
├── QUICK_REFERENCE.md                       ✅ 2-page cheat sheet
├── DELIVERY_SUMMARY.md                      ✅ Feature list
├── LEXICON_ARCHITECTURE.md                  ✅ Technical deep-dive
├── PROJECT_STRUCTURE.md                     ✅ File organization (this file)
├── MANAGEMENT_PANEL.md                      ✅ Panel documentation
├── MANAGEMENT_PANEL_EXAMPLES.tsx            ✅ Panel integration examples
├── MANAGEMENT_PANEL_IMPLEMENTATION.md        ✅ Panel technical details
│
├── ANALYZER_GUIDE.md                        ✅ Analyzer user guide
├── ANALYZER_QUICKSTART.md                   ✅ Analyzer 5-minute start
├── ANALYZER_EXAMPLES.tsx                    ✅ Analyzer code examples
└── .gitignore                               ✅ Git ignore

```

---

## Data Flow Architecture

### 1. **Lexicon State Management**

```
LexiconProvider (Context)
    ↓
    ├─→ .state (Lexicon Data)
    │   ├─→ .shared
    │   │   ├─→ .core
    │   │   ├─→ .standards
    │   │   ├─→ .applications
    │   │   └─→ .specs
    │   └─→ .products
    │       └─→ .rockwool, .fiberglass, etc.
    │
    └─→ useLexicon() Hook
        ├─→ State accessor
        ├─→ Add/Update/Delete operations
        ├─→ Query methods
        └─→ Category management
```

**Key Files:**
- [src/context/LexiconContext.tsx](src/context/LexiconContext.tsx) - Provider
- [src/hooks/useLexiconState.ts](src/hooks/useLexiconState.ts) - State operations
- [src/types/lexicon.ts](src/types/lexicon.ts) - Type definitions
- [src/utils/lexiconFactory.ts](src/utils/lexiconFactory.ts) - Initialization

### 2. **Keyword Analysis Engine**

```
useKeywordAnalysis() Hook
    ↓
    ├─→ analyze(input)
    │   ├─→ Create context
    │   └─→ Run all 6 dimensions
    │
    ├─→ analyzeBatch(keywords, config)
    │   ├─→ Process multiple keywords
    │   └─→ Aggregate results
    │
    └─→ Result Filtering
        ├─→ getHighScores(threshold)
        ├─→ getByFitTag(tag)
        └─→ getByRecommendation(type)

Analysis Engine Flow:
Input (keyword, product, lexicons)
    ↓
[Evaluation Context]
    ├─→ Keyword metadata
    ├─→ Product context
    └─→ Lexicon reference
    ↓
[6 Dimension Evaluators] (Run in parallel)
    ├─→ scoreB2bIntent (0-25 pts)
    ├─→ scorePrecision (0-20 pts)
    ├─→ scoreScenario (0-20 pts)
    ├─→ scoreSpecCompliance (0-20 pts)
    ├─→ scoreProductSpecificity (0-10 pts)
    └─→ scorePotential (0-5 pts)
    ↓
[Aggregation]
    ├─→ Sum dimensions with weights
    ├─→ Calculate 0-100 score
    └─→ Evaluate thresholds
    ↓
[Business Logic]
    ├─→ Determine product match level
    ├─→ Assign fit tags
    ├─→ Generate recommendation
    └─→ Create human-readable reason
    ↓
KeywordAnalysisResult
    ├─→ bizScore (0-100)
    ├─→ dimensionScores (6 items)
    ├─→ productMatch (strong|partial|weak)
    ├─→ fitTag (Ads|SEO|Product|Watch)
    ├─→ lexiconRecommendation (add_to_shared|add_to_product|watch_only|reject)
    └─→ reason (human explanation)
```

**Key Files:**
- [src/hooks/useKeywordAnalysis.ts](src/hooks/useKeywordAnalysis.ts) - Hook interface
- [src/utils/keywordAnalyzer.ts](src/utils/keywordAnalyzer.ts) - Main engine
- [src/utils/dimensionEvaluators.ts](src/utils/dimensionEvaluators.ts) - Scorers
- [src/utils/analysisRules.ts](src/utils/analysisRules.ts) - Rule database
- [src/utils/analysisConfig.ts](src/utils/analysisConfig.ts) - Configuration

### 3. **Component Hierarchy**

```
App.tsx
├─→ LexiconProvider (Context)
    └─→ Tab Navigation
        ├─→ "Analyze Keywords" Tab
        │   └─→ KeywordAnalyzer
        │       ├─→ Input Section (keyword/batch)
        │       ├─→ Statistics Panel
        │       └─→ Results List
        │           └─→ KeywordAnalysisResult[] (one per keyword)
        │               ├─→ ScoreGauge (SVG visualization)
        │               ├─→ ScoreBreakdown
        │               │   └─→ DimensionItem[] (one per dimension)
        │               │       └─→ ProgressBar + rationale
        │               └─→ SummaryItems (badges)
        │
        └─→ "Manage Lexicons" Tab
            └─→ LexiconManagementPanel
                ├─→ SharedLexiconPanel
                │   ├─→ CategoryEditor (Core)
                │   ├─→ CategoryEditor (Standards)
                │   ├─→ CategoryEditor (Applications)
                │   └─→ CategoryEditor (Specs)
                │
                └─→ ProductLexiconPanel
                    └─→ [Product Selection]
                        ├─→ CategoryEditor (Core)
                        ├─→ CategoryEditor (Standards)
                        ├─→ CategoryEditor (Applications)
                        └─→ CategoryEditor (Specs)
```

---

## Integration Points

### 1. **Lexicon → Analysis**

```typescript
// Get lexicons for analysis
const { state: lexicons } = useLexicon();

// Pass to analyzer
const result = analysis.analyze({
  keyword: 'thermal_efficiency',
  product: 'rockwool',
  sharedLexicon: lexicons.shared,
  productLexicon: lexicons.products.rockwool,
});
```

### 2. **Analysis → Lexicon (Update)**

```typescript
// Get high-scoring keywords
const highValue = analysis.getByRecommendation('add_to_shared');

// Add to lexicon
highValue.forEach(result => {
  lexicon.addSharedItemToCategory('core', {
    term: result.keyword,
    relevance: 'high',
    b2bIntent: true,
  });
});
```

### 3. **Tab Navigation**

```typescript
// App.tsx manages active tab
const [activeTab, setActiveTab] = useState<'analyze' | 'manage'>('analyze');

// Switch between components
{activeTab === 'analyze' && <KeywordAnalyzer />}
{activeTab === 'manage' && <LexiconManagementPanel />}
```

---

## File Descriptions

### Components (`src/components/`)

| File | Purpose | Lines | Key Features |
|------|---------|-------|--------------|
| **App.tsx** | Main app entry, tab navigation | 55 | Tabbed UI, context provider, router |
| **App.module.css** | Tab styling | 60 | Tab nav, active state, responsive |
| **KeywordAnalyzer.tsx** | Main analyzer UI | 200+ | Single/batch mode, product selection, stats |
| **KeywordAnalyzer.module.css** | Analyzer styling | 250+ | Form controls, stats grid, results layout |
| **KeywordAnalysisResult.tsx** | Result display component | 280+ | Score gauge, dimension breakdown, badges |
| **KeywordAnalysisResult.module.css** | Result styling | 280+ | Gauge SVG, progress bars, color schemes |
| **LexiconManagementPanel.tsx** | Lexicon management UI | 304 | Shared/product sections, category editor |
| **LexiconManagementPanel.module.css** | Panel styling | 414 | Two-column layout, gradients, animations |
| **LexiconEditor.tsx** | Testing component | 270+ | Add/edit/delete UI (example) |
| **LexiconViewer.tsx** | Read-only viewer | 160+ | Overview display (example) |

### Hooks (`src/hooks/`)

| File | Purpose | Exports |
|------|---------|---------|
| **useLexiconState.ts** | Lexicon management | `useLexiconState()` hook, all lexicon operations |
| **useKeywordAnalysis.ts** | Analysis management | `useKeywordAnalysis()` hook, analyze/batch/filter methods |

### Context (`src/context/`)

| File | Purpose | Exports |
|------|---------|---------|
| **LexiconContext.tsx** | Global state | `LexiconProvider`, `useLexicon()` hook |

### Types (`src/types/`)

| File | Purpose | Key Types |
|------|---------|-----------|
| **lexicon.ts** | Lexicon types | `LexiconItem`, `SharedLexicon`, `ProductLexicon`, `LexiconState` |
| **keywordAnalysis.ts** | Analysis types | `KeywordAnalysisInput`, `KeywordAnalysisResult`, `DimensionScore`, `ScoringConfig` |

### Utils (`src/utils/`)

| File | Purpose | Key Exports | LOC |
|------|---------|-------------|-----|
| **lexiconFactory.ts** | Factory functions | `createEmptySharedLexicon()`, `createInitialLexiconState()`, `generateItemId()` | 100+ |
| **lexiconReducer.ts** | State reducer | `lexiconReducer()`, action types | 120+ |
| **analysisRules.ts** | Rule database | B2B_INTENT_PATTERNS, PRECISION_PATTERNS, SCENARIO_KEYWORDS, etc. | 200+ |
| **dimensionEvaluators.ts** | Scoring functions | `scoreB2bIntent()`, `scorePrecision()`, `scoreScenario()`, etc. | 280+ |
| **keywordAnalyzer.ts** | Main engine | `analyzeKeyword()`, `analyzeKeywords()`, `filterResults()` | 200+ |
| **analysisConfig.ts** | Configuration | `DEFAULT_SCORING_CONFIG`, `STRATEGY_PRESETS`, `ConfigTuning` | 280+ |

---

## Configuration Files

| File | Purpose |
|------|---------|
| **package.json** | Dependencies, scripts |
| **tsconfig.json** | TypeScript configuration |
| **tsconfig.node.json** | TypeScript for Vite |
| **vite.config.ts** | Vite build configuration |
| **index.html** | HTML template |

---

## Documentation Files

| File | Purpose | Audience |
|------|---------|----------|
| **README.md** | Project overview | Everyone |
| **QUICK_START.md** | 5-minute setup guide | New users |
| **QUICK_REFERENCE.md** | 2-page cheat sheet | Quick lookup |
| **LEXICON_ARCHITECTURE.md** | Technical deep-dive | Developers |
| **PROJECT_STRUCTURE.md** | This file - file organization | Developers |
| **DELIVERY_SUMMARY.md** | Feature list | Stakeholders |
| **ANALYZER_GUIDE.md** | Analyzer user guide | Users |
| **ANALYZER_QUICKSTART.md** | Analyzer quick start | First-time users |
| **ANALYZER_EXAMPLES.tsx** | Code examples (8 use cases) | Developers |
| **MANAGEMENT_PANEL.md** | Panel documentation | Users |
| **MANAGEMENT_PANEL_EXAMPLES.tsx** | Panel code examples | Developers |
| **MANAGEMENT_PANEL_IMPLEMENTATION.md** | Panel technical details | Developers |

---

## Scoring System Overview

### 6 Dimensions (100 points total)

| Dimension | Points | Purpose |
|-----------|--------|---------|
| **B2B Intent** | 0-25 | Does this keyword target business decisions? |
| **Precision** | 0-20 | How specific and unambiguous is the term? |
| **Scenario** | 0-20 | How relevant to typical use cases? |
| **Spec/Compliance** | 0-20 | Does it relate to standards/regulations? |
| **Product Specificity** | 0-10 | How specific to this product line? |
| **Potential** | 0-5 | What's the market potential? |
| **TOTAL** | **0-100** | **Weighted score** |

### Scoring Strategy Presets

| Strategy | Focus | Use Case |
|----------|-------|----------|
| **balanced** | All equal | Default, comprehensive |
| **aggressive_seo** | High volume keywords | Search optimization |
| **conservative** | Precision focus | Quality over quantity |
| **product_focused** | Product specificity | Product positioning |
| **compliance_focused** | Standards/regulations | Risk mitigation |

### Recommendation Thresholds

| Score | Recommendation | Action |
|-------|---------------|----|
| **90-100** | Add to Shared Lexicon | Use across all products |
| **70-89** | Add to Product Lexicon | Use for this specific product |
| **50-69** | Watch Only | Monitor for future changes |
| **<50** | Reject | Don't use in targeting |

---

## Development Workflow

### 1. Local Development
```bash
cd /Users/mark_mac/Documents/workspace/ecoin_CAS
npm install
npm run dev
```
Visit `http://localhost:5173`

### 2. Building
```bash
npm run build
```
Output: `dist/` folder ready for deployment

### 3. Project Organization

**Keep organized:**
- Component logic in `src/components/`
- Business logic in `src/utils/`
- Type definitions in `src/types/`
- State management in `src/context/` and `src/hooks/`
- Styles in `.module.css` files per component

**Modular design allows:**
- Tuning scoring weights independently
- Adding new dimensions without refactoring
- Composing components easily
- Reusing hooks in custom components
- Custom strategy presets

---

## How to Extend

### Add a New Scoring Dimension
1. Define `DimensionName` constant in [analysisRules.ts](src/utils/analysisRules.ts)
2. Create `scoreNewDimension()` in [dimensionEvaluators.ts](src/utils/dimensionEvaluators.ts)
3. Update `KeywordAnalysisResult.dimensionScores` array in [keywordAnalyzer.ts](src/utils/keywordAnalyzer.ts)
4. Add weight to `DEFAULT_SCORING_CONFIG` in [analysisConfig.ts](src/utils/analysisConfig.ts)
5. Update UI in [KeywordAnalysisResult.tsx](src/components/KeywordAnalysisResult.tsx)

### Add a New Product
1. In App.tsx: `defaultProducts={['rockwool', 'fiberglass', 'YOUR_PRODUCT']}`
2. In LexiconManagementPanel: You'll automatically see it in dropdown
3. In KeywordAnalyzer: You'll automatically see it in product selector

### Add a New Lexicon Category
1. Update `SharedLexicon` type in [lexicon.ts](src/types/lexicon.ts)
2. Update `createEmptySharedLexicon()` in [lexiconFactory.ts](src/utils/lexiconFactory.ts)
3. Update `LexiconManagementPanel.tsx` to show new category tabs
4. Rules are already product-agnostic, so analysis works automatically

---

## Performance Notes

| Operation | Time | Notes |
|-----------|------|-------|
| Single keyword analysis | <100ms | All 6 dimensions evaluated |
| Batch 10 keywords | <1s | Linear scaling |
| Batch 100 keywords | <10s | Good for competitive analysis |
| Load initial state | Instant | All data in memory |
| UI render with 100 results | Smooth | CSS virtualization not needed for typical usage |

---

## Common Tasks

### Task: Find High-Value Keywords
1. Open Analyzer
2. Batch mode → paste keywords
3. Filter by score (70+)
4. Copy "Add to Shared" recommendations

### Task: Compare Products
1. Analyze same keyword for each product
2. See score differences
3. Understand product positioning

### Task: Build Shared Lexicon
1. Collect 50+ customer keywords
2. Batch analyze them
3. Filter 80+ scores
4. Add to lexicon in Management Panel

### Task: Monitor Competitors
1. Research competitor keywords
2. Batch analyze them
3. Find high-scorers you're missing
4. Consider adding to your lexicon

---

## Testing

Currently: No test suite. Suitable for:
- Manual testing through UI
- Batch keyword validation
- Cross-product comparison

Recommended for future:
- Unit tests for dimension evaluators
- Integration tests for analysis engine
- Component snapshot tests

---

## File Statistics

```
Total Files Created:
├── Components: 10 files (~1,900 lines)
├── Hooks: 2 files (~500 lines)
├── Context: 1 file (~100 lines)
├── Types: 2 files (~400 lines)
├── Utils: 6 files (~1,500 lines)
├── Config: 5 files (~100 lines)
└── Docs: 11 files (~5,000 lines)

Total: ~36 files, ~10,000 LOC
```

---

## Next Steps

✅ **Complete:**
- Lexicon state management
- Lexicon UI management
- Keyword analysis engine
- Result display component
- Configuration system
- Documentation

⚠️ **Optional Future Enhancements:**
- Unit tests for scoring logic
- Export analysis results to CSV
- Competitor keyword import
- Analytics dashboard
- Backend API integration
- Scheduled analysis

---

**Last Updated**: Latest Implementation
**Version**: 1.0 - Complete Keyword Scoring System
