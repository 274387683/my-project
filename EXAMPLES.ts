/**
 * EXAMPLES: Common Usage Patterns
 * Copy and adapt these examples for your app
 */

// ============================================================================
// Example 1: Initialize with Default Products
// ============================================================================

import { useLexiconState } from './hooks/useLexiconState';

const { state, addSharedItem, addProductItem } = useLexiconState({
  defaultProducts: ['rockwool', 'fiberglass'],
});

// ============================================================================
// Example 2: Add Items to Shared Lexicon
// ============================================================================

// Add a shared intent
addSharedItem('intent', 'thermal_loss_reduction', {
  description: 'Keywords related to reducing thermal energy loss',
  score: 8.5,
});

// Add a shared standard
addSharedItem('standards', 'ISO_6946', {
  description: 'Thermal resistance and related properties calculation',
  score: 9.0,
});

// ============================================================================
// Example 3: Add Product-Specific Items
// ============================================================================

// Add rockwool core characteristic
addProductItem('rockwool', 'core', 'Mineral Wool', {
  description: 'Made from volcanic rock fibers',
  score: 9.2,
});

// Add fiberglass application
addProductItem('fiberglass', 'applications', 'Building Insulation', {
  description: 'Used in walls, attics, and crawl spaces',
  score: 8.8,
});

// ============================================================================
// Example 4: Query Lexicon Data
// ============================================================================

const { getSharedCategory, getProductCategory, getAllProducts } = useLexiconState();

// Get all shared intents
const sharedIntents = getSharedCategory('intent');
console.log(`Found ${sharedIntents.length} shared intents`);

// Get all rockwool core items
const rockwoolCoreItems = getProductCategory('rockwool', 'core');
console.log('Rockwool core items:', rockwoolCoreItems);

// Get all products
const products = getAllProducts();
console.log('Available products:', products); // ['rockwool', 'fiberglass']

// ============================================================================
// Example 5: Update and Delete Items
// ============================================================================

const { updateSharedItem, deleteSharedItem, updateProductItem, deleteProductItem } = useLexiconState();

// Update score for a shared item
updateSharedItem('intent', 'thermal_loss_reduction', { score: 8.7 });

// Update product item description
updateProductItem('rockwool', 'core', 'item_id_123', {
  description: 'Updated description',
});

// Delete items
deleteSharedItem('intent', 'thermal_loss_reduction');
deleteProductItem('rockwool', 'core', 'item_id_123');

// ============================================================================
// Example 6: Add New Product at Runtime
// ============================================================================

const { addProduct, deleteProduct } = useLexiconState();

// Add new products (e.g., for future expansion)
addProduct('aluminum');
addProduct('rubber_foam');
addProduct('polystyrene');

// Add items to the new product
addProductItem('aluminum', 'core', 'Lightweight Metal', { score: 8.5 });

// Later, if needed, delete a product
deleteProduct('rubber_foam');

// ============================================================================
// Example 7: Working with State Directly
// ============================================================================

const { state } = useLexiconState();

console.log('Complete state:', state);

// Access shared lexicon
const sharedIntents = state.shared.intent;

// Access product lexicons
const rockwoolSpecs = state.products.rockwool.specs;
const fiberglassCoreItems = state.products.fiberglass.core;

// Iterate all products
Object.entries(state.products).forEach(([productName, productLexicon]) => {
  console.log(`Product: ${productName}`);
  console.log(`  Core items: ${productLexicon.core.length}`);
  console.log(`  Standards: ${productLexicon.standards.length}`);
});

// ============================================================================
// Example 8: React Context Integration
// ============================================================================

import { LexiconProvider, useLexicon } from './context/LexiconContext';

// Setup: Wrap your app
function AppRoot() {
  return (
    <LexiconProvider defaultProducts={['rockwool', 'fiberglass', 'aluminum']}>
      <YourApp />
    </LexiconProvider>
  );
}

// In any child component
function LexiconConsumer() {
  const {
    state,
    addSharedItem,
    addProductItem,
    getSharedCategory,
    getProductCategory,
    getAllProducts,
  } = useLexicon();

  return (
    <div>
      <button onClick={() => addSharedItem('intent', 'new_keyword', { score: 5 })}>
        Add Intent
      </button>
    </div>
  );
}

// ============================================================================
// Example 9: Bulk Add Multiple Items
// ============================================================================

const { addSharedItem } = useLexiconState();

const intentKeywords = [
  { label: 'insulation_efficiency', score: 9 },
  { label: 'temperature_control', score: 8 },
  { label: 'soundproofing', score: 7 },
  { label: 'fire_safety', score: 9 },
];

// Bulk add to shared lexicon
intentKeywords.forEach(({ label, score }) => {
  addSharedItem('intent', label, { score });
});

// ============================================================================
// Example 10: Search and Filter Pattern
// ============================================================================

const { getSharedCategory } = useLexiconState();

function searchByLabel(category: string, searchTerm: string) {
  const items = getSharedCategory(category);
  return items.filter((item) =>
    item.label.toLowerCase().includes(searchTerm.toLowerCase())
  );
}

function filterByScoreRange(category: string, min: number, max: number) {
  const items = getSharedCategory(category);
  return items.filter((item) => (item.score ?? 0) >= min && (item.score ?? 0) <= max);
}

// Usage
const thermalItems = searchByLabel('intent', 'thermal');
const highScoringItems = filterByScoreRange('standards', 8, 10);

// ============================================================================
// Example 11: Export State as JSON
// ============================================================================

const { state } = useLexiconState();

function exportLexiconAsJSON() {
  const json = JSON.stringify(state, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'lexicon-state.json';
  a.click();
}

// ============================================================================
// Example 12: Import State from JSON
// ============================================================================

// Note: This requires a custom hook to replace the entire state
// For now, you can add items one by one from imported data

function importLexiconFromJSON(jsonString: string) {
  try {
    const importedState = JSON.parse(jsonString);
    console.log('Imported state:', importedState);
    // Manually add items from importedState using addSharedItem, addProductItem
  } catch (error) {
    console.error('Failed to parse JSON:', error);
  }
}

// ============================================================================
// Example 13: Type-safe Item Creation
// ============================================================================

import { LexiconItem, createLexiconItem } from './types/lexicon';

// Using the factory function
const item: LexiconItem = createLexiconItem('Fire Resistance', {
  description: 'Resistance to high temperature exposure',
  score: 9.5,
});

// ============================================================================
// Example 14: Hook for Combining Multiple Lexicons
// ============================================================================

function useCombinedLexicon(product: string, category: string) {
  const { getSharedCategory, getProductCategory } = useLexiconState();

  const shared = getSharedCategory(category);
  const productSpecific = getProductCategory(product, category);

  // Merge them (product items override shared ones with same label)
  const combined = [
    ...shared,
    ...productSpecific.filter(
      (p) => !shared.find((s) => s.label === p.label)
    ),
  ];

  return combined;
}

// Usage
const combinedItems = useCombinedLexicon('rockwool', 'standards');
