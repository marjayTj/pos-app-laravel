import { apiLogin } from '../api';
import { DB, rpc } from '../db';

export type UserRole = 'owner' | 'cashier' | 'admin';
export const DEFAULT_ADMIN_NAME = 'Administrator';
export const DEFAULT_ADMIN_USERNAME = 'admin';
export const DEFAULT_ADMIN_PASSWORD = 'admin1234';

const n = (value: unknown) => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalizeUserRow = (row: any) => ({
  ...row,
  id: n(row?.id),
  store_id: n(row?.store_id),
  is_active: n(row?.is_active),
});

export const UsersRepo = {
  async ensureDefaultAdmin(_db: DB, storeId: number) {
    return n(await rpc<number>('users', 'ensureDefaultAdmin', { storeId }));
  },

  async findActiveByCredentials(_db: DB, username: string, password: string) {
    const result = await apiLogin(username.trim(), password);
    return {
      ...result.user,
      id: n(result.user?.id),
      store_id: n(result.user?.store_id),
      is_active: 1,
      role: result.user.role as UserRole,
    };
  },

  async verifyPassword(_db: DB, userId: number, password: string) {
    return rpc<boolean>('users', 'verifyPassword', { userId, password });
  },

  async verifyAdministratorPassword(_db: DB, storeId: number, password: string) {
    return rpc<boolean>('users', 'verifyAdministratorPassword', { storeId, password });
  },

  async getDefaultCashierId(_db: DB, storeId: number) {
    return n(await rpc<number>('users', 'getDefaultCashierId', { storeId }));
  },

  async listByStore(_db: DB, storeId: number) {
    const rows = await rpc<
      {
        id: number;
        store_id: number;
        name: string;
        username: string;
        email: string | null;
        role: UserRole;
        is_active: number;
        created_at: string;
        updated_at: string | null;
      }[]
    >('users', 'listByStore', { storeId });
    return rows.map(normalizeUserRow);
  },

  async create(
    _db: DB,
    payload: {
      store_id: number;
      name: string;
      username: string;
      email?: string | null;
      role?: UserRole;
      is_active?: number;
      password_hash?: string;
    },
  ) {
    return n(await rpc<number>('users', 'create', { payload }));
  },

  async update(
    _db: DB,
    userId: number,
    patch: Partial<{
      name: string;
      username: string;
      email: string | null;
      password_hash: string;
      role: UserRole;
      is_active: number;
    }>,
    storeId?: number,
  ) {
    await rpc<boolean>('users', 'update', { userId, patch, storeId });
  },

  async setActive(_db: DB, userId: number, isActive: number, storeId?: number) {
    await rpc<boolean>('users', 'setActive', { userId, isActive, storeId });
  },

  async remove(_db: DB, userId: number, storeId?: number) {
    await rpc<boolean>('users', 'remove', { userId, storeId });
  },
};
