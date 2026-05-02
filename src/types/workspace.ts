/**
 * Workspace Types
 * Defines workspace structure and scoping
 */

/**
 * Available workspaces
 */
export type WorkspaceName = string;

/**
 * Workspace configuration
 */
export interface Workspace {
  id: WorkspaceName;
  name: string;
  displayName: string;
  description: string;
}

/**
 * Workspace state
 */
export interface WorkspaceState {
  current: WorkspaceName;
  available: Workspace[];
}

export const DEFAULT_WORKSPACE_NAMES: WorkspaceName[] = [
  'rockwool',
  'fiberglass',
  'aluminum jacketing',
];

const DEFAULT_WORKSPACE_METADATA: Record<string, Pick<Workspace, 'displayName' | 'description'>> = {
  rockwool: {
    displayName: 'Rock Wool',
    description: 'Rock wool insulation products',
  },
  fiberglass: {
    displayName: 'Fiberglass',
    description: 'Fiberglass insulation products',
  },
  'aluminum jacketing': {
    displayName: 'Aluminum Jacketing',
    description: 'Aluminum insulation jacketing products',
  },
};

const formatWorkspaceName = (name: string): string =>
  name
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

export const createWorkspace = (name: WorkspaceName): Workspace => {
  const metadata = DEFAULT_WORKSPACE_METADATA[name];

  return {
    id: name,
    name,
    displayName: metadata?.displayName || formatWorkspaceName(name),
    description: metadata?.description || `${formatWorkspaceName(name)} insulation products`,
  };
};
