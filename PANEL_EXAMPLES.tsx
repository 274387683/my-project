/**
 * LEXICON MANAGEMENT PANEL - USAGE EXAMPLES
 * Copy these examples to integrate the panel into your app
 */

import React from 'react';
import { LexiconProvider, useLexicon } from './context/LexiconContext';
import LexiconManagementPanel from './components/LexiconManagementPanel';

// ============================================================================
// Example 1: Basic Setup (Recommended)
// ============================================================================

export function AppBasic() {
  return (
    <LexiconProvider defaultProducts={['rockwool', 'fiberglass']}>
      <LexiconManagementPanel defaultProduct="rockwool" />
    </LexiconProvider>
  );
}

// ============================================================================
// Example 2: With Multiple Products
// ============================================================================

export function AppMultiProduct() {
  return (
    <LexiconProvider 
      defaultProducts={[
        'rockwool',
        'fiberglass',
        'aluminum',
        'rubber_foam',
        'polystyrene'
      ]}
    >
      <LexiconManagementPanel defaultProduct="rockwool" />
    </LexiconProvider>
  );
}

// ============================================================================
// Example 3: Panel with Additional Sections
// ============================================================================

export function AppWithTabs() {
  const [activeTab, setActiveTab] = React.useState<'lexicon' | 'results'>('lexicon');

  return (
    <LexiconProvider defaultProducts={['rockwool', 'fiberglass']}>
      <div style={{ display: 'flex', minHeight: '100vh' }}>
        {/* Navigation */}
        <nav style={{ padding: '20px', background: '#f5f5f5', minWidth: '200px' }}>
          <h2>Navigation</h2>
          <button
            onClick={() => setActiveTab('lexicon')}
            style={{
              display: 'block',
              width: '100%',
              padding: '10px',
              marginBottom: '10px',
              background: activeTab === 'lexicon' ? '#667eea' : '#ddd',
              color: activeTab === 'lexicon' ? 'white' : 'black',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
            }}
          >
            Lexicon Management
          </button>
          <button
            onClick={() => setActiveTab('results')}
            style={{
              display: 'block',
              width: '100%',
              padding: '10px',
              background: activeTab === 'results' ? '#667eea' : '#ddd',
              color: activeTab === 'results' ? 'white' : 'black',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
            }}
          >
            Results
          </button>
        </nav>

        {/* Content */}
        <main style={{ flex: 1 }}>
          {activeTab === 'lexicon' && <LexiconManagementPanel />}
          {activeTab === 'results' && <ResultsSection />}
        </main>
      </div>
    </LexiconProvider>
  );
}

function ResultsSection() {
  const { state, getAllProducts } = useLexicon();
  const products = getAllProducts();

  return (
    <div style={{ padding: '40px' }}>
      <h2>Lexicon Summary</h2>

      <section style={{ marginBottom: '40px' }}>
        <h3>Shared Lexicon</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '20px' }}>
          {Object.entries(state.shared).map(([category, items]) => (
            <div key={category} style={{ padding: '15px', background: '#f5f5f5', borderRadius: '8px' }}>
              <h4>{category}</h4>
              <p>{items.length} terms</p>
              {items.length > 0 && (
                <ul style={{ margin: '10px 0', paddingLeft: '20px' }}>
                  {items.slice(0, 3).map(item => (
                    <li key={item.id}>{item.label}</li>
                  ))}
                  {items.length > 3 && <li>... and {items.length - 3} more</li>}
                </ul>
              )}
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3>Product Lexicons</h3>
        {products.map(product => (
          <div key={product} style={{ marginBottom: '30px', padding: '20px', background: '#f0f8ff', borderRadius: '8px' }}>
            <h4>{product.charAt(0).toUpperCase() + product.slice(1)}</h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '15px' }}>
              {Object.entries(state.products[product]).map(([category, items]) => (
                <div key={category} style={{ padding: '10px', background: 'white', borderRadius: '4px' }}>
                  <p><strong>{category}</strong>: {items.length} terms</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

// ============================================================================
// Example 4: Panel with Export/Import
// ============================================================================

export function AppWithPersistence() {
  const handleExport = (state: any) => {
    const json = JSON.stringify(state, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lexicon-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
  };

  return (
    <LexiconProvider defaultProducts={['rockwool', 'fiberglass']}>
      <div>
        <div style={{ 
          padding: '20px', 
          background: '#f5f5f5', 
          marginBottom: '20px',
          textAlign: 'right'
        }}>
          {/* Export button would connect to actual export logic */}
          <button
            onClick={() => {
              // In real implementation, get state from context
              alert('Export functionality: Save lexicon to JSON file');
            }}
            style={{
              padding: '10px 20px',
              background: '#48bb78',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
            }}
          >
            💾 Export Lexicon
          </button>
        </div>
        <LexiconManagementPanel defaultProduct="rockwool" />
      </div>
    </LexiconProvider>
  );
}

// ============================================================================
// Example 5: Side-by-Side with Keyword Scorer
// ============================================================================

export function AppWithScorer() {
  return (
    <LexiconProvider defaultProducts={['rockwool', 'fiberglass']}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', maxWidth: '1600px', margin: '0 auto' }}>
        {/* Left: Lexicon Management */}
        <div>
          <h2 style={{ marginTop: 0 }}>📚 Lexicon Manager</h2>
          <LexiconManagementPanel defaultProduct="rockwool" />
        </div>

        {/* Right: Scorer Using Lexicon */}
        <div style={{ background: 'white', padding: '30px', borderRadius: '12px', height: 'fit-content', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
          <h2 style={{ marginTop: 0 }}>🎯 Keyword Scorer</h2>
          <KeywordScorerExample />
        </div>
      </div>
    </LexiconProvider>
  );
}

function KeywordScorerExample() {
  const [text, setText] = React.useState('');
  const [scores, setScores] = React.useState<Record<string, number>>({});
  const { getSharedCategory, getProductCategory } = useLexicon();

  const handleScore = () => {
    const sharedTerms = [
      ...getSharedCategory('intent'),
      ...getSharedCategory('standards'),
    ];

    const textLower = text.toLowerCase();
    const newScores: Record<string, number> = {};

    sharedTerms.forEach(term => {
      if (textLower.includes(term.label.toLowerCase())) {
        newScores[term.label] = (term.score || 0) + 1;
      }
    });

    setScores(newScores);
  };

  return (
    <div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Enter text to score..."
        style={{
          width: '100%',
          minHeight: '150px',
          padding: '10px',
          border: '1px solid #ddd',
          borderRadius: '4px',
          fontFamily: 'monospace',
          marginBottom: '10px',
        }}
      />
      <button
        onClick={handleScore}
        style={{
          width: '100%',
          padding: '10px',
          background: '#667eea',
          color: 'white',
          border: 'none',
          borderRadius: '4px',
          cursor: 'pointer',
          marginBottom: '20px',
        }}
      >
        Score Text
      </button>

      {Object.keys(scores).length > 0 && (
        <div>
          <h3>Score Results</h3>
          <ul>
            {Object.entries(scores).map(([term, score]) => (
              <li key={term}>
                {term}: {score}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Example 6: Custom Hook for Enhanced Features
// ============================================================================

/**
 * Custom hook to track changes in lexicon
 */
function useLexiconChanges() {
  const [changes, setChanges] = React.useState<Array<{
    timestamp: Date;
    action: string;
    product?: string;
    category: string;
    term: string;
  }>>([]);

  const { state } = useLexicon();

  const addChange = (action: string, product: string | undefined, category: string, term: string) => {
    setChanges(prev => [...prev, {
      timestamp: new Date(),
      action,
      product,
      category,
      term,
    }]);
  };

  return { changes, addChange };
}

export function AppWithChangeTracking() {
  const changes = useLexiconChanges();

  return (
    <LexiconProvider defaultProducts={['rockwool', 'fiberglass']}>
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px', margin: '20px' }}>
        <LexiconManagementPanel defaultProduct="rockwool" />
        <div style={{ background: 'white', padding: '20px', borderRadius: '8px', height: 'fit-content' }}>
          <h3>Recent Changes</h3>
          <p style={{ color: '#999' }}>Change tracking component would go here</p>
        </div>
      </div>
    </LexiconProvider>
  );
}

// ============================================================================
// Example 7: Full-Featured Application
// ============================================================================

export function FullApp() {
  return (
    <LexiconProvider defaultProducts={['rockwool', 'fiberglass', 'aluminum']}>
      <div style={{ minHeight: '100vh', background: '#f5f7fa' }}>
        {/* Header */}
        <header style={{ 
          background: 'white', 
          padding: '20px 40px', 
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
          borderBottom: '2px solid #667eea'
        }}>
          <h1 style={{ margin: 0, color: '#1a202c' }}>
            🔑 Keyword Scoring System
          </h1>
          <p style={{ margin: '5px 0 0 0', color: '#718096' }}>
            Manage your lexicons and score keywords
          </p>
        </header>

        {/* Main Content */}
        <main style={{ padding: '40px' }}>
          <LexiconManagementPanel defaultProduct="rockwool" />
        </main>

        {/* Footer */}
        <footer style={{ 
          background: '#1a202c', 
          color: 'white', 
          padding: '20px',
          textAlign: 'center',
          marginTop: '60px'
        }}>
          <p>© 2026 Keyword Scoring App - Lexicon Manager</p>
        </footer>
      </div>
    </LexiconProvider>
  );
}

// ============================================================================
// Export for use
// ============================================================================

export default AppBasic;
