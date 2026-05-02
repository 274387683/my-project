/**
 * Keyword Analyzer Usage Examples
 * Common use cases and workflows
 */

/**
 * Example 1: Basic Single Keyword Analysis
 * Analyze one keyword and see the result
 */
export const example1_singleKeywordAnalysis = `
import React, { useState } from 'react';
import { useLexicon } from '../context/LexiconContext';
import { useKeywordAnalysis } from '../hooks/useKeywordAnalysis';
import KeywordAnalysisResult from '../components/KeywordAnalysisResult';

function AnalyzeSingleKeyword() {
  const lexicon = useLexicon();
  const analysis = useKeywordAnalysis();
  const [keyword, setKeyword] = useState('');

  const handleAnalyze = () => {
    if (!keyword) return;
    
    analysis.analyze({
      keyword,
      product: 'rockwool',
      sharedLexicon: lexicon.state.shared,
      productLexicon: lexicon.state.products.rockwool,
    });
  };

  return (
    <div>
      <input
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        placeholder="Enter keyword"
      />
      <button onClick={handleAnalyze}>Analyze</button>
      
      {analysis.result && (
        <KeywordAnalysisResult result={analysis.result} />
      )}
    </div>
  );
}
`;

/**
 * Example 2: Batch Analysis Workflow
 * Analyze multiple keywords and view statistics
 */
export const example2_batchAnalysisWorkflow = `
import React, { useState } from 'react';
import { useLexicon } from '../context/LexiconContext';
import { useKeywordAnalysis } from '../hooks/useKeywordAnalysis';

function BatchAnalyzer() {
  const lexicon = useLexicon();
  const analysis = useKeywordAnalysis();
  const [keywords, setKeywords] = useState('');

  const handleBatchAnalyze = () => {
    const keywordList = keywords
      .split('\\n')
      .map(k => k.trim())
      .filter(k => k.length > 0);

    if (!keywordList.length) return;

    analysis.analyzeBatch(keywordList, {
      product: 'rockwool',
      sharedLexicon: lexicon.state.shared,
      productLexicon: lexicon.state.products.rockwool,
    });
  };

  // Get statistics
  const stats = {
    total: analysis.results.length,
    excellent: analysis.getHighScores(90).length,
    good: analysis.getHighScores(70).filter(r => r.bizScore < 90).length,
    fair: analysis.results.filter(r => r.bizScore < 70 && r.bizScore >= 50).length,
    poor: analysis.results.filter(r => r.bizScore < 50).length,
  };

  return (
    <div>
      <textarea
        value={keywords}
        onChange={(e) => setKeywords(e.target.value)}
        placeholder="Enter keywords (one per line)"
      />
      <button onClick={handleBatchAnalyze}>Analyze Batch</button>

      {analysis.results.length > 0 && (
        <div>
          <h3>Statistics</h3>
          <p>Total: {stats.total}</p>
          <p>Excellent (90+): {stats.excellent}</p>
          <p>Good (70-89): {stats.good}</p>
          <p>Fair (50-69): {stats.fair}</p>
          <p>Poor (<50): {stats.poor}</p>
        </div>
      )}
    </div>
  );
}
`;

/**
 * Example 3: Competitor Keyword Analysis
 * Analyze competitor keywords and identify opportunities
 */
export const example3_competitorAnalysis = `
import React, { useState } from 'react';
import { useLexicon } from '../context/LexiconContext';
import { useKeywordAnalysis } from '../hooks/useKeywordAnalysis';
import KeywordAnalysisResult from '../components/KeywordAnalysisResult';

function CompetitorKeywordAnalyzer() {
  const lexicon = useLexicon();
  const analysis = useKeywordAnalysis();
  const [competitor, setCompetitor] = useState('');

  // Competitor keywords (example data)
  const competitorKeywordLists = {
    owenscorning: [
      'fiberglass_batts',
      'energy_efficient_insulation',
      'R-value_calculator',
      'soundproof_insulation',
    ],
    knaufinsulation: [
      'mineral_fiber_insulation',
      'performance_ratings',
      'fire_safety_certification',
      'thermal_performance',
    ],
  };

  const handleAnalyzeCompetitor = () => {
    const keywords = competitorKeywordLists[competitor] || [];
    if (!keywords.length) return;

    analysis.analyzeBatch(keywords, {
      product: 'rockwool',
      sharedLexicon: lexicon.state.shared,
      productLexicon: lexicon.state.products.rockwool,
    });
  };

  // Get high-value keywords we're missing
  const highValueMissing = analysis.results.filter(
    result => result.bizScore >= 70 && 
    !lexicon.state.shared.core.some(item => 
      item.term.toLowerCase() === result.keyword.toLowerCase()
    )
  );

  return (
    <div>
      <select value={competitor} onChange={(e) => setCompetitor(e.target.value)}>
        <option value="">Select Competitor</option>
        <option value="owenscorning">Owens Corning</option>
        <option value="knaufinsulation">Knauf Insulation</option>
      </select>
      <button onClick={handleAnalyzeCompetitor}>Analyze</button>

      {highValueMissing.length > 0 && (
        <div>
          <h3>High-Value Keywords We're Missing</h3>
          {highValueMissing.map(result => (
            <KeywordAnalysisResult key={result.keyword} result={result} />
          ))}
        </div>
      )}
    </div>
  );
}
`;

/**
 * Example 4: Product-Specific Analysis
 * Analyze keywords for each product lineup
 */
export const example4_productSpecificAnalysis = `
import React, { useState } from 'react';
import { useLexicon } from '../context/LexiconContext';
import { useKeywordAnalysis } from '../hooks/useKeywordAnalysis';

function MultiProductAnalyzer() {
  const lexicon = useLexicon();
  const analysis = useKeywordAnalysis();
  const [selectedProduct, setSelectedProduct] = useState('rockwool');

  const sampleKeywords = [
    'thermal_barrier',
    'fire_rating',
    'acoustic_insulation',
    'energy_code_compliance',
    'sustainability',
    'moisture_resistance',
    'installation_ease',
    'cost_effective',
  ];

  const handleAnalyzeForProduct = () => {
    analysis.analyzeBatch(sampleKeywords, {
      product: selectedProduct,
      sharedLexicon: lexicon.state.shared,
      productLexicon: lexicon.state.products[selectedProduct],
    });
  };

  const products = lexicon.getAllProducts();

  // Compare across products
  const compareKeywordAcrossProducts = (keyword) => {
    return products.map(product => {
      const result = analysis.analyze({
        keyword,
        product,
        sharedLexicon: lexicon.state.shared,
        productLexicon: lexicon.state.products[product],
      });
      return { product, score: result.bizScore };
    });
  };

  return (
    <div>
      <select 
        value={selectedProduct} 
        onChange={(e) => setSelectedProduct(e.target.value)}
      >
        {products.map(p => (
          <option key={p} value={p}>{p}</option>
        ))}
      </select>
      <button onClick={handleAnalyzeForProduct}>
        Analyze for {selectedProduct}
      </button>

      {analysis.results.length > 0 && (
        <div>
          <h3>Product-Specific Results</h3>
          {analysis.results.map(result => (
            <div key={result.keyword}>
              <h4>{result.keyword}: {result.bizScore}</h4>
              <p>Recommendation: {result.lexiconRecommendation}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
`;

/**
 * Example 5: High-Value Keywords Only
 * Focus on keywords that score high enough for lexicon
 */
export const example5_highValueKeywordsFilter = `
import React, { state } from 'react';
import { useLexicon } from '../context/LexiconContext';
import { useKeywordAnalysis } from '../hooks/useKeywordAnalysis';
import KeywordAnalysisResult from '../components/KeywordAnalysisResult';

function HighValueKeywordsList() {
  const lexicon = useLexicon();
  const analysis = useKeywordAnalysis();

  // Get only keywords that should be added to lexicons
  const lexiconCandidates = analysis.results.filter(
    r => r.lexiconRecommendation === 'add_to_shared' ||
         r.lexiconRecommendation === 'add_to_product'
  );

  // Further segment by type
  const sharedLexiconKeywords = analysis.getByRecommendation('add_to_shared');
  const productLexiconKeywords = analysis.getByRecommendation('add_to_product');

  return (
    <div>
      <section>
        <h2>Shared Lexicon Candidates ({sharedLexiconKeywords.length})</h2>
        {sharedLexiconKeywords.map(result => (
          <div key={result.keyword}>
            <KeywordAnalysisResult result={result} />
            <button onClick={() => {
              lexicon.addSharedItemToCategory('core', {
                term: result.keyword,
                relevance: 'high',
                b2bIntent: true,
              });
            }}>
              Add to Shared Lexicon
            </button>
          </div>
        ))}
      </section>

      <section>
        <h2>Product Lexicon Candidates ({productLexiconKeywords.length})</h2>
        {productLexiconKeywords.map(result => (
          <div key={result.keyword}>
            <KeywordAnalysisResult result={result} />
            <button onClick={() => {
              lexicon.addProductItemToCategory('rockwool', 'core', {
                term: result.keyword,
                relevance: 'medium',
                b2bIntent: true,
              });
            }}>
              Add to Product Lexicon
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
`;

/**
 * Example 6: By Fit Tag Analysis
 * Segment keywords by their use case (Ads, SEO, Product, Watch)
 */
export const example6_fitTagSegmentation = `
import React, { state } from 'react';
import { useKeywordAnalysis } from '../hooks/useKeywordAnalysis';
import KeywordAnalysisResult from '../components/KeywordAnalysisResult';

function FitTagSegmentedView() {
  const analysis = useKeywordAnalysis();

  const adKeywords = analysis.getByFitTag('Ads');
  const seoKeywords = analysis.getByFitTag('SEO');
  const productKeywords = analysis.getByFitTag('Product');
  const watchKeywords = analysis.getByFitTag('Watch');

  return (
    <div>
      <section>
        <h2>🎯 Ads Keywords ({adKeywords.length})</h2>
        <p>High commercial intent, good for paid search</p>
        {adKeywords.map(r => (
          <KeywordAnalysisResult key={r.keyword} result={r} />
        ))}
      </section>

      <section>
        <h2>📊 SEO Keywords ({seoKeywords.length})</h2>
        <p>Organic search optimization targets</p>
        {seoKeywords.map(r => (
          <KeywordAnalysisResult key={r.keyword} result={r} />
        ))}
      </section>

      <section>
        <h2>🏷️ Product Keywords ({productKeywords.length})</h2>
        <p>Directly product-relevant terms</p>
        {productKeywords.map(r => (
          <KeywordAnalysisResult key={r.keyword} result={r} />
        ))}
      </section>

      <section>
        <h2>👁️ Watch Keywords ({watchKeywords.length})</h2>
        <p>Monitor for future opportunities</p>
        {watchKeywords.map(r => (
          <KeywordAnalysisResult key={r.keyword} result={r} />
        ))}
      </section>
    </div>
  );
}
`;

/**
 * Example 7: Custom Scoring Strategy
 * Use alternative scoring strategies for specialized analysis
 */
export const example7_customScoringStrategy = `
import React, { useState } from 'react';
import { useLexicon } from '../context/LexiconContext';
import { useKeywordAnalysis } from '../hooks/useKeywordAnalysis';
import { STRATEGY_PRESETS } from '../utils/analysisConfig';

function StrategyBasedAnalyzer() {
  const lexicon = useLexicon();
  const analysis = useKeywordAnalysis();
  const [strategy, setStrategy] = useState('balanced');

  const keywords = [
    'thermal_efficiency',
    'fire_resistance',
    'cost_effective',
    'sustainable_materials',
    'installation_methods',
  ];

  const handleAnalyzeWithStrategy = () => {
    // Get the selected strategy
    const strategyConfig = STRATEGY_PRESETS[strategy];
    
    // Analyze with custom configuration
    analysis.analyzeBatch(keywords, {
      product: 'rockwool',
      sharedLexicon: lexicon.state.shared,
      productLexicon: lexicon.state.products.rockwool,
      scoringConfig: strategyConfig,
    });
  };

  return (
    <div>
      <select value={strategy} onChange={(e) => setStrategy(e.target.value)}>
        <option value="balanced">Balanced (All Dimensions)</option>
        <option value="aggressive_seo">Aggressive SEO (High Volume)</option>
        <option value="conservative">Conservative (High Precision)</option>
        <option value="product_focused">Product Focused (Specificity)</option>
        <option value="compliance_focused">Compliance Focused (Standards)</option>
      </select>
      <button onClick={handleAnalyzeWithStrategy}>
        Analyze with {strategy} Strategy
      </button>

      {analysis.results.length > 0 && (
        <div>
          <p>Strategy: {strategy}</p>
          <p>Average Score: {
            (analysis.results.reduce((sum, r) => sum + r.bizScore, 0) / 
             analysis.results.length).toFixed(1)
          }</p>
          <p>High Scorers (70+): {
            analysis.results.filter(r => r.bizScore >= 70).length
          }</p>
        </div>
      )}
    </div>
  );
}
`;

/**
 * Example 8: Emerging Trends Monitoring
 * Track keywords that move from Watch to concrete recommendations
 */
export const example8_trendMonitoring = `
import React, { useState, useEffect } from 'react';
import { useKeywordAnalysis } from '../hooks/useKeywordAnalysis';

function TrendMonitor() {
  const analysis = useKeywordAnalysis();
  const [previousResults, setPreviousResults] = useState({});

  useEffect(() => {
    // Store current results for next comparison
    const current = {};
    analysis.results.forEach(r => {
      current[r.keyword] = r.lexiconRecommendation;
    });
    setPreviousResults(current);
  }, [analysis.results]);

  // Keywords that moved UP in recommendation
  const trendingUp = analysis.results.filter(result => {
    const previous = previousResults[result.keyword];
    if (!previous) return false;
    
    const recommendationOrder = [
      'reject',
      'watch_only',
      'add_to_product',
      'add_to_shared'
    ];
    
    return recommendationOrder.indexOf(result.lexiconRecommendation) >
           recommendationOrder.indexOf(previous);
  });

  // Keywords that moved DOWN in recommendation
  const trendingDown = analysis.results.filter(result => {
    const previous = previousResults[result.keyword];
    if (!previous) return false;
    
    const recommendationOrder = [
      'reject',
      'watch_only',
      'add_to_product',
      'add_to_shared'
    ];
    
    return recommendationOrder.indexOf(result.lexiconRecommendation) <
           recommendationOrder.indexOf(previous);
  });

  return (
    <div>
      <section>
        <h2>📈 Trending Up</h2>
        {trendingUp.map(r => (
          <div key={r.keyword}>
            {r.keyword}: {previousResults[r.keyword]} → {r.lexiconRecommendation}
          </div>
        ))}
      </section>

      <section>
        <h2>📉 Trending Down</h2>
        {trendingDown.map(r => (
          <div key={r.keyword}>
            {r.keyword}: {previousResults[r.keyword]} → {r.lexiconRecommendation}
          </div>
        ))}
      </section>
    </div>
  );
}
`;

export const examples = [
  { title: 'Basic Single Keyword Analysis', code: example1_singleKeywordAnalysis },
  { title: 'Batch Analysis Workflow', code: example2_batchAnalysisWorkflow },
  { title: 'Competitor Keyword Analysis', code: example3_competitorAnalysis },
  { title: 'Product-Specific Analysis', code: example4_productSpecificAnalysis },
  { title: 'High-Value Keywords Filter', code: example5_highValueKeywordsFilter },
  { title: 'Fit Tag Segmentation', code: example6_fitTagSegmentation },
  { title: 'Custom Scoring Strategy', code: example7_customScoringStrategy },
  { title: 'Emerging Trends Monitoring', code: example8_trendMonitoring },
];

export default examples;
