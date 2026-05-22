import { DB, all, one, run } from '../db';

export type UserRole = 'owner' | 'cashier' | 'admin';
export const DEFAULT_ADMIN_NAME = 'Administrator';
export const DEFAULT_ADMIN_USERNAME = 'admin';
export const DEFAULT_ADMIN_PASSWORD = 'admin1234';

export const UsersRepo = {
  async ensureDefaultAdmin(db: DB, storeId: number) {
    const existingAdmin = await one<{ id: number }>(
      db,
      `SELECT id
       FROM users
       WHERE store_id = ? AND role = 'admin'
       ORDER BY id
       LIMIT 1`,
      [storeId],
    );
    if (existingAdmin?.id != null) return Number(existingAdmin.id);

    const existingUsername = await one<{ id: number }>(
      db,
      `SELECT id
       FROM users
       WHERE store_id = ? AND username = ?
       ORDER BY id
       LIMIT 1`,
      [storeId, DEFAULT_ADMIN_USERNAME],
    );

    if (existingUsername?.id != null) {
      await run(
        db,
        `UPDATE users
         SET name = ?,
             password_hash = ?,
             role = 'admin',
             is_active = 1,
             updated_at = datetime('now')
         WHERE id = ?`,
        [DEFAULT_ADMIN_NAME, DEFAULT_ADMIN_PASSWORD, existingUsername.id],
      );
      return Number(existingUsername.id);
    }

    const created = await run(
      db,
      `INSERT INTO users
       (store_id, name, username, email, password_hash, role, is_active, created_at, updated_at)
       VALUES (?, ?, ?, NULL, ?, 'admin', 1, datetime('now'), datetime('now'))`,
      [storeId, DEFAULT_ADMIN_NAME, DEFAULT_ADMIN_USERNAME, DEFAULT_ADMIN_PASSWORD],
    );

    return Number(created.lastInsertRowId);
  },

  async findActiveByCredentials(db: DB, username: string, password: string) {
    return one<{
      id: number;
      store_id: number;
      name: string;
      username: string;
      role: UserRole;
      is_active: number;
    }>(
      db,
      `SELECT id, store_id, name, username, role, is_active
       FROM users
       WHERE is_active = 1
         AND lower(username) = lower(?)
         AND password_hash = ?
       ORDER BY id
       LIMIT 1`,
      [username.trim(), password],
    );
  },

  async verifyPassword(db: DB, userId: number, password: string) {
    const row = await one<{ is_valid: number }>(
      db,
      `SELECT EXISTS (
         SELECT 1
         FROM users
         WHERE id = ?
           AND is_active = 1
           AND password_hash = ?
       ) AS is_valid`,
      [userId, password],
    );
    return Number(row?.is_valid ?? 0) > 0;
  },

  async verifyAdministratorPassword(db: DB, storeId: number, password: string) {
    const row = await one<{ is_valid: number }>(
      db,
      `SELECT EXISTS (
         SELECT 1
         FROM users
         WHERE store_id = ?
           AND is_active = 1
           AND role IN ('admin', 'owner')
           AND password_hash = ?
       ) AS is_valid`,
      [storeId, password],
    );
    return Number(row?.is_valid ?? 0) > 0;
  },

  async getDefaultCashierId(db: DB, storeId: number) {
    const existing = await one<{ id: number }>(
      db,
      `SELECT id
       FROM users
       WHERE store_id = ? AND is_active = 1 AND role = 'cashier'
       ORDER BY id
       LIMIT 1`,
      [storeId],
    );
    if (existing?.id != null) return existing.id;

    const r = await run(
      db,
      `INSERT INTO users
       (store_id, name, username, email, password_hash, role, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, 'cashier', 1, datetime('now'))`,
      [storeId, 'Default Cashier', `cashier_${storeId}`, null, 'local_dev_password_hash'],
    );

    return Number(r.lastInsertRowId);
  },

  async listByStore(db: DB, storeId: number) {
    return all<{
      id: number;
      store_id: number;
      name: string;
      username: string;
      email: string | null;
      role: UserRole;
      is_active: number;
      created_at: string;
      updated_at: string | null;
    }>(
      db,
      `SELECT id, store_id, name, username, email, role, is_active, created_at, updated_at
       FROM users
       WHERE store_id = ?
       ORDER BY id DESC`,
      [storeId],
    );
  },

  async create(
    db: DB,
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
    const r = await run(
      db,
      `INSERT INTO users
       (store_id, name, username, email, password_hash, role, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
      [
        payload.store_id,
        payload.name,
        payload.username,
        payload.email ?? null,
        payload.password_hash ?? 'local_dev_password_hash',
        payload.role ?? 'cashier',
        payload.is_active ?? 1,
      ],
    );
    return Number(r.lastInsertRowId);
  },

  async update(
    db: DB,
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
    await run(
      db,
      `UPDATE users
       SET name = COALESCE(?, name),
           username = COALESCE(?, username),
           email = ?,
           password_hash = COALESCE(?, password_hash),
           role = COALESCE(?, role),
           is_active = COALESCE(?, is_active),
           updated_at = datetime('now')
       WHERE id = ?${storeId == null ? '' : ' AND store_id = ?'}`,
      [
        patch.name ?? null,
        patch.username ?? null,
        patch.email ?? null,
        patch.password_hash ?? null,
        patch.role ?? null,
        patch.is_active ?? null,
        userId,
        ...(storeId == null ? [] : [storeId]),
      ],
    );
  },

  async setActive(db: DB, userId: number, isActive: number, storeId?: number) {
    await this.update(db, userId, { is_active: isActive }, storeId);
  },

  async remove(db: DB, userId: number, storeId?: number) {
    await run(
      db,
      `DELETE FROM users
       WHERE id = ?${storeId == null ? '' : ' AND store_id = ?'}`,
      [userId, ...(storeId == null ? [] : [storeId])],
    );
  },
};
