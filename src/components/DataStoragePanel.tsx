import React, { useRef, useState } from 'react';
import { useLexicon } from '../context/LexiconContext';
import { useCandidateContext } from '../context/CandidateContext';
import { useRuleLexicon } from '../context/RuleLexiconContext';
import { useSeedExpansion } from '../context/SeedExpansionContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  AppDataBundle,
  appDataRepository,
  APP_DATA_IMPORTED_EVENT,
  createAppDataBundle,
  downloadAppDataBundle,
  loadLatestLocalServerBackup,
  requestLocalServerBackup,
} from '../utils/dataRepository';
import { createWorkspace } from '../types/workspace';
import { createEmptyAnalysisExclusionState } from '../types/analysisExclusions';
import { isAppDataBundle } from '../utils/persistence';
import styles from './App.module.css';

const DataStoragePanel: React.FC = () => {
  const lexicon = useLexicon();
  const candidates = useCandidateContext();
  const ruleLexicon = useRuleLexicon();
  const seedExpansion = useSeedExpansion();
  const workspace = useWorkspace();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const normalizeBundle = (
    bundle: Omit<AppDataBundle, 'analysisExclusions'> & {
      analysisExclusions?: AppDataBundle['analysisExclusions'];
    }
  ): AppDataBundle => ({
    ...bundle,
    analysisExclusions: bundle.analysisExclusions || createEmptyAnalysisExclusionState(),
  });

  const applyBundle = (
    incomingBundle: Omit<AppDataBundle, 'analysisExclusions'> & {
      analysisExclusions?: AppDataBundle['analysisExclusions'];
    }
  ) => {
    const bundle = normalizeBundle(incomingBundle);
    lexicon.replaceState(bundle.lexicon);
    ruleLexicon.replaceState(bundle.ruleLexicon);
    seedExpansion.replaceState(bundle.seedExpansion);
    candidates.replaceCandidates(bundle.candidates);
    appDataRepository.saveAnalysisResults(bundle.analysisResults || []);
    appDataRepository.saveAnalysisExclusions(
      bundle.analysisExclusions || createEmptyAnalysisExclusionState()
    );
    window.dispatchEvent(new Event(APP_DATA_IMPORTED_EVENT));
    workspace.replaceWorkspaceState({
      current: bundle.workspace.current,
      available: bundle.workspace.available.map((item) => createWorkspace(item.id)),
    });
  };

  const buildBundle = () =>
    createAppDataBundle({
      lexicon: lexicon.state,
      ruleLexicon: ruleLexicon.state,
      seedExpansion: seedExpansion.state,
      candidates: candidates.candidates,
      analysisResults: appDataRepository.loadAnalysisResults() || [],
      analysisExclusions:
        appDataRepository.loadAnalysisExclusions() || createEmptyAnalysisExclusionState(),
      workspace: {
        current: workspace.current,
        available: workspace.state.available,
      },
    });

  const handleExport = () => {
    const bundle = buildBundle();

    downloadAppDataBundle(bundle);
    void requestLocalServerBackup('manual:export', bundle);
    setMessage('Data exported to JSON backup.');
  };

  const handleBackupNow = async () => {
    const ok = await requestLocalServerBackup('manual:button', buildBundle());
    setMessage(
      ok
        ? 'Local backup saved to .local-data/extension-sync/app-backups.'
        : 'Local backup failed. Please make sure npm run sync-server is running.'
    );
  };

  const handleRestoreLatestLocalBackup = async () => {
    const bundle = await loadLatestLocalServerBackup();
    if (!bundle) {
      setMessage('No local server backup found. Please make sure npm run sync-server is running.');
      return;
    }

    if (!window.confirm(`Restore local backup from ${bundle.exportedAt}? Current browser data will be replaced.`)) {
      return;
    }

    if (!isAppDataBundle(bundle)) {
      setMessage('Latest local backup format is invalid.');
      return;
    }

    applyBundle(bundle);
    setMessage('Latest local server backup restored.');
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) {
      return;
    }

    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as unknown;

      if (!isAppDataBundle(parsed)) {
        throw new Error('Backup file format is invalid.');
      }

      const normalizedBundle = normalizeBundle(parsed);
      applyBundle(normalizedBundle);
      void requestLocalServerBackup('manual:import', normalizedBundle);
      setMessage('Data imported successfully.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Import failed.');
    }
  };

  return (
    <div className={styles.dataStoragePanel}>
      <span className={styles.storageBadge}>
        Storage: {appDataRepository.label}
      </span>
      <button
        type="button"
        className={styles.storageButton}
        onClick={handleExport}
      >
        Export Data
      </button>
      <button
        type="button"
        className={styles.storageButton}
        onClick={handleImportClick}
      >
        Import Data
      </button>
      <button
        type="button"
        className={styles.storageButton}
        onClick={handleBackupNow}
      >
        Backup Now
      </button>
      <button
        type="button"
        className={styles.storageButton}
        onClick={handleRestoreLatestLocalBackup}
      >
        Restore Local
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        className={styles.hiddenFileInput}
        onChange={handleImportFile}
      />
      {message && <span className={styles.storageMessage}>{message}</span>}
    </div>
  );
};

export default DataStoragePanel;
