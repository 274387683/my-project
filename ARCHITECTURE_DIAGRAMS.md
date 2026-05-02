# System Architecture Diagram

## High-Level System Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          B2B Keyword Scoring System                      │
│                                                                           │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                        App Component                              │   │
│  │  ┌────────────────────────────────────────────────────────────┐  │   │
│  │  │              Tabbed Navigation Interface                  │  │   │
│  │  │  ┌──────────────────────────┬──────────────────────────┐   │  │   │
│  │  │  │  🔍 Analyzer Tab         │  ⚙️ Management Tab      │   │  │   │
│  │  │  │  [ACTIVE]                │  [INACTIVE]             │   │  │   │
│  │  │  └──────────────────────────┴──────────────────────────┘   │  │   │
│  │  └────────────────────────────────────────────────────────────┘  │   │
│  │                                                                     │   │
│  │  ┌────────────────────────────────────────────────────────────┐   │   │
│  │  │                  TAB CONTENT                               │   │   │
│  │  │                                                            │   │   │
│  │  │  ┌─ ANALYZER TAB ─┐         ┌─ MANAGEMENT TAB ─┐         │   │   │
│  │  │  │                │         │                  │         │   │   │
│  │  │  │ KeywordAnalyzer│         │ LexiconPanel    │         │   │   │
│  │  │  │ ├─ Input Mode  │         │ ├─ Shared       │         │   │   │
│  │  │  │ ├─ Batch/Single         │ │ ├─ Categories  │         │   │   │
│  │  │  │ ├─ Product Sel └─────────│─│ ├─ Products    │         │   │   │
│  │  │  │ ├─ Statistics  │         │ │ ├─ Edit/View   │         │   │   │
│  │  │  │ └─ Results     │         │ └─ Add/Delete   │         │   │   │
│  │  │  └────────────────┘         └──────────────────┘         │   │   │
│  │  │                                                            │   │   │
│  │  └────────────────────────────────────────────────────────────┘   │   │
│  │                                                                     │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                                                                           │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                    LexiconProvider (Context)                     │   │
│  │              Global State + Reducer + Operations                 │   │
│  │                  ↓ Shared across all tabs ↓                      │   │
│  │              useLexicon() + useKeywordAnalysis()                │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                                                                           │
└─────────────────────────────────────────────────────────────────────────┘

                               ↓↓↓ BELOW THE UI ↓↓↓

┌─────────────────────────────────────────────────────────────────────────┐
│                         Core Business Logic                              │
│                                                                           │
│  ┌──────────────────────────────┐  ┌──────────────────────────────┐    │
│  │  Keyword Analysis Engine     │  │  Lexicon State Management    │    │
│  │  ┌────────────────────────┐  │  │  ┌────────────────────────┐  │    │
│  │  │ analyzeKeyword()       │  │  │  │ useLexiconState()      │  │    │
│  │  │ • Input validation     │  │  │  │ • Add/Update/Delete    │  │    │
│  │  │ • Context creation     │  │  │  │ • CRUD operations      │  │    │
│  │  │ • Dimension evaluation │  │  │  │ • Product management   │  │    │
│  │  │ • Score calculation    │  │  │  │ • Query methods        │  │    │
│  │  │ • Recommendation logic │  │  │  └────────────────────────┘  │    │
│  │  └────────────────────────┘  │  │                              │    │
│  │  ┌────────────────────────┐  │  │  ┌────────────────────────┐  │    │
│  │  │ 6 Dimension Evaluators │  │  │  │ lexiconReducer()       │  │    │
│  │  │ ├─ scoreB2bIntent      │  │  │  │ • Action handler       │  │    │
│  │  │ ├─ scorePrecision      │  │  │  │ • State transitions    │  │    │
│  │  │ ├─ scoreScenario       │  │  │  │ • Validation           │  │    │
│  │  │ ├─ scoreSpecCompliance │  │  │  └────────────────────────┘  │    │
│  │  │ ├─ scoreProductSpecific       │                              │    │
│  │  │ └─ scorePotential      │  │  │                              │    │
│  │  └────────────────────────┘  │  │                              │    │
│  │  ┌────────────────────────┐  │  │                              │    │
│  │  │ Rule Database          │  │  │                              │    │
│  │  │ • B2B patterns         │  │  │                              │    │
│  │  │ • Keywords lists       │  │  │                              │    │
│  │  │ • Compliance terms     │  │  │                              │    │
│  │  │ • Reject keywords      │  │  │                              │    │
│  │  └────────────────────────┘  │  │                              │    │
│  │  ┌────────────────────────┐  │  │                              │    │
│  │  │ Configuration System   │  │  │                              │    │
│  │  │ • Default weights      │  │  │                              │    │
│  │  │ • 5 Strategy presets   │  │  │                              │    │
│  │  │ • ConfigTuning util    │  │  │                              │    │
│  │  └────────────────────────┘  │  │                              │    │
│  └──────────────────────────────┘  │                              │    │
│                                     └──────────────────────────────┘    │
│                                                                           │
└─────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────┐
│                            Data Structures                               │
│                                                                           │
│  LexiconState                 KeywordAnalysisResult                     │
│  ├─ shared: SharedLexicon    ├─ keyword: string                        │
│  │  ├─ core: Item[]          ├─ bizScore: 0-100                        │
│  │  ├─ standards: Item[]     ├─ dimensionScores: DimensionScore[]      │
│  │  ├─ applications: Item[]  ├─ productMatch: "strong"|"partial"|"weak"│
│  │  └─ specs: Item[]         ├─ fitTag: "Ads"|"SEO"|"Product"|"Watch" │
│  │                           ├─ lexiconRecommendation: "add_to_shared" │
│  └─ products: {              │  | "add_to_product" | "watch_only"      │
│     [productName]: {          │  | "reject"                             │
│       core: Item[],          ├─ reason: string                         │
│       standards: Item[],     └─ dimensionBreakdown: {                  │
│       applications: Item[],       [dimension]: { score, rationale }    │
│       specs: Item[]          }                                         │
│     }                                                                    │
│  }                                                                       │
│                                                                           │
└─────────────────────────────────────────────────────────────────────────┘
```

## Data Flow: Single Keyword Analysis

```
┌─────────────────┐
│  User Enters    │
│  Keyword:       │
│ "thermal_eff.."│
└────────┬────────┘
         ↓
┌─────────────────────────────────────┐
│  KeywordAnalyzer Component          │
│  • Validate input                   │
│  • Get product & lexicon refs       │
│  • Call useKeywordAnalysis hook     │
└────────┬────────────────────────────┘
         ↓
┌─────────────────────────────────────┐
│  useKeywordAnalysis Hook            │
│  • Set loading state                │
│  • Delegate to keywordAnalyzer()    │
└────────┬────────────────────────────┘
         ↓
┌─────────────────────────────────────┐
│  keywordAnalyzer() Main Engine      │
│  ┌─────────────────────────────────┐│
│  │ 1. Create Analysis Context      ││
│  │    {keyword, product, lexicons} ││
│  └─────────────────────────────────┘│
│  ┌─────────────────────────────────┐│
│  │ 2. Evaluate 6 Dimensions        ││
│  │    (Run in sequence)            ││
│  │    └─ B2bIntent: 23/25          ││
│  │    └─ Precision: 20/20          ││
│  │    └─ Scenario: 18/20           ││
│  │    └─ SpecCompliance: 15/20     ││
│  │    └─ ProductSpecific: 8/10     ││
│  │    └─ Potential: 5/5            ││
│  └─────────────────────────────────┘│
│  ┌─────────────────────────────────┐│
│  │ 3. Calculate Weighted Score     ││
│  │    (23+20+18+15+8+5) = 89       ││
│  │    Normalize: 89/100 = 89%      ││
│  └─────────────────────────────────┘│
│  ┌─────────────────────────────────┐│
│  │ 4. Apply Business Logic         ││
│  │    📊 Calculate productMatch     ││
│  │    🏷️  Assign fitTag            ││
│  │    💡 Determine recommendation   ││
│  │    📝 Generate rationale         ││
│  └─────────────────────────────────┘│
└────────┬────────────────────────────┘
         ↓
┌─────────────────────────────────────┐
│  KeywordAnalysisResult Object       │
│  {                                  │
│    keyword: "thermal_efficiency",   │
│    bizScore: 89,                    │
│    productMatch: "strong",          │
│    fitTag: "SEO",                   │
│    lexiconRecommendation:           │
│      "add_to_product",              │
│    dimensionScores: [...],          │
│    reason: "Strong B2B intent..."   │
│  }                                  │
└────────┬────────────────────────────┘
         ↓
┌─────────────────────────────────────┐
│  Update Hook State                  │
│  • Store result in state            │
│  • Clear loading indicator          │
└────────┬────────────────────────────┘
         ↓
┌─────────────────────────────────────┐
│  Trigger Component Re-render        │
│                                     │
│  KeywordAnalyzer reads state        │
│  ↓                                  │
│  KeywordAnalysisResult component    │
│  renders result:                    │
│  • Score Gauge (89/100) ✅          │
│  • Dimension Breakdown              │
│  • Summary Badges                   │
│  • Rationale                        │
└─────────────────────────────────────┘
         ↓
┌─────────────────────────────────────┐
│  🎉 User Sees Full Analysis         │
│  with Recommendation                │
└─────────────────────────────────────┘
```

## Data Flow: Batch Analysis & Statistics

```
┌──────────────────────────┐
│  User Enters Keywords    │
│  (10 keywords)           │
│  Batch Mode              │
└────────┬─────────────────┘
         ↓
┌──────────────────────────┐   ┌─────────────────────┐
│  Split by newline        │──→│  Loop: 10 keywords  │
│  Filter empty strings    │   └────────┬────────────┘
└────────┬─────────────────┘            ↓
         ↓                     ┌─────────────────────┐
┌──────────────────────────┐   │ For each keyword:   │
│  Call analyzeBatch()     │   │ • analyzeKeyword()  │
│  with all keywords       │   │ • Collect result    │
└────────┬─────────────────┘   └────────┬────────────┘
         ↓                              ↓
┌──────────────────────────────────────────────────────────┐
│  useKeywordAnalysis Hook                               │
│  • results: KeywordAnalysisResult[] = [...]            │
│  • isLoading: false                                    │
│  • error: null                                         │
└────────┬─────────────────────────────────────────────────┘
         ↓
┌──────────────────────────────────────────────────────────┐
│  Component Calculates Statistics                        │
│  stats = {                                             │
│    total: 10                                           │
│    highScore: results.filter(r => r.bizScore ≥ 70)   │
│    addToShared: getByRecommendation("add_to_shared")  │
│    addToProduct: getByRecommendation("add_to_product")│
│    watchOnly: getByRecommendation("watch_only")      │
│    reject: getByRecommendation("reject")              │
│  }                                                     │
└────────┬─────────────────────────────────────────────────┘
         ↓
┌──────────────────────────────────────────────────────────┐
│  Render Statistics Dashboard (6 cards)                 │
│  ┌────────────────────────────────────────────────────┐ │
│  │ Total: 10  HighScore: 4  AddShared: 1             │ │
│  │ AddProduct: 5  Watch: 3  Reject: 1                │ │
│  └────────────────────────────────────────────────────┘ │
└────────┬─────────────────────────────────────────────────┘
         ↓
┌──────────────────────────────────────────────────────────┐
│  Render Individual Results (10 items)                  │
│  ┌──────────────────────────────────────────────────┐  │
│  │ Keyword 1: Score 85 - Add to Product Lexicon    │  │
│  │ Keyword 2: Score 72 - Add to Product Lexicon    │  │
│  │ Keyword 3: Score 45 - Watch Only                │  │
│  │ ...                                              │  │
│  └──────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────┘
```

## Integration: Analyzer to Lexicon Management

```
┌─────────────────────────────────┐
│  Analyzer Results (High Scores) │
│  • thermal_efficiency: 89       │
│  • fire_rating: 82              │
│  • acoustic_performance: 78     │
└────────┬────────────────────────┘
         │ Recommendation: "add_to_product"
         ↓
┌────────────────────────────────────────┐
│  User Clicks "Add to Lexicon" Button   │
├────────────────────────────────────────┤
│  Triggers: lexicon.addProductItem(     │
│    product: "rockwool",                │
│    category: "core",                   │
│    term: "thermal_efficiency",         │
│    metadata: { ... }                   │
│  )                                     │
└────────┬───────────────────────────────┘
         ↓
┌────────────────────────────────────────┐
│  LexiconContext Reducer                │
│  • ADD_ITEM action                     │
│  • Immutable state update              │
│  • Validates input                     │
└────────┬───────────────────────────────┘
         ↓
┌────────────────────────────────────────┐
│  State Updated in Context              │
│  • products[rockwool].core now has term│
│  • All consumers notified              │
│  • Components re-render                │
└────────┬───────────────────────────────┘
         ↓
┌────────────────────────────────────────┐
│  Switch to Management Panel Tab        │
│  ⚙️ Manage Lexicons                    │
└────────┬───────────────────────────────┘
         ↓
┌────────────────────────────────────────┐
│  See Keyword in Lexicon                │
│  Product: Rockwool                     │
│  Category: Core                        │
│  Term: thermal_efficiency ✅           │
│  (newly added)                         │
└────────────────────────────────────────┘
```

---

**This diagram shows how all components work together to create an integrated keyword scoring and lexicon management system.**
