# Lexicon Management Panel

## Overview

A professional, full-featured lexicon management panel with clean UI for editing shared and product-specific lexicons.

## Features

✅ **Two Main Sections**
- **Shared Lexicon** - Global keywords applicable to all products
- **Product Lexicon** - Product-specific keywords (rockwool, fiberglass, etc.)

✅ **Category Organization**
- Shared categories: intent, standards, applications, specs
- Product categories: core, standards, applications, specs

✅ **Term Management**
- Multiline text editing with one term per line
- Add terms by typing and saving
- Remove individual terms with one click
- Edit existing terms

✅ **Clean UI**
- Two-column responsive layout
- Tab-based category selection
- Easy product switcher
- Real-time state updates
- Smooth animations and transitions

## Usage

### Basic Integration

```typescript
import { LexiconProvider } from './context/LexiconContext';
import LexiconManagementPanel from './components/LexiconManagementPanel';

function App() {
  return (
    <LexiconProvider defaultProducts={['rockwool', 'fiberglass']}>
      <LexiconManagementPanel defaultProduct="rockwool" />
    </LexiconProvider>
  );
}
```

### In the Panel

#### Shared Lexicon Section
1. Click a category tab (Intent, Standards, Applications, Specs)
2. Click **✎ Edit Terms** button
3. Enter terms, one per line
4. Click **✓ Save** to update or **✕ Cancel** to discard
5. Or click **✕** on individual terms to remove them

#### Product Lexicon Section
1. Select a product from dropdown
2. Click a category tab (Core, Standards, Applications, Specs)
3. Same editing workflow as Shared Lexicon

## Component Structure

```
LexiconManagementPanel (main container)
├── SharedLexiconPanel (shared section)
│   └── CategoryEditor (term editor)
└── ProductLexiconPanel (product section)
    └── CategoryEditor (term editor)
```

## Props

### LexiconManagementPanel

```typescript
interface LexiconManagementPanelProps {
  defaultProduct?: string;  // Default selected product (default: 'rockwool')
}
```

## How It Works

### State Management

All changes are saved directly to the app state via the `useLexicon` hook:

```typescript
// Adding a new term
lexicon.addSharedItem(category, 'new_term', { score: 0 });

// Removing a term
lexicon.deleteSharedItem(category, itemId);

// Product terms
lexicon.addProductItem(product, category, 'term', { score: 0 });
lexicon.deleteProductItem(product, category, itemId);
```

### Edit Workflow

1. **View Mode** (default)
   - Shows all terms in a list
   - One-click removal with ✕ button
   - Click "✎ Edit Terms" to enter edit mode

2. **Edit Mode**
   - Multiline textarea showing all terms
   - One term per line
   - Click "✓ Save" to apply changes
   - Changes are synced with app state
   - Click "✕ Cancel" to discard changes

3. **Sync Logic**
   - **New terms** (in textarea but not in state) → Added to state
   - **Removed terms** (in state but not in textarea) → Deleted from state
   - **Unchanged terms** → Remain as-is

## Styling

Uses CSS Modules for scoped styling:
- Gradient backgrounds
- Smooth transitions
- Responsive layout
- Mobile-friendly

### Color Scheme

- Primary: `#667eea` (purple)
- Secondary: `#764ba2` (deep purple)
- Success: `#48bb78` (green)
- Danger: `#c53030` (red)
- Background: `#f7fafc` (light)
- Text: `#2d3748` (dark)

## Responsive Design

- **Desktop (1024px+)** - Two column layout
- **Tablet (768px-1023px)** - Single column, side by side within section
- **Mobile (<768px)** - Full width, stacked layout

## Performance

- Lazy rendering of category editors
- Efficient term list rendering
- Memoized selectors prevent unnecessary re-renders
- CSS-in-JS modules for scoped styles

## Data Structure

Each term stored as:
```typescript
interface LexiconItem {
  id: string;              // Unique identifier
  label: string;           // Term text (what user enters)
  score?: number;          // Default score (0)
  description?: string;    // Optional description
  metadata?: Record<...>; // Extensible metadata
}
```

## Terminal Format

Terms are stored one per line. When editing:

```
thermal_efficiency
fire_resistance
sound_dampening
cost_effective
durability
```

Each line becomes a separate term with its own ID.

## State Persistence

Currently, state is stored in React's `useState` hook. To add persistence:

```typescript
// In a useEffect hook
useEffect(() => {
  localStorage.setItem('lexicon', JSON.stringify(state));
}, [state]);

// On load
useEffect(() => {
  const saved = localStorage.getItem('lexicon');
  if (saved) {
    // Restore state
  }
}, []);
```

## Text Editing Tips

### Multi-line Entry
```
term1
term2
term3
```

### Whitespace Handling
- Leading/trailing whitespace is automatically trimmed
- Empty lines are ignored
- Duplicates are prevented (if term exists, it's not added twice during save)

### Editing Existing Terms
1. Click "✎ Edit Terms"
2. Modify or remove terms
3. Save changes
4. New terms are added, removed terms are deleted

## Category Guide

### Shared Lexicon Categories

**Intent** - User goals or intentions
- Example: thermal_efficiency, cost_reduction, durability

**Standards** - Industry or regulatory standards
- Example: ISO_6946, EN_13162, ASTM_E84

**Applications** - Use cases or applications
- Example: building_insulation, industrial_furnace, pipeline

**Specs** - Technical specifications or properties
- Example: fire_rating_A1, melting_point_1000c, density_80

### Product Lexicon Categories

**Core** - Core product characteristics
- Example: Mineral_Wool, Fire_Resistant, Lightweight

**Standards** - Product-specific standards
- Example: EN_13162, BS_3958

**Applications** - Specific applications for this product
- Example: Industrial_Furnace, Building_Construction

**Specs** - Product specifications
- Example: Density_80-150kg/m3, Melting_Point_1000C

## Future Enhancements

- [ ] Bulk import (CSV/JSON)
- [ ] Bulk export
- [ ] Search within terms
- [ ] Sort terms alphabetically
- [ ] Score editor for terms
- [ ] Multiple term selection
- [ ] Drag-and-drop reordering
- [ ] Term history/undo
- [ ] Duplicate detection
- [ ] Term validation

## Troubleshooting

**Terms not saving?**
- Check browser console for errors
- Verify LexiconProvider is wrapping the component
- Ensure useLexicon() hook has access to context

**Category tab not working?**
- Refresh the page
- Check that product exists for product lexicon
- Verify category name is correct

**Textarea not updating?**
- Clear browser cache
- Check that terms are formatted one per line
- Remove any special characters if needed

## Integration Examples

### With Other Components

```typescript
import { useLexicon } from './context/LexiconContext';

function ScoringEngine() {
  const { getSharedCategory, getProductCategory } = useLexicon();

  const sharedTerms = getSharedCategory('intent');
  const productTerms = getProductCategory('rockwool', 'core');

  return (
    // Use terms for scoring logic
  );
}
```

### Combined View

```typescript
function App() {
  return (
    <LexiconProvider>
      <LexiconManagementPanel />
      <ScoringEngine />
      <Analytics />
    </LexiconProvider>
  );
}
```

---

**Ready to use!** The panel is fully functional and integrates seamlessly with the existing lexicon state system.
