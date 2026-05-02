# Workspace Integration Documentation

## Overview

Workspace switching has been integrated into the keyword app, allowing users to work with different product workspaces (rockwool and fiberglass) while maintaining workspace-specific data isolation.

## Architecture

### Workspace Structure

**Workspaces:** rockwool | fiberglass

Each workspace is a complete, isolated working context for a specific product line.

### Data Scoping

| Component | Scope | Behavior |
|-----------|-------|----------|
| **Shared Lexicon** | Global | Same across all workspaces |
| **Product Lexicon** | Per-Workspace | Specific to each workspace |
| **Keyword Analysis** | Per-Workspace | Uses workspace's product lexicon |
| **Candidates** | Per-Workspace | Scoped to active workspace |
| **Results** | Per-Workspace | No mixing between workspaces |

## Implementation Details

### 1. Workspace Types (`src/types/workspace.ts`)

```typescript
type WorkspaceName = 'rockwool' | 'fiberglass';

interface Workspace {
  id: WorkspaceName;
  name: string;
  displayName: string;
  description: string;
}

const WORKSPACES: Record<WorkspaceName, Workspace> = {
  rockwool: { ... },
  fiberglass: { ... },
};
```

Predefined workspaces with metadata for UI display.

### 2. Workspace Context (`src/context/WorkspaceContext.tsx`)

**State:**
- `current: WorkspaceName` - Currently active workspace
- `available: Workspace[]` - All available workspaces

**Methods:**
- `switchWorkspace(workspace)` - Change active workspace
- `getCurrentWorkspaceDisplay()` - Get display name of current workspace

**Provider:** `WorkspaceProvider` wraps entire app
**Hook:** `useWorkspace()` access context anywhere

### 3. Candidate Workspace Scoping

**Updated Candidate Type:**
```typescript
interface Candidate {
  workspace: WorkspaceName;  // NEW: workspace association
  product: string;
  // ... other fields
}
```

**Scoped Methods:**
```typescript
// Get candidates for specific workspace
getFilteredCandidates(workspace: WorkspaceName): Candidate[]
getCandidatesByWorkspace(workspace: WorkspaceName): Candidate[]
getCandidatesByStatus(workspace, status): Candidate[]
getCandidatesByProduct(workspace, product): Candidate[]
clearRejected(workspace): void  // Workspace-specific clearing
```

**Adding Candidates:**
```typescript
addCandidate(
  keyword: string,
  workspace: WorkspaceName,  // NEW: required parameter
  product: string,
  target, category, reason, analysisData
): Candidate
```

### 4. Component Integration

**KeywordAnalyzer:**
- Imports `useWorkspace()`
- Passes `workspace.current` to table
- Results are workspace-scoped automatically (via workspace analysis context)

**KeywordAnalysisTable:**
- Accepts `workspace: WorkspaceName` prop
- Passes workspace to `ActionCell` for candidate creation
- ActionCell creates candidates with workspace association

**CandidatePool:**
- Imports `useWorkspace()`
- Filters all queries by `workspace.current`
- Displays workspace in header with tag
- Stats are workspace-specific
- Only shows candidates from current workspace

**App.tsx:**
- Wraps with `WorkspaceProvider` (outermost)
- Wraps with `LexiconProvider` (maintains product lexicons)
- Wraps with `CandidateProvider` (manages all candidates)
- Creates `AppContent` component to use workspace context
- Adds workspace switcher UI at top
- Passes workspace to child components

### 5. Provider Hierarchy

```
WorkspaceProvider (manages current workspace)
├── LexiconProvider (manages shared + product lexicons)
│   └── CandidateProvider (manages all candidates)
│       └── AppContent
│           ├── WorkspaceSwitcher (change workspace)
│           ├── TabNav (switch tabs)
│           └── TabContent
│               ├── KeywordAnalyzer (workspace-aware analysis)
│               ├── CandidatePool (workspace-scoped review)
│               └── LexiconManagementPanel (workspace-aware management)
```

## User Interface Changes

### Workspace Switcher

**Location:** Top of app, above tab navigation

**Appearance:**
```
Workspace: [Rock Wool] [Fiberglass]  ← Buttons at top
```

- Shows all available workspaces
- Highlights active workspace in blue
- Click to switch workspaces
- Displays workspace description on hover

### Candidate Pool Header

**Added Workspace Tag:**
```
📋 Candidate Pool     [Rock Wool]  ← Workspace indicator
```

- Shows active workspace in top-right of candidate pool
- Applies light gray styling
- Provides visual confirmation of workspace context

### Dynamic Product Selection

**KeywordAnalyzer & Management Panel:**
- Product selector automatically shows only products for current workspace
- Rock Wool workspace: rockwool product available
- Fiberglass workspace: fiberglass product available

## Data Flow with Workspaces

### Analysis Workflow
```
1. User switches workspace → WorkspaceContext updates current
2. User enters keywords → Analyzer triggers
3. Analysis runs using workspace's product lexicon → Results generated
4. User clicks action menu → Candidates created with workspace
5. Candidates visible only in that workspace
```

### Candidate Review Workflow
```
1. User navigates to Candidate Pool
2. CandidatePool filters to current workspace
3. User reviews workspace-specific candidates
4. Stats show workspace counts (total, pending, approved)
5. Switching workspace shows different candidates
```

### No Data Leakage
```
- Analyzing in rockwool workspace → creates rockwool candidates
- Switching to fiberglass → candidates disappear (filtered out)
- Switching back to rockwool → candidates reappear (still there, now visible)
- Shared lexicon visible in both workspaces (unchanged)
```

## Implementation Checklist

✅ **Created:**
- [x] Workspace types and constants (`src/types/workspace.ts`)
- [x] WorkspaceContext and provider (`src/context/WorkspaceContext.tsx`)
- [x] Workspace field in Candidate type
- [x] Workspace-scoped candidate methods
- [x] Workspace switcher UI in App
- [x] Workspace indicator in CandidatePool

✅ **Updated:**
- [x] CandidateContext for workspace params
- [x] useCandidates hook with workspace scoping
- [x] KeywordAnalysisTable to pass workspace to actions
- [x] KeywordAnalyzer to use workspace context
- [x] CandidatePool to filter by workspace
- [x] App.tsx with WorkspaceProvider and switcher
- [x] App.module.css with workspace switcher styles
- [x] CandidatePool.module.css with workspace tag

✅ **Validation:**
- [x] TypeScript compilation - all 9 files pass with zero errors
- [x] No breaking changes to existing components
- [x] Workspace isolation maintained

## Testing Scenarios

### Scenario 1: Switch Workspaces
```
1. Start on rockwool workspace
2. Analyze keywords → see rockwool results
3. Click "Fiberglass" workspace button
4. Analysis results disappear (workspace scoped)
5. Analyze same keywords in fiberglass → different results possible (different product lexicon)
6. Click "Rock Wool" → rockwool results return
```

### Scenario 2: Create Candidates Across Workspaces
```
1. In rockwool → analyze "rock wool board" → add to candidate
2. See candidate in rockwool Candidate Pool
3. Switch to fiberglass workspace
4. Candidate Pool shows empty (rockwool candidate doesn't appear)
5. Analyze "fiberglass insulation" → add to candidate
6. Candidate Pool shows fiberglass candidate only
7. Switch back to rockwool → see rockwool candidate again
```

### Scenario 3: Shared Lexicon Remains Global
```
1. In rockwool workspace → add "ASTM C612" to Shared Lexicon
2. Switch to fiberglass workspace
3. Manage Lexicons → Shared Lexicon still shows "ASTM C612"
4. Both workspaces see the same shared lexicon items
```

## File Structure

```
src/
├── types/
│   ├── workspace.ts (NEW)
│   └── candidates.ts (MODIFIED - added workspace field)
├── context/
│   ├── WorkspaceContext.tsx (NEW)
│   └── CandidateContext.tsx (MODIFIED - workspace params)
├── hooks/
│   └── useCandidates.ts (MODIFIED - workspace scoping)
└── components/
    ├── App.tsx (MODIFIED - WorkspaceProvider, switcher)
    ├── App.module.css (MODIFIED - switcher styles)
    ├── KeywordAnalyzer.tsx (MODIFIED - uses useWorkspace)
    ├── KeywordAnalysisTable.tsx (MODIFIED - workspace param)
    ├── CandidatePool.tsx (MODIFIED - workspace filtering)
    └── CandidatePool.module.css (MODIFIED - workspace tag style)
```

## Next Steps (Optional)

- **Persistence:** localStorage to save active workspace and candidates per session
- **Workspace Administration:** Add/remove workspaces UI
- **Cross-Workspace Analytics:** View stats across all workspaces
- **Export Per Workspace:** Export workspace-specific data
- **Workspace Templates:** Clone workspace configurations

## Summary

✅ Workspaces fully integrated:
- Two predefined workspaces: rockwool and fiberglass
- Shared lexicon global across workspaces
- Product lexicons workspace-specific (already supported)
- Keyword analysis uses workspace's product lexicon
- Candidate pool scoped to active workspace
- Results don't mix between workspaces
- UI includes workspace switcher and workspace indicators
- All TypeScript types validated
