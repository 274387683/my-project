/**
 * Workspace Context
 * React Context for managing active workspace across the app
 */

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import {
  WorkspaceName,
  WorkspaceState,
  DEFAULT_WORKSPACE_NAMES,
  createWorkspace,
} from '../types/workspace';
import {
  hasAppliedMigration,
  isPersistedWorkspaceState,
  markMigrationApplied,
} from '../utils/persistence';
import { appDataRepository } from '../utils/dataRepository';

interface WorkspaceContextType {
  state: WorkspaceState;
  current: WorkspaceName;
  switchWorkspace: (workspace: WorkspaceName) => void;
  addWorkspace: (workspace: WorkspaceName) => void;
  deleteWorkspace: (workspace: WorkspaceName) => void;
  renameWorkspace: (oldWorkspace: WorkspaceName, newWorkspace: WorkspaceName) => void;
  replaceWorkspaceState: (state: WorkspaceState) => void;
  getCurrentWorkspaceDisplay: () => string;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(
  undefined
);

interface WorkspaceProviderProps {
  children: React.ReactNode;
  defaultWorkspace?: WorkspaceName;
  defaultWorkspaces?: WorkspaceName[];
}

/**
 * WorkspaceProvider - Wrap your app with this to provide workspace context
 */
export const WorkspaceProvider: React.FC<WorkspaceProviderProps> = ({
  children,
  defaultWorkspace = 'rockwool',
  defaultWorkspaces = DEFAULT_WORKSPACE_NAMES,
}) => {
  const presetMigrationId = 'aluminum-jacketing-workspace-seed';
  const shouldSeedPreset = !hasAppliedMigration(presetMigrationId);
  const persistedWorkspaceState = appDataRepository.loadWorkspace();

  const [current, setCurrent] = useState<WorkspaceName>(() => {
    if (
      persistedWorkspaceState &&
      isPersistedWorkspaceState(persistedWorkspaceState) &&
      persistedWorkspaceState.available.length > 0
    ) {
      return persistedWorkspaceState.current;
    }
    return defaultWorkspace;
  });
  const [available, setAvailable] = useState(() => {
    if (
      persistedWorkspaceState &&
      isPersistedWorkspaceState(persistedWorkspaceState) &&
      persistedWorkspaceState.available.length > 0
    ) {
      if (!shouldSeedPreset) {
        return persistedWorkspaceState.available;
      }

      const hasPreset = persistedWorkspaceState.available.some(
        (workspace) => workspace.id === 'aluminum jacketing'
      );

      return hasPreset
        ? persistedWorkspaceState.available
        : [...persistedWorkspaceState.available, createWorkspace('aluminum jacketing')];
    }

    return defaultWorkspaces.map((workspace) => createWorkspace(workspace));
  });

  const state: WorkspaceState = {
    current,
    available,
  };

  useEffect(() => {
    if (available.length === 0) {
      const fallback = defaultWorkspaces.map((workspace) => createWorkspace(workspace));
      setAvailable(fallback);
      setCurrent(fallback[0]?.id || defaultWorkspace);
      return;
    }

    if (!available.some((item) => item.id === current)) {
      setCurrent(available[0].id);
    }
  }, [available, current, defaultWorkspace, defaultWorkspaces]);

  const switchWorkspace = useCallback((workspace: WorkspaceName) => {
    setCurrent((prev) =>
      available.some((item) => item.id === workspace) ? workspace : prev
    );
  }, [available]);

  const addWorkspace = useCallback((workspace: WorkspaceName) => {
    const normalized = workspace.trim();
    if (!normalized) {
      return;
    }

    setAvailable((prev) => {
      if (prev.some((item) => item.id === normalized)) {
        return prev;
      }
      return [...prev, createWorkspace(normalized)];
    });
  }, []);

  const deleteWorkspace = useCallback((workspace: WorkspaceName) => {
    const normalized = workspace.trim();
    if (!normalized) {
      return;
    }

    setAvailable((prev) => {
      if (prev.length <= 1) {
        return prev;
      }

      const next = prev.filter((item) => item.id !== normalized);
      if (next.length !== prev.length && current === normalized) {
        setCurrent(next[0].id);
      }
      return next;
    });
  }, [current]);

  const renameWorkspace = useCallback((oldWorkspace: WorkspaceName, newWorkspace: WorkspaceName) => {
    const nextName = newWorkspace.trim();
    if (!oldWorkspace.trim() || !nextName || oldWorkspace === nextName) {
      return;
    }

    setAvailable((prev) => {
      if (prev.some((item) => item.id === nextName)) {
        return prev;
      }

      return prev.map((item) =>
        item.id === oldWorkspace ? createWorkspace(nextName) : item
      );
    });

    setCurrent((prev) => (prev === oldWorkspace ? nextName : prev));
  }, []);

  const getCurrentWorkspaceDisplay = useCallback(() => {
    return available.find((workspace) => workspace.id === current)?.displayName
      || createWorkspace(current).displayName;
  }, [available, current]);

  const replaceWorkspaceState = useCallback((nextState: WorkspaceState) => {
    setCurrent(nextState.current);
    setAvailable(nextState.available);
  }, []);

  useEffect(() => {
    appDataRepository.saveWorkspace({
      current,
      available,
    });
  }, [available, current]);

  useEffect(() => {
    if (shouldSeedPreset) {
      markMigrationApplied(presetMigrationId);
    }
  }, [presetMigrationId, shouldSeedPreset]);

  return (
    <WorkspaceContext.Provider
      value={{
        state,
        current,
        switchWorkspace,
        addWorkspace,
        deleteWorkspace,
        renameWorkspace,
        replaceWorkspaceState,
        getCurrentWorkspaceDisplay,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

/**
 * useWorkspace - Hook to access workspace context
 */
export const useWorkspace = (): WorkspaceContextType => {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return context;
};
