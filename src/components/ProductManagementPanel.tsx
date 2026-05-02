import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useLexicon } from '../context/LexiconContext';
import { useCandidateContext } from '../context/CandidateContext';
import { useRuleLexicon } from '../context/RuleLexiconContext';
import { useSeedExpansion } from '../context/SeedExpansionContext';
import styles from './App.module.css';

const normalizeProductName = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[^a-z0-9\- ]/g, '');

const ProductManagementPanel: React.FC = () => {
  const workspace = useWorkspace();
  const lexicon = useLexicon();
  const candidates = useCandidateContext();
  const ruleLexicon = useRuleLexicon();
  const seedExpansion = useSeedExpansion();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<'idle' | 'create' | 'edit'>('idle');
  const [draftName, setDraftName] = useState('');
  const [editingProduct, setEditingProduct] = useState<string | null>(null);

  const currentProduct = workspace.current;
  const allProducts = workspace.state.available;
  const currentDisplayName = useMemo(
    () => allProducts.find((item) => item.id === currentProduct)?.displayName || currentProduct,
    [allProducts, currentProduct]
  );

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (!panelRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
        resetEditor();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [menuOpen]);

  const resetEditor = () => {
    setMode('idle');
    setDraftName('');
    setEditingProduct(null);
  };

  const handleCreateStart = () => {
    setMenuOpen(true);
    setMode('create');
    setDraftName('');
    setEditingProduct(null);
  };

  const handleEditStart = (productId: string) => {
    setMenuOpen(true);
    setMode('edit');
    setDraftName(productId);
    setEditingProduct(productId);
  };

  const handleCreate = () => {
    const normalized = normalizeProductName(draftName);
    if (!normalized || lexicon.hasProduct(normalized)) {
      return;
    }

    lexicon.addProduct(normalized);
    ruleLexicon.addProduct(normalized);
    seedExpansion.addProduct(normalized);
    workspace.addWorkspace(normalized);
    workspace.switchWorkspace(normalized);
    resetEditor();
    setMenuOpen(false);
  };

  const handleRename = () => {
    if (!editingProduct) {
      return;
    }

    const normalized = normalizeProductName(draftName);
    if (!normalized || normalized === editingProduct || lexicon.hasProduct(normalized)) {
      return;
    }

    lexicon.renameProduct(editingProduct, normalized);
    ruleLexicon.renameProduct(editingProduct, normalized);
    seedExpansion.renameProduct(editingProduct, normalized);
    candidates.renameProductReferences(editingProduct, normalized);
    workspace.renameWorkspace(editingProduct, normalized);
    resetEditor();
    setMenuOpen(false);
  };

  const handleDelete = () => {
    if (!editingProduct || allProducts.length <= 1) {
      return;
    }

    if (!window.confirm(`Delete product "${editingProduct}"? This cannot be undone.`)) {
      return;
    }

    lexicon.deleteProduct(editingProduct);
    ruleLexicon.deleteProduct(editingProduct);
    seedExpansion.deleteProduct(editingProduct);
    workspace.deleteWorkspace(editingProduct);
    resetEditor();
    setMenuOpen(false);
  };

  return (
    <div ref={panelRef} className={styles.productManagementPanel}>
      <span className={styles.productManagementLabel}>Product</span>
      <div className={styles.productManagementDropdown}>
        <button
          type="button"
          className={`${styles.currentProductButton} ${styles.currentProductButtonActive}`}
          onClick={() => setMenuOpen((open) => !open)}
          title="Choose product"
        >
          <span>{currentDisplayName}</span>
          <span className={styles.currentProductCaret}>▾</span>
        </button>

        {menuOpen && (
          <div className={styles.productDropdownMenu}>
            <div className={styles.productDropdownList}>
              {allProducts.map((item) => (
                <div
                  key={item.id}
                  className={`${styles.productDropdownRow} ${
                    item.id === currentProduct ? styles.productDropdownRowActive : ''
                  }`}
                >
                  <button
                    type="button"
                    className={styles.productDropdownOption}
                    onClick={() => {
                      workspace.switchWorkspace(item.id);
                      resetEditor();
                      setMenuOpen(false);
                    }}
                  >
                    {item.displayName}
                  </button>
                  <button
                    type="button"
                    className={styles.productDropdownEdit}
                    onClick={() => handleEditStart(item.id)}
                    title={`Edit ${item.displayName}`}
                  >
                    ✎
                  </button>
                </div>
              ))}
              <button
                type="button"
                className={styles.productDropdownAdd}
                onClick={handleCreateStart}
              >
                <span className={styles.productDropdownAddIcon}>+</span>
                <span>New Product</span>
              </button>
            </div>

            {mode !== 'idle' && (
              <div className={styles.productEditorPanel}>
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder={mode === 'create' ? 'new product...' : 'rename product...'}
                  className={styles.productManagementInput}
                />
                <div className={styles.productEditorActions}>
                  {mode === 'create' ? (
                    <button
                      type="button"
                      onClick={handleCreate}
                      disabled={!draftName.trim()}
                      className={styles.productEditorPrimary}
                    >
                      Save
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleRename}
                        disabled={!draftName.trim()}
                        className={styles.productEditorPrimary}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={handleDelete}
                        disabled={allProducts.length <= 1}
                        className={styles.productEditorDanger}
                      >
                        Delete
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={resetEditor}
                    className={styles.productEditorCancel}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductManagementPanel;
