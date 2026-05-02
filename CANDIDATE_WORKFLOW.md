# Candidate Pool Workflow Implementation

## Overview

I've implemented a complete candidate pool workflow for the keyword app that enables a manual, review-driven process for managing keyword candidates for lexicon addition.

## Architecture

### 1. **Data Types** (`src/types/candidates.ts`)

Defines all interfaces for the candidate workflow:

- **`Candidate`** - The main data structure representing a keyword candidate with:
  - `keyword` - The keyword being evaluated
  - `product` - Product context (e.g., 'rockwool', 'fiberglass')
  - `suggestedTarget` - 'shared' or 'product' lexicon
  - `suggestedCategory` - Category within lexicon (intent, standards, applications, specs, core)
  - `reason` - Short reason why it's a candidate
  - `analysisData` - Analysis engine output (score, match, tag, etc.)
  - `reviewStatus` - 'pending' | 'approved' | 'rejected' | 'archived'
  - `createdAt` / `reviewedAt` - Timestamps
  - `reviewNotes` - Optional review notes

- **`CandidateTarget`** - 'shared' or 'product'
- **`LexiconCategory`** - Category classification
- **`ReviewStatus`** - Workflow status states

### 2. **State Management** (`src/hooks/useCandidates.ts`)

`useCandidateState()` hook manages all candidate logic:

**Core Operations:**
- `addCandidate()` - Add new keyword to candidate pool
- `updateCandidateStatus()` - Change review status
- `approveCandidateToLexicon()` - Approve for lexicon addition
- `rejectCandidate()` - Mark as rejected with optional notes
- `watchCandidate()` - Mark as watched for future consideration
- `deleteCandidate()` - Remove from pool
- `clearRejected()` - Bulk delete rejected candidates

**Query Methods:**
- `getCandidateById()` - Get specific candidate
- `getCandidatesByStatus()` - Filter by status
- `getCandidatesByProduct()` - Filter by product
- `getFilteredCandidates()` - Apply both status and product filters

**Filtering State:**
- `statusFilter` - Current status filter (pending/approved/rejected/archived/all)
- `productFilter` - Current product filter (product name or 'all')

### 3. **Context Provider** (`src/context/CandidateContext.tsx`)

`CandidateProvider` and `useCandidateContext()` hook for app-wide access to candidate state.

Wraps app in `<CandidateProvider>` to make candidate functionality available globally.

## Workflow

### Step 1: Analysis → Candidate Actions

**From KeywordAnalysisTable:**
- User analyzes keywords using the analyzer
- Results table displays each keyword with action menu (⋮ button)
- Three actions available from dropdown:
  - **✓ Add to Candidate** - Creates pending candidate for review
  - **👁 Watch** - Adds to pool with watch status (tracked but not pending approval)
  - **✕ Reject** - Adds to pool with rejected status (archived)

**Action Handler:**
```typescript
// ActionCell component in KeywordAnalysisTable
- Extracts suggested target from lexiconRecommendation
- Derives category from fitTag
- Passes analysis data (score, match, tag, reason) to candidate
- Automatically assigns suggested target/category intelligently
```

### Step 2: Candidate Review

**In Candidate Pool Tab:**
- Navigate to "📋 Candidate Pool" tab in main app
- Filter by status (Pending/Approved/Rejected/All) and product
- View candidate cards with:
  - Keyword (main identification)
  - Product context
  - Suggested target (Shared or Product)
  - Suggested category
  - Original analysis reason
  - Analysis metrics (score, match, tag)
  - Review notes textarea

### Step 3: Approval Decision

**For pending candidates:**
- Review information and metadata
- Add review notes if needed
- Click "✓ Approve" to approve for lexicon addition
- Or click "✕ Reject" to move to rejected status
- System marks timestamp and captures notes

**Result:**
- Approved → Ready for lexicon integration (next step)
- Rejected → Moved to rejected list
- Watch → Remains in pool (no approval/rejection)

### Step 4: Integration (Manual Next Step)

Once approved, candidates can be:
- Manually added to shared/product lexicon via Management Panel
- The suggested target and category guide the placement
- Review notes provide context for lexicon managers

## UI Components

### 1. **KeywordAnalysisTable Updates**

**New `ActionCell` Component:**
- Renders dropdown menu button (⋮)
- Three workflow options:
  - Add to Candidate (creates pending candidate)
  - Watch (adds with watch annotation)
  - Reject (adds with rejected status)
- Stops event propagation to prevent row selection conflict
- Automatically creates candidate with intelligent defaults

**Updated Props:**
- Added `product` prop to table for candidate context

### 2. **CandidatePool Component**

**Main Features:**
- Full-page candidate pool management interface
- Two-section layout:
  1. **Filters & Stats** - Status/product filters, display counts
  2. **Candidate Grid** - Responsive card-based layout

**CandidateCard Sub-component:**
- Visual identification by review status (color-coded borders)
- Displays candidate metadata (product, target, category)
- Shows analysis data from keyword analyzer
- Textarea for adding/editing review notes
- Action buttons (Approve/Reject) for pending items
- Review notes display for completed items
- Empty state when no candidates match filters

**Filtering:**
- Status filter: pending → approved → rejected → archived → all
- Product filter: specific product or all products
- Stats display: total, pending count, approved count

## Key Design Decisions

### 1. **Workflow State Model**
- **Pending** - Awaiting review action
- **Approved** - Ready for lexicon integration
- **Rejected** - Excluded from consideration
- **Archived** - Historical records

### 2. **Suggested Defaults**
Instead of requiring user input, system intelligently suggests:
- **Target:** Based on `lexiconRecommendation` from analysis
  - 'add_to_shared' → 'shared'
  - 'add_to_product' → 'product'
- **Category:** Derived from `fitTag`
  - 'Ads' or 'SEO' → 'intent'
  - 'Product' → 'core'
  - Others → 'specs'

### 3. **Manual Review-Driven**
- All actions require explicit user decision
- No automatic approval or rejection
- Review notes capture reasoning
- Status history tracked via timestamps

### 4. **Decoupled from Lexicon**
- Candidates are separate from actual lexicon
- Provides staging area for review before lexicon modification
- Enables batch review workflow
- Can be archived without affecting lexicon

## File Structure

```
src/
├── types/
│   ├── candidates.ts (NEW)          - Candidate interfaces
│   └── keywordAnalysis.ts           - Existing
├── context/
│   ├── CandidateContext.tsx (NEW)  - Candidate context provider
│   └── LexiconContext.tsx          - Existing
├── hooks/
│   ├── useCandidates.ts (NEW)      - Candidate state logic
│   └── useKeywordAnalysis.ts       - Existing
└── components/
    ├── CandidatePool.tsx (NEW)      - Candidate management UI
    ├── CandidatePool.module.css (NEW)
    ├── KeywordAnalysisTable.tsx     - Updated with actions
    ├── KeywordAnalyzer.module.css   - Updated with action menu styles
    ├── KeywordAnalyzer.tsx          - Updated to pass product prop
    └── App.tsx                      - Updated with provider & tab
```

## Styling

### Candidate Pool Styles (`CandidatePool.module.css`)
- **Cards** - Status-aware color coding
- **Filters** - Clean input section with stats
- **Grid** - Responsive multi-column layout
- **Badges** - Status indicators (pending/approved/rejected)
- **Buttons** - Approve (green) & Reject (red) with hover effects
- **Notes** - Textarea for review comments with styling

### Action Menu Styles (added to `KeywordAnalyzer.module.css`)
- **Action Cell** - Relative positioned container
- **Menu Button** - Subtle button for dropdown trigger
- **Dropdown Menu** - Positioned absolutely with shadow
- **Menu Items** - Hoverable action options

## Integration Points

### 1. From Analyzer to Candidate Pool
```
KeywordAnalyzer
  → KeywordAnalysisTable
    → ActionCell (dropdown)
      → Click action → useCandidateContext.addCandidate()
        → Candidate added to state
          → Visible in CandidatePool tab
```

### 2. From Candidate Pool to Lexicon (Future)
```
CandidatePool (Approve Candidate)
  → Mark as 'approved'
    → Candidate ready for lexicon addition
      → Manual import in Management Panel
        → Added to shared/product lexicon
```

## TypeScript Validation

✅ All files pass TypeScript compilation with no errors:
- candidates.ts
- CandidateContext.tsx
- useCandidates.ts
- KeywordAnalysisTable.tsx
- CandidatePool.tsx
- App.tsx

## Usage Example

### Adding to Candidate Pool
```typescript
// From analysis results table
// User clicks on dropdown menu and selects "Add to Candidate"
// System creates:
const candidate = {
  id: "candidate_1713448200_abc123",
  keyword: "rock wool board",
  product: "rockwool",
  suggestedTarget: "product",
  suggestedCategory: "core",
  reason: "hit supplier + ASTM C612 + rock wool board",
  analysisData: { bizScore: 82, productMatch: "strong", ... },
  reviewStatus: "pending",
  createdAt: new Date(),
}
```

### Reviewing Candidates
```typescript
// In Candidate Pool tab
// User sees card with all information
// Types review notes: "Good candidate, matches product specs"
// Clicks "Approve" button
// Candidate marked as approved with timestamp
```

### Querying Candidates
```typescript
const candidates = useCandidateContext();

// Get all pending candidates
const pending = candidates.getCandidatesByStatus('pending');

// Get candidates for specific product
const productCandidates = candidates.getCandidatesByProduct('rockwool');

// Apply both filters
candidates.setStatusFilter('pending');
candidates.setProductFilter('rockwool');
const filtered = candidates.getFilteredCandidates();
```

## Next Steps

### Optional Enhancements
- **Lexicon Integration** - Button to directly add approved candidate to lexicon
- **Export** - CSV export of candidate pool
- **Batch Actions** - Approve/reject multiple candidates at once
- **Approval Workflow** - Optional multi-step approval (e.g., manager review)
- **Search** - Full-text search across keywords and notes
- **History** - Audit log of all candidate status changes
- **Archiving** - Auto-archive old candidates after period

### To Connect to Lexicon Manager
When ready to integrate approved candidates into lexicons:
1. In Management Panel, add "Import from Candidates" button
2. Filter to approved candidates
3. Select candidates to import
4. System adds to chosen lexicon
5. Mark as archived in candidate pool

## Summary

✅ **Complete implementation** of manual, review-driven candidate workflow:
- Candidates created from keyword analysis results
- Review tab for evaluating and approving/rejecting
- Status tracking and notes capture
- Integration-ready for lexicon addition
- TypeScript type-safe throughout
- Responsive UI with intuitive interactions
- Fully decoupled from existing lexicon system
