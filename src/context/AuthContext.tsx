import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { apiFetch, ConnectionError, setAuthToken } from '../lib/api.ts';
import type { User } from '../types.ts';

interface ServerHealth {
  connected: boolean;
  hasAdmin: boolean;
  requiresPasscode: boolean;
  checked: boolean;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  health: ServerHealth;
  checkConnection: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  register: (nama: string, email: string, password: string, kelas: string) => Promise<User>;
  bootstrapAdmin: (
    nama: string,
    email: string,
    password: string,
    passcode?: string
  ) => Promise<User>;
  updateUser: (nextUser: User) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [health, setHealth] = useState<ServerHealth>({
    connected: true,
    hasAdmin: true,
    requiresPasscode: false,
    checked: false,
  });

  const checkConnection = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<{
        ok: boolean;
        hasAdmin: boolean;
        requiresPasscode: boolean;
      }>('/api/health');
      setHealth({
        connected: Boolean(data.ok),
        hasAdmin: Boolean(data.hasAdmin),
        requiresPasscode: Boolean(data.requiresPasscode),
        checked: true,
      });
    } catch (err) {
      if (err instanceof ConnectionError || err instanceof Error) {
        setHealth((prev) => ({
          ...prev,
          connected: false,
          checked: true,
        }));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void checkConnection();
  }, [checkConnection]);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const res = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(
    async (nama: string, email: string, password: string, kelas: string): Promise<User> => {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ nama, email, password, kelas }),
      });
      setAuthToken(res.token);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const bootstrapAdmin = useCallback(
    async (nama: string, email: string, password: string, passcode?: string): Promise<User> => {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/bootstrap-admin', {
        method: 'POST',
        body: JSON.stringify({ nama, email, password, passcode }),
      });
      setAuthToken(res.token);
      setUser(res.user);
      setHealth((prev) => ({ ...prev, hasAdmin: true }));
      return res.user;
    },
    []
  );

  const updateUser = useCallback((nextUser: User) => {
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        health,
        checkConnection,
        login,
        register,
        bootstrapAdmin,
        updateUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider');
  }
  return ctx;
}
