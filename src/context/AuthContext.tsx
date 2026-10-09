import { createContext, useContext, useState, type ReactNode } from 'react';
import { api, setSession, clearSession, getStoredUser, getToken } from '../lib/api.ts';
import type { AuthUser } from '../lib/types.ts';

interface AuthState {
  user: AuthUser | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() =>
    getToken() ? getStoredUser<AuthUser>() : null,
  );

  async function login(username: string, password: string) {
    const res = await api.post<{ token: string; user: AuthUser }>('/auth/login', { username, password });
    setSession(res.token, res.user);
    setUser(res.user);
  }

  function logout() {
    api.post('/auth/logout').catch(() => {});
    clearSession();
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
