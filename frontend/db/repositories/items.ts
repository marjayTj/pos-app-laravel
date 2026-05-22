// (CRUD + stock)
import { DB, all, one, run } from '../db';

export type SellBy = 'unit' | 'fraction';

export const ItemsRepo = {
  async insert(
    db: DB,
    data: {
      store_id: number;
      category_id: number;
      name: string;
      barcode?: string | null;
      sell_by: SellBy;
      fraction_unit?: string | null;
      image_uri?: string | null;
      selling_price: number;
      cost_price: number;
      stock_qty?: number;
      min_stock?: number | null;
      max_stock?: number | null;
      expiration_date?: string | null;
    },
  ) {
    const r = await run(
      db,
      `INSERT INTO items
       (
         store_id, category_id, name, barcode, image_uri, sell_by, fraction_unit,
         selling_price, cost_price, stock_qty, min_stock, max_stock, expiration_date, is_active, created_at
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, datetime('now'))`,
      [
        data.store_id,
        data.category_id,
        data.name,
        data.barcode ?? null,
        data.image_uri ?? null,
        data.sell_by,
        data.fraction_unit ?? null,
        data.selling_price,
        data.cost_price,
        data.stock_qty ?? 0,
        data.min_stock ?? null,
        data.max_stock ?? null,
        data.expiration_date ?? null,
      ],
    );
    return Number(r.lastInsertRowId);
  },

  async listByStore(db: DB, storeId: number) {
    return all(
      db,
      `SELECT i.*, c.name AS category_name
       FROM items i
       JOIN categories c ON c.id = i.category_id
       WHERE i.store_id = ? AND i.is_active = 1
       ORDER BY i.name`,
      [storeId],
    );
  },

  async get(db: DB, itemId: number, storeId?: number) {
    if (storeId == null) {
      return one(db, `SELECT * FROM items WHERE id = ?`, [itemId]);
    }
    return one(db, `SELECT * FROM items WHERE id = ? AND store_id = ?`, [itemId, storeId]);
  },

  async getWithCategory(db: DB, itemId: number, storeId: number) {
    return one<{
      id: number;
      category_id: number;
      category_name: string;
      name: string;
      barcode: string | null;
      image_uri: string | null;
      sell_by: SellBy;
      fraction_unit: string | null;
      selling_price: number;
      cost_price: number;
      stock_qty: number;
      min_stock: number | null;
      max_stock: number | null;
      expiration_date: string | null;
    }>(
      db,
      `SELECT i.id,
              i.category_id,
              c.name AS category_name,
              i.name,
              i.barcode,
              i.image_uri,
              i.sell_by,
              i.fraction_unit,
              i.selling_price,
              i.cost_price,
              i.stock_qty,
              i.min_stock,
              i.max_stock,
              i.expiration_date
       FROM items i
       JOIN categories c ON c.id = i.category_id
       WHERE i.id = ? AND i.store_id = ? AND i.is_active = 1`,
      [itemId, storeId],
    );
  },

  async update(
    db: DB,
    itemId: number,
    patch: Partial<{
      category_id: number;
      name: string;
      barcode: string | null;
      image_uri: string | null;
      sell_by: SellBy;
      fraction_unit: string | null;
      selling_price: number;
      cost_price: number;
      stock_qty: number;
      min_stock: number | null;
      max_stock: number | null;
      expiration_date: string | null;
      is_active: number; // 0/1
    }>,
    storeId?: number,
  ) {
    await run(
      db,
      `UPDATE items
       SET category_id = COALESCE(?, category_id),
           name = COALESCE(?, name),
           barcode = COALESCE(?, barcode),
           image_uri = COALESCE(?, image_uri),
           sell_by = COALESCE(?, sell_by),
           fraction_unit = COALESCE(?, fraction_unit),
           selling_price = COALESCE(?, selling_price),
           cost_price = COALESCE(?, cost_price),
           stock_qty = COALESCE(?, stock_qty),
           min_stock = COALESCE(?, min_stock),
           max_stock = COALESCE(?, max_stock),
           expiration_date = COALESCE(?, expiration_date),
           is_active = COALESCE(?, is_active),
           updated_at = datetime('now')
       WHERE id = ?${storeId == null ? '' : ' AND store_id = ?'}`,
      [
        patch.category_id ?? null,
        patch.name ?? null,
        patch.barcode ?? null,
        patch.image_uri ?? null,
        patch.sell_by ?? null,
        patch.fraction_unit ?? null,
        patch.selling_price ?? null,
        patch.cost_price ?? null,
        patch.stock_qty ?? null,
        patch.min_stock ?? null,
        patch.max_stock ?? null,
        patch.expiration_date ?? null,
        patch.is_active ?? null,
        itemId,
        ...(storeId == null ? [] : [storeId]),
      ],
    );
  },

  async remove(db: DB, itemId: number, storeId?: number) {
    // soft delete
    await run(
      db,
      `UPDATE items
       SET is_active = 0, updated_at = datetime('now')
       WHERE id = ?${storeId == null ? '' : ' AND store_id = ?'}`,
      [itemId, ...(storeId == null ? [] : [storeId])],
    );
  },

  async addStock(db: DB, itemId: number, qty: number, storeId?: number) {
    const r = await run(
      db,
      `UPDATE items
       SET stock_qty = stock_qty + ?, updated_at = datetime('now')
       WHERE id = ?${storeId == null ? '' : ' AND store_id = ?'}`,
      [qty, itemId, ...(storeId == null ? [] : [storeId])],
    );
    if (r.changes === 0 && storeId != null) {
      throw new Error('Item not found for store');
    }
  },

  async deductStock(db: DB, itemId: number, qty: number, storeId?: number) {
    const r = await run(
      db,
      `UPDATE items
       SET stock_qty = stock_qty - ?, updated_at = datetime('now')
       WHERE id = ? AND stock_qty >= ?${storeId == null ? '' : ' AND store_id = ?'}`,
      [qty, itemId, qty, ...(storeId == null ? [] : [storeId])],
    );
    if (r.changes === 0) throw new Error('Insufficient stock or item not found for store');
  },

  async listLowStocks(db: DB, storeId: number) {
    return all<{
      id: number;
      name: string;
      barcode: string | null;
      stock_qty: number;
      min_stock: number | null;
      max_stock: number | null;
      category_name: string;
      expiration_date: string | null;
    }>(
      db,
      `SELECT i.id,
              i.name,
              i.barcode,
              i.stock_qty,
              i.min_stock,
              i.max_stock,
              i.expiration_date,
              c.name AS category_name
       FROM items i
       JOIN categories c ON c.id = i.category_id
       WHERE i.store_id = ?
         AND i.is_active = 1
         AND i.min_stock IS NOT NULL
         AND i.stock_qty <= i.min_stock
       ORDER BY i.stock_qty ASC, i.name ASC`,
      [storeId],
    );
  },

  async listOverStocks(db: DB, storeId: number) {
    return all<{
      id: number;
      name: string;
      barcode: string | null;
      stock_qty: number;
      min_stock: number | null;
      max_stock: number | null;
      category_name: string;
      expiration_date: string | null;
    }>(
      db,
      `SELECT i.id,
              i.name,
              i.barcode,
              i.stock_qty,
              i.min_stock,
              i.max_stock,
              i.expiration_date,
              c.name AS category_name
       FROM items i
       JOIN categories c ON c.id = i.category_id
       WHERE i.store_id = ?
         AND i.is_active = 1
         AND i.max_stock IS NOT NULL
         AND i.stock_qty >= i.max_stock
       ORDER BY i.stock_qty DESC, i.name ASC`,
      [storeId],
    );
  },

  async listExpiryTracking(db: DB, storeId: number) {
    return all<{
      id: number;
      name: string;
      barcode: string | null;
      stock_qty: number;
      expiration_date: string | null;
      category_name: string;
      min_stock: number | null;
      max_stock: number | null;
    }>(
      db,
      `SELECT i.id,
              i.name,
              i.barcode,
              i.stock_qty,
              i.expiration_date,
              i.min_stock,
              i.max_stock,
              c.name AS category_name
       FROM items i
       JOIN categories c ON c.id = i.category_id
       WHERE i.store_id = ?
         AND i.is_active = 1
         AND NULLIF(TRIM(COALESCE(i.expiration_date, '')), '') IS NOT NULL
       ORDER BY date(i.expiration_date) ASC, i.name ASC`,
      [storeId],
    );
  },
};
