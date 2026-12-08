import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, clearSession, getRefreshToken, refreshSession, saveSession, setSessionEndHandler } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false); 

  useEffect(() => {
    setSessionEndHandler(() => setUser(null));
    let cancelled = false;
    refreshSession().then((session) => {
      if (cancelled) return;
      setUser(session?.user ?? null);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const session = await api.post('/api/auth/login', { email, password }, { auth: false });
    saveSession(session);
    setUser(session.user);
    return session.user;
  }, []);

  const register = useCallback(async (email, password) => {
    const session = await api.post('/api/auth/register', { email, password }, { auth: false });
    saveSession(session);
    setUser(session.user);
    return session.user;
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    if (refreshToken) await api.post('/api/auth/logout', { refreshToken }, { auth: false }).catch(() => {});
    clearSession();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, ready, login, register, logout }), [user, ready, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}