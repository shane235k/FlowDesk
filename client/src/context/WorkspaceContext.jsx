import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getApiErrorMessage, WORKSPACE_KEY } from '../services/api.js';
import * as workspaceService from '../services/workspace.service.js';
import { useAuth } from './AuthContext.jsx';

const WorkspaceContext = createContext(null);

export function WorkspaceProvider({ children }) {
  const { isAuthenticated, user, markOnboarded } = useAuth();
  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspace, setActiveWorkspace] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadedUserId, setLoadedUserId] = useState(null);
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState('');

  const refreshWorkspaces = useCallback(
    async (preferredId = null) => {
      if (!isAuthenticated || !user?.id) {
        setWorkspaces([]);
        setActiveWorkspace(null);
        setLoadedUserId(null);
        setLoading(false);
        return [];
      }

      setLoading(true);
      setError('');
      try {
        const list = await workspaceService.listWorkspaces();
        setWorkspaces(list);

        const storedId = preferredId || localStorage.getItem(WORKSPACE_KEY);
        const match = list.find((w) => w.id === storedId) || list[0] || null;
        setActiveWorkspace(match);
        if (match) {
          localStorage.setItem(WORKSPACE_KEY, match.id);
        } else {
          localStorage.removeItem(WORKSPACE_KEY);
        }
        return list;
      } catch (err) {
        setError(getApiErrorMessage(err, 'Failed to load workspaces'));
        return [];
      } finally {
        setLoadedUserId(user.id);
        setLoading(false);
      }
    },
    [isAuthenticated, user?.id]
  );

  useEffect(() => {
    refreshWorkspaces();
  }, [refreshWorkspaces]);

  const switchWorkspace = useCallback(
    async (workspace) => {
      if (!workspace || workspace.id === activeWorkspace?.id) return;
      setSwitching(true);
      setError('');
      try {
        localStorage.setItem(WORKSPACE_KEY, workspace.id);
        const fresh = await workspaceService.getWorkspace(workspace.id);
        setActiveWorkspace(fresh);
        setWorkspaces((prev) => prev.map((w) => (w.id === fresh.id ? fresh : w)));
      } catch (err) {
        setError(getApiErrorMessage(err, 'Failed to switch workspace'));
      } finally {
        setSwitching(false);
      }
    },
    [activeWorkspace?.id]
  );

  const createNewWorkspace = useCallback(
    async (payload) => {
      const created = await workspaceService.createWorkspace(payload);
      localStorage.setItem(WORKSPACE_KEY, created.id);
      setWorkspaces((prev) => [...prev, created]);
      setActiveWorkspace(created);
      if (user?.id) {
        setLoadedUserId(user.id);
      }
      markOnboarded();
      return created;
    },
    [user?.id, markOnboarded]
  );

  const effectiveLoading =
    loading || (Boolean(isAuthenticated && user?.id) && loadedUserId !== user.id);

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        activeWorkspace,
        workspaceRole: activeWorkspace?.role || null,
        loading: effectiveLoading,
        switching,
        error,
        refreshWorkspaces,
        switchWorkspace,
        createNewWorkspace,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
