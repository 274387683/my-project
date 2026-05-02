import { Candidate } from '../types/candidates';
import { LexiconState } from '../types/lexicon';
import { KeywordAnalysisResult } from '../types/keywordAnalysis';
import { RuleLexiconState } from '../types/ruleLexicon';
import { SeedExpansionState } from '../types/seedExpansion';
import { AnalysisExclusionState } from '../types/analysisExclusions';
import { Workspace, WorkspaceName } from '../types/workspace';

const STORAGE_PREFIX = 'keyword-scoring-app';
const STORAGE_VERSION = 'v1';

const createStorageKey = (scope: string): string =>
  `${STORAGE_PREFIX}:${STORAGE_VERSION}:${scope}`;

export const STORAGE_KEYS = {
  lexicon: createStorageKey('lexicon'),
  ruleLexicon: createStorageKey('rule-lexicon'),
  seedExpansion: createStorageKey('seed-expansion'),
  candidates: createStorageKey('candidates'),
  workspace: createStorageKey('workspace'),
  analysisResults: createStorageKey('analysis-results'),
  analysisExclusions: createStorageKey('analysis-exclusions'),
  migrations: createStorageKey('migrations'),
} as const;

export const isBrowserStorageAvailable = (): boolean =>
  typeof window !== 'undefined' && !!window.localStorage;

export const loadFromStorage = <T>(key: string): T | null => {
  if (!isBrowserStorageAvailable()) {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return null;
    }

    return JSON.parse(raw) as T;
  } catch (error) {
    console.warn(`Failed to load storage key "${key}"`, error);
    return null;
  }
};

export const saveToStorage = <T>(key: string, value: T): void => {
  if (!isBrowserStorageAvailable()) {
    return;
  }

  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`Failed to save storage key "${key}"`, error);
  }
};

export const loadMigrationState = (): Record<string, boolean> =>
  loadFromStorage<Record<string, boolean>>(STORAGE_KEYS.migrations) || {};

export const hasAppliedMigration = (migrationId: string): boolean =>
  !!loadMigrationState()[migrationId];

export const markMigrationApplied = (migrationId: string): void => {
  const current = loadMigrationState();
  saveToStorage(STORAGE_KEYS.migrations, {
    ...current,
    [migrationId]: true,
  });
};

export const isLexiconState = (value: unknown): value is LexiconState => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as LexiconState;
  return !!candidate.shared && !!candidate.products;
};

export const restoreCandidateDates = (candidates: Candidate[]): Candidate[] =>
  candidates.map((candidate) => ({
    ...candidate,
    createdAt: new Date(candidate.createdAt),
    reviewedAt: candidate.reviewedAt ? new Date(candidate.reviewedAt) : undefined,
  }));

export const isCandidateList = (value: unknown): value is Candidate[] =>
  Array.isArray(value);

export const restoreAnalysisResultDates = (
  results: KeywordAnalysisResult[]
): KeywordAnalysisResult[] =>
  results.map((result) => ({
    ...result,
    timestamp: new Date(result.timestamp),
  }));

export const isKeywordAnalysisResultList = (
  value: unknown
): value is KeywordAnalysisResult[] => Array.isArray(value);

export const isAnalysisExclusionState = (
  value: unknown
): value is AnalysisExclusionState => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as AnalysisExclusionState;
  return Array.isArray(candidate.ignoredProducts) && !!candidate.ignoredKeywordsByProduct;
};

export interface PersistedWorkspaceState {
  current: WorkspaceName;
  available: Workspace[];
}

export const isPersistedWorkspaceState = (
  value: unknown
): value is PersistedWorkspaceState => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as PersistedWorkspaceState;
  return typeof candidate.current === 'string' && Array.isArray(candidate.available);
};

export const isRuleLexiconState = (value: unknown): value is RuleLexiconState => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as RuleLexiconState;
  return !!candidate.shared && !!candidate.products;
};

export const isSeedExpansionState = (value: unknown): value is SeedExpansionState => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as SeedExpansionState;
  return !!candidate.products && typeof candidate.products === 'object';
};

export const isAppDataBundle = (
  value: unknown
): value is {
  schemaVersion: 'v1';
  storageProvider: 'local';
  exportedAt: string;
  lexicon: LexiconState;
  ruleLexicon: RuleLexiconState;
  seedExpansion: SeedExpansionState;
  candidates: Candidate[];
  analysisResults: KeywordAnalysisResult[];
  analysisExclusions?: AnalysisExclusionState;
  workspace: PersistedWorkspaceState;
} => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    candidate.schemaVersion === 'v1' &&
      typeof candidate.exportedAt === 'string' &&
      isLexiconState(candidate.lexicon) &&
      isRuleLexiconState(candidate.ruleLexicon) &&
      isSeedExpansionState(candidate.seedExpansion) &&
      isCandidateList(candidate.candidates) &&
      (candidate.analysisResults === undefined ||
        isKeywordAnalysisResultList(candidate.analysisResults)) &&
      (candidate.analysisExclusions === undefined ||
        isAnalysisExclusionState(candidate.analysisExclusions)) &&
      isPersistedWorkspaceState(candidate.workspace)
  );
};
