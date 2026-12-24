import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { TOKEN_KEY, WORKSPACE_KEY } from '../services/api.js';
import * as authService from '../services/auth.service.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const restoreSession = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const { user: currentUser } = await authService.getMe();
      setUser(currentUser);
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(WORKSPACE_KEY);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  const login = useCallback(async (credentials) => {
    const { user: loggedUser, token } = await authService.login(credentials);
    localStorage.setItem(TOKEN_KEY, token);
    setUser(loggedUser);
    return loggedUser;
  }, []);

  const register = useCallback(async (payload) => {
    const { user: createdUser, token } = await authService.register(payload);
    localStorage.setItem(TOKEN_KEY, token);
    setUser(createdUser);
    return createdUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem(TOKEN_KEY)) {
        await authService.logout();
      }
    } catch {
      // Ignore network errors on stateless logout
    } finally {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(WORKSPACE_KEY);
      setUser(null);
    }
  }, []);

  const markOnboarded = useCallback(() => {
    setUser((prev) =>
      prev
        ? {
            ...prev,
            isOnboarded: true,
            onboardedAt: prev.onboardedAt || new Date().toISOString(),
          }
        : prev
    );
  }, []);

  const updateTutorialState = useCallback(async (payload) => {
    const { user: updatedUser } = await authService.updateProfile(payload);
    setUser(updatedUser);
    return updatedUser;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        markOnboarded,
        updateTutorialState,
        refreshUser: restoreSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
