# Workspace Switching - Quick Start

## Overview

The app now supports multiple workspaces (Rock Wool and Fiberglass). Each workspace maintains its own:
- ✅ Product-specific lexicon
- ✅ Keyword analysis results
- ✅ Candidate pool review queue
- ✅ Analysis history

The **shared lexicon** remains global and visible across all workspaces.

## Using Workspaces

### Switch Workspaces

**Location:** Top of app, above the tab buttons

```
Workspace: [Rock Wool] [Fiberglass]
```

Click a workspace button to switch. The app will remember your active workspace and show only that workspace's data.

### Current Workspace Indicator

**In Candidate Pool:**
```
📋 Candidate Pool     [Rock Wool]  ← Shows active workspace
```

**In Tabs:**
- Analyze Keywords tab shows workspace's analysis
- Candidate Pool shows workspace's candidates
- Manage Lexicons shows workspace's product lexicon + shared lexicon

### What Changes When You Switch

**Immediately Updates:**
- Analysis results (filtered to workspace)
- Candidate Pool (shows workspace candidates only)
- Product Lexicon (workspace-specific items)
- Statistics (workspace-scoped counts)

**Stays the Same:**
- Shared Lexicon items (visible in all workspaces)
- Tab navigation (same tabs in all workspaces)

## Workflow Example

### Scenario: Managing Multiple Products

**Step 1: Work with Rock Wool**
```
1. Click workspace button → "Rock Wool"
2. Go to "Analyze Keywords" tab
3. Analyze: "rock wool board", "mineral fiber", "ASTM C612"
4. Results appear in Rock Wool context
5. Add to Candidate → Creates rockwool candidates
6. Go to "Candidate Pool" tab → See rock wool only candidates
```

**Step 2: Switch to Fiberglass**
```
1. Click workspace button → "Fiberglass"
2. Rock Wool candidates disappear (workspace scoped)
3. Go to "Analyze Keywords" tab
4. Analyze: "fiberglass insulation", "R-value", "batt"
5. Results appear in Fiberglass context
6. Add to Candidate → Creates fiberglass candidates
7. Open "Candidate Pool" → See fiberglass only candidates
```

**Step 3: View Architecture**
```
App Structure:
├── Shared Lexicon (visible in all workspaces)
├── Rock Wool Workspace
│   ├── Product Lexicon (rockwool specific)
│   └── Candidates (rockwool only)
└── Fiberglass Workspace
    ├── Product Lexicon (fiberglass specific)
    └── Candidates (fiberglass only)
```

## Data Isolation

### What's Workspace-Specific
- ✅ Keyword analysis results
- ✅ Candidate pool items
- ✅ Product lexicon additions
- ✅ Analysis review notes

### What's Global (Shared)
- ✅ Shared Lexicon terms
- ✅ App configuration settings
- ✅ UI preferences (if saved)

### Example: Adding Terms

**Shared Term (visible everywhere):**
```
1. In Manage Lexicons → Shared Lexicon
2. Add "ASTM" term
3. Switch to any workspace → "ASTM" visible
```

**Product Term (workspace only):**
```
1. In Rock Wool workspace → Manage Lexicons
2. Add "rock wool" to Rock Wool Lexicon
3. Switch to Fiberglass workspace → "rock wool" NOT visible
4. Switch back to Rock Wool → "rock wool" visible
```

## Tips

1. **Note Your Workspace** - Look at the workspace selector to confirm which workspace you're in
2. **Check Candidate Pool** - Always open Candidate Pool in target workspace before reviewing
3. **Shared Lexicon is Cumulative** - Terms added in Shared Lexicon persist across all workspaces
4. **No Data Loss** - Switching workspaces doesn't delete data, just hides workspace-specific items
5. **Quick Switching** - Click workspace buttons to instantly switch context

## Keyboard Shortcuts

- No shortcuts yet, use mouse to click workspace buttons

## Troubleshooting

**"I don't see my candidates"**
- Check workspace selector at top
- Confirm you're in the workspace where you added them
- Look at Candidate Pool stats - should show candidates for current workspace

**"The shared lexicon items disappeared"**
- They didn't! Shared Lexicon items are global
- Check "Manage Lexicons" tab → Shared Section
- Shared items appear in all workspaces

**"My analysis results look different"**
- Different workspaces have different product lexicons
- Results score based on current workspace's product specifics
- This is expected behavior

---

## See Also

- [WORKSPACE_INTEGRATION.md](WORKSPACE_INTEGRATION.md) - Technical architecture
- [CANDIDATE_WORKFLOW.md](CANDIDATE_WORKFLOW.md) - Candidate review workflow
- [ANALYZER_GUIDE.md](ANALYZER_GUIDE.md) - Keyword analysis details
