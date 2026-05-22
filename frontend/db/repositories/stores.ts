// src/db/repositories/stores.ts
import { DB, all, one, run } from '../db';

export const StoresRepo = {
  async create(
    db: DB,
    data: { name: string; address?: string; tin?: string; phone?: string; vat_rate?: number },
  ) {
    const r = await run(
      db,
      `INSERT INTO stores (name, address, tin, phone, vat_rate, created_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))`,
      [data.name, data.address ?? null, data.tin ?? null, data.phone ?? null, data.vat_rate ?? 0],
    );
    return Number(r.lastInsertRowId);
  },

  async list(db: DB) {
    return all(db, `SELECT * FROM stores ORDER BY id DESC`);
  },

  async getById(db: DB, id: number) {
    return one<{
      id: number;
      name: string;
      address: string | null;
      tin: string | null;
      phone: string | null;
      vat_rate: number;
      created_at: string;
      updated_at: string | null;
    }>(
      db,
      `SELECT *
       FROM stores
       WHERE id = ?
       LIMIT 1`,
      [id],
    );
  },

  async getDefaultId(db: DB) {
    const existing = await one<{ id: number }>(
      db,
      `SELECT id
       FROM stores
       ORDER BY id
       LIMIT 1`,
    );
    if (existing?.id != null) return existing.id;

    return this.create(db, { name: 'Main Store' });
  },

  async update(
    db: DB,
    id: number,
    patch: { name?: string; address?: string; tin?: string; phone?: string; vat_rate?: number },
  ) {
    await run(
      db,
      `UPDATE stores
       SET name = COALESCE(?, name),
           address = COALESCE(?, address),
           tin = COALESCE(?, tin),
           phone = COALESCE(?, phone),
           vat_rate = COALESCE(?, vat_rate),
           updated_at = datetime('now')
       WHERE id = ?`,
      [
        patch.name ?? null,
        patch.address ?? null,
        patch.tin ?? null,
        patch.phone ?? null,
        patch.vat_rate ?? null,
        id,
      ],
    );
  },

  async remove(db: DB, id: number) {
    await run(db, `DELETE FROM stores WHERE id = ?`, [id]);
  },
};
