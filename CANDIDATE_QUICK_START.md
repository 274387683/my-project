# Candidate Pool Workflow - Quick Start Guide

## Overview

The candidate pool enables a **manual, review-driven workflow** for evaluating keywords before adding them to your lexicons.

## How to Use

### 1. Analyze Keywords

**Navigate to:** "🔍 Analyze Keywords" tab

- Enter keywords (single or batch)
- Select product context
- Run analysis
- Results table shows each keyword

### 2. Create Candidates from Results

**In the results table:**

Click the **⋮ (three dots)** button in the Action column for each keyword:

```
✓ Add to Candidate  → Creates pending candidate for review
👁 Watch            → Adds to pool marked as watched (not pending approval)
✕ Reject            → Adds to pool marked as rejected (archived)
```

The system automatically:
- Suggests the lexicon target (Shared or Product) based on analysis
- Assigns a category (intent, standards, etc.) based on keyword type
- Captures the analysis reason and metrics

### 3. Review Candidates

**Navigate to:** "📋 Candidate Pool" tab

**View your candidates:**
- Filter by Status (Pending, Approved, Rejected, Archived)
- Filter by Product (Rockwool, Fiberglass, etc.)
- View statistics (total, pending, approved)

**Each candidate card shows:**
- Keyword name
- Product and suggested target
- Category assignment
- Original analysis reason
- Score and metrics
- Status badge

### 4. Make Review Decisions

**For each pending candidate:**

1. **Review the information:**
   - Does the suggested target (shared/product) make sense?
   - Is the category (intent/standards/apps/specs/core) correct?
   - Does the analysis reason align with your lexicon goals?

2. **Add review notes (optional):**
   - Click the "Review Notes" textarea
   - Add context or reasoning

3. **Make a decision:**
   - **✓ Approve** → Candidate marked as approved, ready for lexicon addition
   - **✕ Reject** → Candidate moved to rejected, archived out of main workflow
   - **Watch** → Keep in pool without approval (for future consideration)

### 5. Next Steps

**Approved candidates are ready to add to your lexicons:**
- Navigate to "⚙️ Manage Lexicons" tab
- Use the suggested target and category to guide addition
- Review notes provide decision context

---

## Key Concepts

### Review Status

| Status | Meaning | Next Action |
|--------|---------|-------------|
| **Pending** | Awaits your review decision | Approve or Reject |
| **Approved** | Ready for lexicon addition | Manually add to lexicon |
| **Rejected** | Excluded from consideration | Archive or delete |
| **Archived** | Historical record | Reference only |

### Suggested Target

- **Shared Lexicon** → Applies across all products
- **Product Lexicon** → Specific to selected product

### Suggested Category

- **Intent** → B2B intent, target audience signals
- **Standards** → ASTM, ISO, compliance terms
- **Applications** → Use cases and applications
- **Specs** → Technical specifications
- **Core** → Core product keywords (Product lexicon only)

---

## Examples

### Example 1: Strong Product Match
```
Keyword: rock wool board
Product: rockwool
Analysis Score: 82 (Hot)
Match: strong
Suggested: Product Lexicon → Core

→ Click "Add to Candidate"
→ Review in Candidate Pool
→ Approve (good product-specific term)
→ Add to rockwool lexicon in Core category
```

### Example 2: Standards Keyword
```
Keyword: ASTM C612
Product: rockwool
Analysis Score: 75 (Warm)
Match: partial
Suggested: Shared Lexicon → Standards

→ Click "Add to Candidate"
→ Review in Candidate Pool  
→ Approve (valuable compliance keyword)
→ Add to Shared lexicon in Standards category
```

### Example 3: Uncertain Keyword
```
Keyword: insulation material
Product: rockwool
Analysis Score: 55 (Moderate)
Match: weak
Suggested: Shared Lexicon → Intent

→ Click "Watch"
→ Candidate stays in pool
→ Review later when you have more context
→ Decide to Approve or Reject after more analysis
```

---

## Tips

1. **Start with pending candidates** - Filter to "Pending" status to focus on new keywords
2. **Review by product** - Filter by specific product to make lexicon-focused decisions
3. **Add notes for context** - Notes help document why you approved/rejected keywords
4. **Quick actions** - Use Watch for uncertain keywords to revisit later
5. **Batch review** - Review all pending candidates regularly (e.g., weekly)

---

## Keyboard Shortcuts

- Nothing special yet - full mouse/UI interaction required

---

## Troubleshooting

**Can't find the action menu?**
- Look for the **⋮** (three dots) button in the Action column of results table
- Click it to see options

**Candidate not appearing in pool?**
- Verify you clicked one of the dropdown options (Add/Watch/Reject)
- Check status filter in Candidate Pool - might be hiding it
- Check product filter matches the keyword's product

**Want to change a decision?**
- You can keep approving/rejecting candidates - just add new review notes

---

## See Also

- [CANDIDATE_WORKFLOW.md](CANDIDATE_WORKFLOW.md) - Technical architecture details
- [ANALYZER_GUIDE.md](ANALYZER_GUIDE.md) - How to analyze keywords
- [MANAGEMENT_PANEL.md](MANAGEMENT_PANEL.md) - How to manage lexicons
