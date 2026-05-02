/**
 * App Configuration
 * Main app entry point with WorkspaceProvider, LexiconProvider, Lexicon Management Panel, and Keyword Analyzer
 */

import React, { Suspense, lazy, useState } from 'react';
import { WorkspaceProvider, useWorkspace } from '../context/WorkspaceContext';
import { LexiconProvider } from '../context/LexiconContext';
import { CandidateProvider } from '../context/CandidateContext';
import { RuleLexiconProvider } from '../context/RuleLexiconContext';
import { SeedExpansionProvider } from '../context/SeedExpansionContext';
import DataStoragePanel from './DataStoragePanel';
import ProductManagementPanel from './ProductManagementPanel';
import styles from './App.module.css';

type TabType = 'manage' | 'analyze' | 'candidates' | 'groups';
const DEFAULT_PRODUCTS = ['rockwool', 'fiberglass', 'aluminum jacketing'];
const LexiconManagementPanel = lazy(() => import('./LexiconManagementPanel'));
const KeywordAnalyzer = lazy(() => import('./KeywordAnalyzer'));
const CandidatePool = lazy(() => import('./CandidatePool'));
const GroupTitleWorkspace = lazy(() => import('./GroupTitleWorkspace'));

const TabLoadingFallback: React.FC = () => (
  <div className={styles.tabLoadingState}>Loading module...</div>
);

/**
 * Inner app component that uses workspace context
 */
const AppContent: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('analyze');
  const workspace = useWorkspace();
  const renderTabContent = () => {
    switch (activeTab) {
      case 'analyze':
        return <KeywordAnalyzer defaultProduct={workspace.current} />;
      case 'candidates':
        return <CandidatePool />;
      case 'groups':
        return <GroupTitleWorkspace />;
      case 'manage':
        return <LexiconManagementPanel defaultProduct={workspace.current} />;
      default:
        return null;
    }
  };

  return (
    <div className={styles.appContainer}>
      {/* Workspace Switcher */}
      <div className={styles.workspaceSwitcher}>
        <ProductManagementPanel />
        <DataStoragePanel />
      </div>

      <div className={styles.appBody}>
        <aside className={styles.sideNav}>
          <div className={styles.sideNavHeader}>Navigation</div>
          <nav className={styles.sideNavList}>
            <button
              className={`${styles.sideNavButton} ${
                activeTab === 'analyze' ? styles.sideNavButtonActive : ''
              }`}
              onClick={() => setActiveTab('analyze')}
            >
              <span className={styles.sideNavIcon}>🔍</span>
              <span>Analyze Keywords</span>
            </button>
            <button
              className={`${styles.sideNavButton} ${
                activeTab === 'groups' ? styles.sideNavButtonActive : ''
              }`}
              onClick={() => setActiveTab('groups')}
            >
              <span className={styles.sideNavIcon}>🧩</span>
              <span>Group Titles</span>
            </button>
            <button
              className={`${styles.sideNavButton} ${
                activeTab === 'candidates' ? styles.sideNavButtonActive : ''
              }`}
              onClick={() => setActiveTab('candidates')}
            >
              <span className={styles.sideNavIcon}>📋</span>
              <span>Lexicon Candidates</span>
            </button>
            <button
              className={`${styles.sideNavButton} ${
                activeTab === 'manage' ? styles.sideNavButtonActive : ''
              }`}
              onClick={() => setActiveTab('manage')}
            >
              <span className={styles.sideNavIcon}>⚙️</span>
              <span>Manage Lexicons</span>
            </button>
          </nav>
        </aside>

        <div className={styles.tabContent}>
          <Suspense fallback={<TabLoadingFallback />}>
            {renderTabContent()}
          </Suspense>
        </div>
      </div>
    </div>
  );
};

/**
 * Main app with workspace, lexicon, and candidate providers
 */
export const App: React.FC = () => {
  return (
    <WorkspaceProvider
      defaultWorkspace="rockwool"
      defaultWorkspaces={DEFAULT_PRODUCTS}
    >
      <LexiconProvider defaultProducts={DEFAULT_PRODUCTS}>
        <RuleLexiconProvider defaultProducts={DEFAULT_PRODUCTS}>
          <SeedExpansionProvider defaultProducts={DEFAULT_PRODUCTS}>
            <CandidateProvider>
              <AppContent />
            </CandidateProvider>
          </SeedExpansionProvider>
        </RuleLexiconProvider>
      </LexiconProvider>
    </WorkspaceProvider>
  );
};

export default App;
