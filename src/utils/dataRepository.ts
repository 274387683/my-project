import { Candidate } from '../types/candidates';
import { LexiconState } from '../types/lexicon';
import { KeywordAnalysisResult } from '../types/keywordAnalysis';
import { RuleLexiconState } from '../types/ruleLexicon';
import { SeedExpansionState } from '../types/seedExpansion';
import { AnalysisExclusionState, createEmptyAnalysisExclusionState } from '../types/analysisExclusions';
import { Workspace, WorkspaceName } from '../types/workspace';
import {
  STORAGE_KEYS,
  PersistedWorkspaceState,
  isBrowserStorageAvailable,
  isCandidateList,
  isKeywordAnalysisResultList,
  isLexiconState,
  isAnalysisExclusionState,
  isPersistedWorkspaceState,
  isRuleLexiconState,
  isSeedExpansionState,
  loadFromStorage,
  restoreCandidateDates,
  restoreAnalysisResultDates,
  saveToStorage,
} from './persistence';

const SYNC_SERVER_BASE_URL = import.meta.env.VITE_SYNC_SERVER_URL || 'http://localhost:3001';
export const APP_DATA_IMPORTED_EVENT = 'keywordFactory:dataImported';
let backupTimer: ReturnType<typeof window.setTimeout> | null = null;

export interface AppDataBundle {
  schemaVersion: 'v1';
  storageProvider: 'local';
  exportedAt: string;
  lexicon: LexiconState;
  ruleLexicon: RuleLexiconState;
  seedExpansion: SeedExpansionState;
  candidates: Candidate[];
  analysisResults: KeywordAnalysisResult[];
  analysisExclusions: AnalysisExclusionState;
  workspace: PersistedWorkspaceState;
}

export interface DataRepository {
  kind: 'local' | 'cloud';
  label: string;
  loadLexicon(): LexiconState | null;
  saveLexicon(state: LexiconState): void;
  loadRuleLexicon(): RuleLexiconState | null;
  saveRuleLexicon(state: RuleLexiconState): void;
  loadSeedExpansion(): SeedExpansionState | null;
  saveSeedExpansion(state: SeedExpansionState): void;
  loadCandidates(): Candidate[] | null;
  saveCandidates(candidates: Candidate[]): void;
  loadAnalysisResults(): KeywordAnalysisResult[] | null;
  saveAnalysisResults(results: KeywordAnalysisResult[]): void;
  loadAnalysisExclusions(): AnalysisExclusionState | null;
  saveAnalysisExclusions(state: AnalysisExclusionState): void;
  loadWorkspace(): PersistedWorkspaceState | null;
  saveWorkspace(state: PersistedWorkspaceState): void;
}

class LocalDataRepository implements DataRepository {
  kind: 'local' = 'local';
  label = 'Local Storage';

  loadLexicon(): LexiconState | null {
    return loadFromStorage<LexiconState>(STORAGE_KEYS.lexicon);
  }

  saveLexicon(state: LexiconState): void {
    saveToStorage(STORAGE_KEYS.lexicon, state);
    scheduleLocalServerBackup('auto:lexicon');
  }

  loadRuleLexicon(): RuleLexiconState | null {
    return loadFromStorage<RuleLexiconState>(STORAGE_KEYS.ruleLexicon);
  }

  saveRuleLexicon(state: RuleLexiconState): void {
    saveToStorage(STORAGE_KEYS.ruleLexicon, state);
    scheduleLocalServerBackup('auto:rule-lexicon');
  }

  loadSeedExpansion(): SeedExpansionState | null {
    return loadFromStorage<SeedExpansionState>(STORAGE_KEYS.seedExpansion);
  }

  saveSeedExpansion(state: SeedExpansionState): void {
    saveToStorage(STORAGE_KEYS.seedExpansion, state);
    scheduleLocalServerBackup('auto:seed-expansion');
  }

  loadCandidates(): Candidate[] | null {
    return loadFromStorage<Candidate[]>(STORAGE_KEYS.candidates);
  }

  saveCandidates(candidates: Candidate[]): void {
    saveToStorage(STORAGE_KEYS.candidates, candidates);
    scheduleLocalServerBackup('auto:candidates');
  }

  loadAnalysisResults(): KeywordAnalysisResult[] | null {
    const results = loadFromStorage<KeywordAnalysisResult[]>(STORAGE_KEYS.analysisResults);
    return results ? restoreAnalysisResultDates(results) : null;
  }

  saveAnalysisResults(results: KeywordAnalysisResult[]): void {
    saveToStorage(STORAGE_KEYS.analysisResults, results);
    scheduleLocalServerBackup('auto:analysis-results');
  }

  loadAnalysisExclusions(): AnalysisExclusionState | null {
    return loadFromStorage<AnalysisExclusionState>(STORAGE_KEYS.analysisExclusions);
  }

  saveAnalysisExclusions(state: AnalysisExclusionState): void {
    saveToStorage(STORAGE_KEYS.analysisExclusions, state);
    scheduleLocalServerBackup('auto:analysis-exclusions');
  }

  loadWorkspace(): PersistedWorkspaceState | null {
    return loadFromStorage<PersistedWorkspaceState>(STORAGE_KEYS.workspace);
  }

  saveWorkspace(state: PersistedWorkspaceState): void {
    saveToStorage(STORAGE_KEYS.workspace, state);
    scheduleLocalServerBackup('auto:workspace');
  }
}

export const appDataRepository: DataRepository = new LocalDataRepository();

export const createAppDataBundle = (input: {
  lexicon: LexiconState;
  ruleLexicon: RuleLexiconState;
  seedExpansion: SeedExpansionState;
  candidates: Candidate[];
  analysisResults: KeywordAnalysisResult[];
  analysisExclusions: AnalysisExclusionState;
  workspace: PersistedWorkspaceState;
}): AppDataBundle => ({
  schemaVersion: 'v1',
  storageProvider: 'local',
  exportedAt: new Date().toISOString(),
  lexicon: input.lexicon,
  ruleLexicon: input.ruleLexicon,
  seedExpansion: input.seedExpansion,
  candidates: input.candidates,
  analysisResults: input.analysisResults,
  analysisExclusions: input.analysisExclusions,
  workspace: input.workspace,
});

export const loadCurrentAppDataBundle = (): AppDataBundle | null => {
  const lexicon = loadFromStorage<LexiconState>(STORAGE_KEYS.lexicon);
  const ruleLexicon = loadFromStorage<RuleLexiconState>(STORAGE_KEYS.ruleLexicon);
  const seedExpansion = loadFromStorage<SeedExpansionState>(STORAGE_KEYS.seedExpansion);
  const candidates = loadFromStorage<Candidate[]>(STORAGE_KEYS.candidates) || [];
  const analysisResults = loadFromStorage<KeywordAnalysisResult[]>(STORAGE_KEYS.analysisResults) || [];
  const analysisExclusions =
    loadFromStorage<AnalysisExclusionState>(STORAGE_KEYS.analysisExclusions) ||
    createEmptyAnalysisExclusionState();
  const workspace = loadFromStorage<PersistedWorkspaceState>(STORAGE_KEYS.workspace);

  if (
    !isLexiconState(lexicon) ||
    !isRuleLexiconState(ruleLexicon) ||
    !isSeedExpansionState(seedExpansion) ||
    !isCandidateList(candidates) ||
    !isKeywordAnalysisResultList(analysisResults) ||
    !isAnalysisExclusionState(analysisExclusions) ||
    !isPersistedWorkspaceState(workspace)
  ) {
    return null;
  }

  return createAppDataBundle({
    lexicon,
    ruleLexicon,
    seedExpansion,
    candidates: restoreCandidateDates(candidates),
    analysisResults: restoreAnalysisResultDates(analysisResults),
    analysisExclusions,
    workspace,
  });
};

export const requestLocalServerBackup = async (
  reason = 'manual',
  bundle: AppDataBundle | null = loadCurrentAppDataBundle()
): Promise<boolean> => {
  if (!bundle) {
    return false;
  }

  try {
    const response = await fetch(`${SYNC_SERVER_BASE_URL}/api/app-backup/save`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reason,
        bundle,
      }),
    });

    return response.ok;
  } catch (error) {
    console.warn('Local server backup failed.', error);
    return false;
  }
};

export const loadLatestLocalServerBackup = async (): Promise<AppDataBundle | null> => {
  try {
    const response = await fetch(`${SYNC_SERVER_BASE_URL}/api/app-backup/latest`);
    if (!response.ok) {
      return null;
    }

    const payload = await response.json();
    return payload.backup?.bundle || null;
  } catch (error) {
    console.warn('Failed to load local server backup.', error);
    return null;
  }
};

export const scheduleLocalServerBackup = (reason = 'auto'): void => {
  if (!isBrowserStorageAvailable()) {
    return;
  }

  if (backupTimer) {
    window.clearTimeout(backupTimer);
  }

  backupTimer = window.setTimeout(() => {
    void requestLocalServerBackup(reason);
  }, 1500);
};

export const downloadAppDataBundle = (bundle: AppDataBundle): void => {
  if (!isBrowserStorageAvailable()) {
    return;
  }

  const serialized = JSON.stringify(bundle, null, 2);
  const blob = new Blob([serialized], { type: 'application/json' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  const date = bundle.exportedAt.split('T')[0];

  link.href = url;
  link.download = `keyword-scoring-data-${date}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
};
