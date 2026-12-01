import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getSessionUser, loadToken, logoutSession, saveToken, setUnauthorizedHandler, type User } from '@/lib/api';

/** Resposta de login/cadastro/Google para o app: o usuário mais o token da sessão. */
export type SessionUser = User & { token?: string };

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  /** Chamado depois que o servidor abriu a sessão; guarda o token no SecureStore. */
  login: (user: SessionUser) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (updates: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Sessão expirada no meio do uso: volta para o login
    setUnauthorizedHandler(() => {
      saveToken(null);
      setUser(null);
    });
    (async () => {
      try {
        if (await loadToken()) setUser(await getSessionUser());
      } catch {
        // sem internet: mantém o token e mostra o login até conseguir falar com o servidor
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = async ({ token, ...data }: SessionUser) => {
    await saveToken(token);
    setUser(data);
  };

  const logout = async () => {
    logoutSession().catch(() => {});
    await saveToken(null);
    setUser(null);
  };

  const updateUser = (updates: Partial<User>) => setUser(prev => (prev ? { ...prev, ...updates } : prev));

  return <AuthContext.Provider value={{ user, loading, login, logout, updateUser }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
