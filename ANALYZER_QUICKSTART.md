# Keyword Analyzer - Quick Start (5 Minutes)

## What You'll Do

Analyze a keyword and see the B2B scoring breakdown — all in 5 minutes.

## Steps

### 1. Start the App (1 min)
```bash
npm install
npm run dev
```
Visit `http://localhost:5173`

### 2. Switch to Analyzer Tab (30 sec)
- Look for the top navigation
- Click **🔍 Analyze Keywords** tab
- You should see the analyzer interface

### 3. Analyze Your First Keyword (2 min)

**Option A: Single Keyword**
1. Keep "Single Keyword" mode selected
2. Select product: **rockwool**
3. Type a keyword: `thermal_efficiency`
4. Press Enter or click "Analyze"
5. See the result with:
   - Score (0-100)
   - Dimension breakdown (6 dimensions)
   - Recommendation (Add/Watch/Reject)

**Option B: Batch Keywords**
1. Click "Batch Upload" mode
2. Paste multiple keywords:
   ```
   thermal_efficiency
   fire_rating
   acoustic_performance
   cost_effective
   installation_guide
   ```
3. Click "Analyze" (shows 5 keywords being analyzed)
4. Watch statistics update
5. See individual results below

### 4. View Results (1.5 min)

For each keyword, you'll see:
- **Score Gauge** - Big circle showing 0-100 score
- **6 Dimensions** - How the score breaks down:
  - B2B Intent (up to 25 pts)
  - Precision (up to 20 pts)
  - Scenario (up to 20 pts)
  - Spec/Compliance (up to 20 pts)
  - Product Specificity (up to 10 pts)
  - Potential (up to 5 pts)
- **Summary Badges** - Quick facts:
  - Product Match: Strong/Partial/Weak
  - Fit Tags: Ads, SEO, Product, or Watch
  - Recommendation: Add to Shared, Add to Product, Watch, or Reject

### 5. Interpret Results (30 sec)

**Scoring Legend:**
- **90-100** (Green) = Excellent → Add to Shared Lexicon
- **70-89** (Blue) = Good → Add to Product Lexicon
- **50-69** (Orange) = Fair → Watch Only
- **Below 50** (Red) = Poor → Reject

## Example Walkthrough

### Keyword: "thermal_efficiency"

**Expected Result:**
- Score: ~85 (Good range)
- B2B Intent: ✅ Strong (matches "_efficiency" pattern)
- Precision: ✅ High (specific term)
- Scenario: ✅ Relevant (building/energy context)
- Spec/Compliance: ✅ Good (energy code relevance)
- Product Specificity: ✅ Relevant for insulation
- Potential: ✅ High commercial value
- **Recommendation**: "Add to Product Lexicon"
- **Fit Tags**: SEO, Product

### Keyword: "cheap"

**Expected Result:**
- Score: ~20 (Poor range)
- B2B Intent: ❌ No (casual term)
- Precision: ❌ Low (generic)
- Scenario: ❌ Not business context
- Spec/Compliance: ❌ No compliance relevance
- Product Specificity: ❌ Not product-specific
- Potential: ❌ Low value
- **Recommendation**: "Reject"
- **Fit Tags**: (none)

## Common Tasks

### Task 1: Find High-Value Keywords
1. Enter batch mode
2. Paste your keyword list
3. Look for results with **90-100 scores**
4. These are your "Add to Shared Lexicon" candidates

### Task 2: Analyze for Specific Product
1. Select different product from dropdown
2. Analyze same keyword
3. Compare scores across products
4. See how product context affects scoring

### Task 3: Monitor Competitors
1. Collect competitor keywords
2. Paste in batch mode
3. See how competitor terms score
4. Look for high-scorers you're missing

### Task 4: Build Your Shared Lexicon
1. Analyze your core keywords
2. Filter results by recommendation type
3. Use "Watch" list for emerging terms
4. Switch to **⚙️ Manage Lexicons** tab
5. Add high-scoring keywords to shared categories

## Key Concepts (30 sec)

### Score Components
- **0-29**: Very Poor (don't use)
- **30-49**: Poor (probably not suitable)
- **50-69**: Fair (monitor / consider for niche)
- **70-89**: Good (strong candidates)
- **90-100**: Excellent (definite adds)

### Recommendations
- **Add to Shared**: B2B-relevant across products
- **Add to Product**: Specific to this product
- **Watch Only**: Emerging or borderline
- **Reject**: Not suitable

### Fit Tags Explained
- **Ads** = High commercial intent, use in PPC
- **SEO** = Good for organic search
- **Product** = Directly product-relevant
- **Watch** = Future potential, monitor

## What's Happening Under the Hood?

The analyzer checks keywords against:
1. **B2B Patterns** - Looking for business intent
2. **Precision Rules** - How specific is the term?
3. **Scenario Keywords** - Is it relevant to common use cases?
4. **Compliance Terms** - Does it match standards/specs?
5. **Product Specificity** - How relevant to this product?
6. **Market Potential** - Is there demand for this term?

Each dimension has a point value. Higher total = better keyword.

## Next Steps

### After Quick Start
1. ✅ Explore batch analysis with your own keywords
2. ✅ Compare same keyword across different products
3. ✅ Review competitor keywords
4. ✅ Switch to Management Panel (⚙️ tab)
5. ✅ Add high-scoring keywords to lexicons

### Advanced Usage
- Read [ANALYZER_GUIDE.md](./ANALYZER_GUIDE.md) for full docs
- Explore [ANALYZER_EXAMPLES.tsx](./ANALYZER_EXAMPLES.tsx) for code examples
- Check [analysisConfig.ts](./src/utils/analysisConfig.ts) for scoring tuning

## Tips

✨ **Pro Tips:**
- Keywords with underscores (thermal_efficiency) score higher than spaces
- Batch mode is fastest for competitive analysis
- "Watch Only" keywords are profitable indicators
- Different products score keywords differently (use that!)
- High scores across all products = shared lexicon candidate

🔄 **Workflow:**
1. Analyze keywords
2. Review recommendations
3. Go to Management Panel
4. Add recommended keywords to lexicons
5. Repeat step 1 with new keywords

## Getting Help

- **Scoring too low?** Check which dimensions are weak
- **All keywords rejected?** Might need to update REJECT_KEYWORDS
- **Unexpected scores?** Review analysisRules.ts patterns
- **Need different weights?** Try different strategy presets

---

**That's it!** You've completed the keyword analyzer quick start. 🎉

For more details, see:
- 📖 [Full Guide](./ANALYZER_GUIDE.md)
- 💡 [Examples](./ANALYZER_EXAMPLES.tsx)
- ⚙️ [Configuration](./src/utils/analysisConfig.ts)
