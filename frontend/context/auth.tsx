import { StoresRepo, UsersRepo, getDb, type UserRole } from '@/db';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

type SessionUser = {
  id: number;
  store_id: number;
  name: string;
  username: string;
  role: UserRole;
};

type SignInResult = { ok: true; user: SessionUser } | { ok: false; error: string };

type AuthContextValue = {
  user: SessionUser | null;
  isAdmin: boolean;
  signIn: (username: string, password: string) => Promise<SignInResult>;
  signOut: () => void;
  verifyCurrentPassword: (password: string) => Promise<boolean>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<SessionUser | null>(null);

  const signIn = useCallback(async (username: string, password: string): Promise<SignInResult> => {
    const normalizedUsername = username.trim();
    if (!normalizedUsername || !password) {
      return { ok: false, error: 'Username and password are required.' };
    }

    const db = await getDb();
    const storeId = await StoresRepo.getDefaultId(db);
    await UsersRepo.ensureDefaultAdmin(db, storeId);

    const row = await UsersRepo.findActiveByCredentials(db, normalizedUsername, password);
    if (!row) {
      return { ok: false, error: 'Invalid username or password.' };
    }

    const sessionUser: SessionUser = {
      id: Number(row.id),
      store_id: Number(row.store_id),
      name: row.name,
      username: row.username,
      role: row.role,
    };
    setUser(sessionUser);
    return { ok: true, user: sessionUser };
  }, []);

  const signOut = useCallback(() => {
    setUser(null);
  }, []);

  const verifyCurrentPassword = useCallback(
    async (password: string) => {
      if (!user || !password) return false;
      const db = await getDb();
      return UsersRepo.verifyPassword(db, user.id, password);
    },
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => {
      const normalizedRole = String(user?.role ?? '').trim().toLowerCase();
      const normalizedUsername = String(user?.username ?? '').trim().toLowerCase();
      const hasAdminAccess =
        normalizedRole === 'admin' || normalizedRole === 'owner' || normalizedUsername === 'admin';

      return {
        user,
        isAdmin: hasAdminAccess,
        signIn,
        signOut,
        verifyCurrentPassword,
      };
    },
    [signIn, signOut, user, verifyCurrentPassword],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
