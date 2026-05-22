import { DB, all, one, run } from '../db';

export const CategoriesRepo = {
  async listByStore(db: DB, storeId: number) {
    return all<{ id: number; name: string }>(
      db,
      `SELECT id, name
       FROM categories
       WHERE store_id = ? AND is_active = 1
       ORDER BY name`,
      [storeId],
    );
  },

  async get(db: DB, categoryId: number, storeId?: number) {
    if (storeId == null) {
      return one<{ id: number; store_id: number; name: string }>(
        db,
        `SELECT id, store_id, name
         FROM categories
         WHERE id = ? AND is_active = 1`,
        [categoryId],
      );
    }
    return one<{ id: number; store_id: number; name: string }>(
      db,
      `SELECT id, store_id, name
       FROM categories
       WHERE id = ? AND store_id = ? AND is_active = 1`,
      [categoryId, storeId],
    );
  },

  async findByName(db: DB, storeId: number, name: string) {
    const normalized = name.trim().toLowerCase();
    if (!normalized) return null;

    return one<{ id: number; name: string }>(
      db,
      `SELECT id, name
       FROM categories
       WHERE store_id = ?
         AND is_active = 1
         AND lower(name) = ?
       LIMIT 1`,
      [storeId, normalized],
    );
  },

  async insert(db: DB, data: { store_id: number; name: string }) {
    const normalized = data.name.trim();
    if (!normalized) {
      throw new Error('Category name is required');
    }

    const r = await run(
      db,
      `INSERT INTO categories (store_id, name, is_active, created_at)
       VALUES (?, ?, 1, datetime('now'))`,
      [data.store_id, normalized],
    );
    return Number(r.lastInsertRowId);
  },

  async update(
    db: DB,
    categoryId: number,
    patch: Partial<{ name: string; is_active: number }>,
    storeId?: number,
  ) {
    const nextName = patch.name?.trim() ?? null;
    await run(
      db,
      `UPDATE categories
       SET name = COALESCE(?, name),
           is_active = COALESCE(?, is_active),
           updated_at = datetime('now')
       WHERE id = ?${storeId == null ? '' : ' AND store_id = ?'}`,
      [nextName, patch.is_active ?? null, categoryId, ...(storeId == null ? [] : [storeId])],
    );
  },

  async remove(db: DB, categoryId: number, storeId?: number) {
    await run(
      db,
      `UPDATE categories
       SET is_active = 0, updated_at = datetime('now')
       WHERE id = ?${storeId == null ? '' : ' AND store_id = ?'}`,
      [categoryId, ...(storeId == null ? [] : [storeId])],
    );
  },
};
