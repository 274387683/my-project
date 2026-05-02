# 🚀 Lexicon Management Panel - Quick Reference

## 5-Second Summary

✅ **New Component:** `LexiconManagementPanel.tsx` (304 lines)  
✅ **Professional UI** with two sections for sharing and product lexicons  
✅ **Multiline term editor** - one term per line  
✅ **Real-time state sync** - changes apply immediately  
✅ **Ready to use** - just run `npm run dev`

---

## Get Started (30 seconds)

```bash
# 1. Run the app
npm run dev

# 2. Open browser
# http://localhost:5173

# 3. Try it:
# - Click "✎ Edit Terms" on any category
# - Enter terms, one per line
# - Click "✓ Save"
# - See terms appear in the list
```

---

## What You See

```
┌─────────────────────────────────────────────────────────┐
│  📚 Lexicon Management                                  │
├──────────────────────┬──────────────────────────────────┤
│ 🌍 SHARED LEXICON    │ 🏭 PRODUCT LEXICON             │
│ (4 categories)       │ (4 categories per product)       │
│                      │                                  │
│ [Tabs: Intent...]    │ [Dropdown: rockwool ▼]          │
│ [Tabs: Core...]      │                                  │
│ [Terms List]         │ [Terms List]                     │
│ [✎ Edit Button]      │ [✎ Edit Button]                 │
└──────────────────────┴──────────────────────────────────┘
```

---

## Basic Operations

### Add a Term
1. Click category (Intent, Standards, etc.)
2. Click **✎ Edit Terms**
3. Type term in textarea
4. Click **✓ Save**

### Delete a Term
- Click **✕** next to any term in view mode

### Switch Product
1. Use dropdown in right section
2. Select different product
3. Browse its categories

### Switch Category
1. Click tab: Intent, Standards, Applications, Specs
2. (Or Core, Standards, Applications, Specs for products)

---

## File Structure

```
LexiconManagementPanel.tsx (Component)
    ├── SharedLexiconPanel (Left section)
    │   └── CategoryEditor
    ├── ProductLexiconPanel (Right section)
    │   └── CategoryEditor
    └── LexiconManagementPanel.module.css (Styles)
```

---

## Updates to Existing Files

```
src/components/App.tsx
Before: ShowingLexiconEditor + LexiconViewer examples
After:  Shows LexiconManagementPanel (the new component)
```

---

## Component Props

```typescript
<LexiconManagementPanel
  defaultProduct="rockwool"  // Optional: default product name
/>
```

---

## Integration Patterns

### Simple (Just Show Panel)
```typescript
<LexiconProvider defaultProducts={['rockwool', 'fiberglass']}>
  <LexiconManagementPanel />
</LexiconProvider>
```

### With Other Components
```typescript
<LexiconProvider>
  <Layout>
    <LexiconManagementPanel />
    <ScoringEngine />
    <Results />
  </Layout>
</LexiconProvider>
```

### With Multiple Products
```typescript
<LexiconProvider 
  defaultProducts={['rockwool', 'fiberglass', 'aluminum']}
>
  <LexiconManagementPanel defaultProduct="rockwool" />
</LexiconProvider>
```

---

## Term Entry Format

**Correct:** One term per line
```
thermal_efficiency
fire_resistance
durability
```

**Wrong:** Multiple terms per line
```
thermal_efficiency, fire_resistance  ❌
```

---

## Categories Explained

### Shared Lexicon (Left)
- **Intent** - Goals: thermal_efficiency, cost_reduction
- **Standards** - Rules: ISO_6946, EN_13162
- **Applications** - Uses: building_insulation, furnace_lining
- **Specs** - Properties: fire_rating_A1, melting_point_1000c

### Product Lexicon (Right, per product)
- **Core** - Characteristics: Mineral_Wool, Fire_Resistant
- **Standards** - Standards: EN_13162, BS_3958
- **Applications** - Uses: Industrial_Furnace, Building
- **Specs** - Specs: Density_100kg/m3, Melting_1000C

---

## State Flow

```
User Types Terms
      ↓
Clicks "✓ Save"
      ↓
Component Compares Old vs New Terms
      ↓
Calls lexicon.addSharedItem() for new terms
Calls lexicon.deleteSharedItem() for removed terms
      ↓
React State Updates
      ↓
UI Re-renders with New Terms
```

---

## Common Tasks

### Add 5 Terms to Shared Intent
1. Click "Intent" tab (already selected)
2. Click "✎ Edit Terms"
3. Paste or type:
```
thermal_efficiency
cost_reduction
durability
fire_safety
environmental_impact
```
4. Click "✓ Save"
5. See all 5 terms appear in list

### Add Product with 3 Categories
1. Dropdown: rockwool (already there)
2. Tab: Core
3. Edit Terms → Add: Rock_Fiber, Heat_Resistant, Lightweight → Save
4. Tab: Standards
5. Edit Terms → Add: EN_13162, BS_3958 → Save
6. Tab: Applications
7. Edit Terms → Add: Industrial, Building → Save

### Export Terms (Manual)
1. View terms in panel
2. Manually copy text
3. Paste into text editor
4. Save as .txt file

---

## Responsive Behavior

- **Desktop (1024px+)** → Two columns side-by-side
- **Tablet (768px+)** → Two columns, adjusted spacing
- **Mobile (<768px)** → Single column, stacked

---

## Keyboard Shortcuts

- **Ctrl/Cmd + Enter** → Submit in textarea (if you add it)
- **Tab** → Next input field
- **Shift + Tab** → Previous input field
- **Esc** → Cancel (with custom handler)

---

## Styling Customization

Colors in `LexiconManagementPanel.module.css`:
- `#667eea` → Primary purple
- `#764ba2` → Secondary purple
- `#48bb78` → Success green
- `#c53030` → Danger red

Change these to customize appearance.

---

## Documentation Files

| File | Use For |
|------|---------|
| **MANAGEMENT_PANEL.md** | Full API & features reference |
| **PANEL_EXAMPLES.tsx** | 7 code examples to copy |
| **PANEL_IMPLEMENTATION.md** | Technical implementation details |
| **PANEL_DELIVERY.md** | Complete feature summary |
| **This file** | Quick reference |

---

## Troubleshooting

**Panel not showing?**
- Check LexiconProvider is wrapping the component
- Check browser console for errors
- Refresh the page

**Terms not saving?**
- Make sure you click "✓ Save" button
- Check one term per line format
- Look for error in browser console

**Styles look wrong?**
- Clear browser cache
- Make sure CSS Module is imported
- Check if your build includes CSS modules

---

## Next Steps

1. **Try it now:** `npm run dev`
2. **Read more:** See MANAGEMENT_PANEL.md
3. **See examples:** Check PANEL_EXAMPLES.tsx
4. **Customize:** Modify colors/layout as needed
5. **Extend:** Add export/import features later

---

## Features Included ✅

- [x] Two-section layout
- [x] Four categories per section
- [x] Multiline text editor
- [x] Add/remove terms
- [x] Real-time updates
- [x] Responsive design
- [x] Professional styling
- [x] Type safety
- [x] Documentation

## Coming Soon (Optional)

- [ ] Search terms
- [ ] Sort alphabetically
- [ ] Export/import JSON
- [ ] Undo/redo
- [ ] Score editor
- [ ] Bulk operations

---

## Key Files

```
src/components/LexiconManagementPanel.tsx    ← Main component
src/components/LexiconManagementPanel.module.css ← Styles
src/components/App.tsx                       ← Entry point
```

---

## Terminal Commands

```bash
# Install dependencies
npm install

# Start dev server
npm run dev

# Build for production
npm run build

# Type check
npm run type-check
```

---

**You're ready!** 🚀

Run `npm run dev` and start managing your lexicons!
