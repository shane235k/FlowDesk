import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { io } from 'socket.io-client';
import { TOKEN_KEY } from '../services/api.js';
import { useAuth } from './AuthContext.jsx';
import { useWorkspace } from './WorkspaceContext.jsx';

const SocketContext = createContext(null);

function getSocketBaseUrl() {
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
  return apiUrl.replace(/\/api\/v1\/?$/, '');
}

export function SocketProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const { activeWorkspace, refreshWorkspaces } = useWorkspace();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const activeWorkspaceIdRef = useRef(null);

  useEffect(() => {
    activeWorkspaceIdRef.current = activeWorkspace?.id || null;
  }, [activeWorkspace?.id]);

  useEffect(() => {
    if (!isAuthenticated) {
      setSocket((prev) => {
        prev?.disconnect();
        return null;
      });
      setConnected(false);
      return;
    }

    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return;

    const client = io(getSocketBaseUrl(), {
      auth: { token },
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });

    client.on('connect', () => {
      setConnected(true);
      if (activeWorkspaceIdRef.current) {
        client.emit('workspace:join', {
          workspaceId: activeWorkspaceIdRef.current,
        });
      }
    });

    client.on('disconnect', () => {
      setConnected(false);
    });

    client.on('membership:revoked', ({ workspaceId }) => {
      if (workspaceId === activeWorkspaceIdRef.current) {
        refreshWorkspaces();
      }
    });

    setSocket(client);

    return () => {
      client.removeAllListeners();
      client.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [isAuthenticated, refreshWorkspaces]);

  useEffect(() => {
    if (!socket || !connected || !activeWorkspace?.id) return;
    socket.emit('workspace:join', { workspaceId: activeWorkspace.id });
    return () => {
      socket.emit('workspace:leave', { workspaceId: activeWorkspace.id });
    };
  }, [socket, connected, activeWorkspace?.id]);

  const joinProject = useCallback(
    (workspaceId, projectId) => {
      if (!socket || !workspaceId || !projectId) return;
      socket.emit('project:join', { workspaceId, projectId });
    },
    [socket]
  );

  const leaveProject = useCallback(
    (projectId) => {
      if (!socket || !projectId) return;
      socket.emit('project:leave', { projectId });
    },
    [socket]
  );

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        joinProject,
        leaveProject,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside SocketProvider');
  return ctx;
}
