# Keyword Analyzer Component Documentation

## Overview

The **KeywordAnalyzer** component provides a professional UI for analyzing keywords according to B2B insulation industry rules. It integrates with the lexicon state management and scoring engine to provide real-time keyword analysis.

## Features

### 1. Single Keyword Analysis
- Analyze one keyword at a time
- Immediate results with score breakdown
- Press Enter or click "Analyze" button

### 2. Batch Analysis
- Upload multiple keywords (one per line)
- Process entire lists of keywords
- View aggregate statistics

### 3. Product Selection
- Choose target product (rockwool, fiberglass, etc.)
- Results contextualized for selected product
- Easy product dropdown switching

### 4. Results Statistics
- Total keywords analyzed
- High-scoring keywords (70+)
- Breakdown by recommendation type:
  - Add to Shared Lexicon
  - Add to Product Lexicon
  - Watch Only
  - Reject

### 5. Detailed Result Display
Each analyzed keyword shows:
- **Score Gauge** - Visual representation (0-100)
- **Dimension Breakdown** - All 6 scoring dimensions with rationales
- **Summary Badges** - Quick insights including:
  - Product Match Level (Strong/Partial/Weak)
  - Fit Tags (Ads/SEO/Product/Watch)
  - Recommendation (Add/Watch/Reject)
- **Detailed Rationale** - Human-readable explanation for recommendation

## Component Props

```typescript
interface KeywordAnalyzerProps {
  defaultProduct?: string;  // Default product to analyze (default: 'rockwool')
}
```

## Usage

### Basic Integration

```typescript
import KeywordAnalyzer from './components/KeywordAnalyzer';
import { LexiconProvider } from './context/LexiconContext';

function App() {
  return (
    <LexiconProvider defaultProducts={['rockwool', 'fiberglass']}>
      <KeywordAnalyzer defaultProduct="rockwool" />
    </LexiconProvider>
  );
}
```

### With Custom Products

```typescript
<LexiconProvider defaultProducts={['rockwool', 'fiberglass', 'cellulose']}>
  <KeywordAnalyzer defaultProduct="cellulose" />
</LexiconProvider>
```

## Analysis Flow

1. **User Enters Keyword(s)**
   - Single mode: Type in input field
   - Batch mode: Paste multiple keywords (newline-separated)

2. **Product Selection**
   - Choose target product from dropdown
   - Contextualizes results to product workspace

3. **Analysis Execution**
   - Engine evaluates all 6 dimensions:
     - B2B Intent (25 pts)
     - Precision (20 pts)
     - Scenario (20 pts)
     - Spec/Compliance (20 pts)
     - Product Specificity (10 pts)
     - Potential (5 pts)
   - Calculates weighted score (0-100)
   - Determines product match level
   - Assigns fit tags
   - Generates lexicon recommendation

4. **Results Display**
   - Shows individual results with breakdowns
   - Updates statistics
   - Allows clearing and new analysis

## Example Keywords

### High-Scoring (70+)
- "thermal_efficiency" - Strong B2B intent, high precision
- "fire_resistance_rating" - Compliance focus, specific
- "R-value_performance" - Product-specific specification

### Medium-Scoring (40-70)
- "energy_savings" - B2B relevant but somewhat generic
- "installation_guide" - Scenario-relevant, watch list
- "material_properties" - Broad, needs product context

### Low-Scoring (<40)
- "cheap" - Doesn't match B2B intent
- "best_quality" - Generic marketing fluff
- "popular" - No B2B or product specificity

## Result Interpretation

### Score Ranges
- **90-100 (Excellent)**: Add to shared - highly relevant B2B keyword
- **70-89 (Good)**: Add to product - strong product-specific signal
- **50-69 (Fair)**: Watch only - monitor for future relevance
- **<50 (Poor)**: Reject - not suitable for lexicon

### Recommendations
- **Add to Shared**: B2B-relevant, useful across products
- **Add to Product**: Product-specific, high commercial intent
- **Watch Only**: Border-line, needs monitoring
- **Reject**: Not suitable for keyword targeting

### Product Match Levels
- **Strong**: Directly matches product category/specifications
- **Partial**: Related to product but not primary focus
- **Weak**: Only tangentially related to product

### Fit Tags
- **Ads**: Suitable for paid search advertising
- **SEO**: Good for organic search optimization
- **Product**: Directly product-relevant
- **Watch**: Monitor for future potential

## Advanced Features

### Statistics Dashboard
Real-time statistics show:
- Total keywords analyzed
- High-scoring results count
- Breakdown by recommendation
- Quick overview of lexicon updates needed

### Batch Processing
Process lists of keywords efficiently:
1. Paste keywords in batch mode (one per line)
2. Click "Analyze"
3. Review aggregate statistics
4. View individual results

### Result Management
- **Clear Results**: Remove all analyzed keywords
- **View Details**: Expand each result for full breakdown
- **Export Ready**: Results structure ready for external use

## Error Handling

### Empty Keyword
- "Analyze" button disabled if no keyword entered
- Clear error messaging

### Product Not Found
- Dropdown shows available products
- Graceful fallback to first available product

### Analysis Errors
- Error message displayed above input
- Doesn't dismiss previous results
- Allows retry

## Performance Notes

### Single Analysis
- Immediate results (<100ms)
- All 6 dimensions evaluated

### Batch Analysis
- Processes multiple keywords efficiently
- Real-time updates to statistics
- Can handle 100+ keywords in batch

### Result Display
- Virtualization recommended for 500+ results
- Current implementation suitable for typical usage (10-100 keywords)

## Integration Points

### With LexiconManagementPanel
- Complementary tool for lexicon management
- Can use "Add to Shared" recommendations to update lexicons
- Bidirectional workflow:
  1. Manage core lexicons in Management Panel
  2. Analyze keywords in Analyzer
  3. Review recommendations
  4. Update lexicons based on recommendations

### With useKeywordAnalysis Hook
- All analysis logic delegated to hook
- Supports filtering results post-analysis
- Enables custom UI implementations

## Customization

### Change Default Product
```typescript
<KeywordAnalyzer defaultProduct="fiberglass" />
```

### Add More Products
```typescript
<LexiconProvider defaultProducts={[
  'rockwool',
  'fiberglass',
  'cellulose',
  'foam',
  'mineral_fiber'
]}>
  <KeywordAnalyzer />
</LexiconProvider>
```

### Styling Customization
- KeywordAnalyzer uses CSS Module (KeywordAnalyzer.module.css)
- Modify color scheme, spacing, or layout as needed
- All theme colors centralized in .module.css file

## Tips & Best Practices

1. **Analyze Current Keywords First**
   - See where existing keywords score
   - Identify gaps in shared lexicon

2. **Use Batch Mode for Competitive Analysis**
   - Paste competitor keywords
   - Identify patterns in scoring

3. **Review "Watch Only" Keywords**
   - Periodic check for emerging trends
   - Monitor market terminology changes

4. **Leverage Recommendations**
   - Add high-scoring keywords to lexicons
   - Update product-specific lexicons based on "Add to Product" recommendations

5. **Compare Products**
   - Same keyword might score differently for different products
   - Use to understand product positioning

## Troubleshooting

### No Results Showing
- Ensure lexicons are populated in Management Panel
- Empty lexicons may lower scores for all keywords

### Unexpected Low Scores
- Check product specificity rules in analysisRules.ts
- Review dimension weights in analysisConfig.ts
- Verify keyword doesn't match reject patterns

### All Keywords Getting Rejected
- Likely issue: reject keywords list too broad
- Update REJECT_KEYWORDS in analysisRules.ts
- Use less restrictive matching patterns

## Next Steps

1. Populate lexicons with industry terms
2. Analyze competitor keywords
3. Build shared lexicon from high-scoring results
4. Create product-specific lexicons based on recommendations
5. Monitor "watch only" keywords for trends
6. Export analysis results for team review

---

**Last Updated**: Latest Implementation
**Version**: 1.0
