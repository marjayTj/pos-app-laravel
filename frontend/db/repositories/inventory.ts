import { DB, all, one, run } from '../db';
import { ItemsRepo } from './items';

export const InventoryRepo = {
  async getNextIncomingNumber(db: DB, storeId: number) {
    const row = await one<{ max_no: number | null }>(
      db,
      `SELECT MAX(CAST(id_number AS INTEGER)) AS max_no
       FROM incoming
       WHERE store_id = ?
         AND NULLIF(TRIM(COALESCE(id_number, '')), '') IS NOT NULL
         AND TRIM(id_number) GLOB '[0-9]*'`,
      [storeId],
    );

    return Number(row?.max_no ?? 0) + 1;
  },

  async addIncoming(
    db: DB,
    payload: {
      store_id: number;
      created_by: number;
      purpose: 'restock' | 'adjustment';
      id_number?: string | null;
      remarks?: string | null;
      item_id: number;
      qty: number;
      cost: number;
      selling_price: number;
    },
  ) {
    await db.withTransactionAsync(async () => {
      // get qty_before
      const item = await one<{ stock_qty: number }>(
        db,
        `SELECT stock_qty FROM items WHERE id = ? AND store_id = ?`,
        [payload.item_id, payload.store_id],
      );
      const before = item?.stock_qty ?? 0;

      await run(
        db,
        `INSERT INTO incoming
         (store_id, id_number, purpose, remarks, item_id, qty, cost, selling_price, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
        [
          payload.store_id,
          payload.id_number ?? null,
          payload.purpose,
          payload.remarks,
          payload.item_id,
          payload.qty,
          payload.cost,
          payload.selling_price,
          payload.created_by,
        ],
      );

      await ItemsRepo.addStock(db, payload.item_id, payload.qty, payload.store_id);

      const afterRow = await one<{ stock_qty: number }>(
        db,
        `SELECT stock_qty FROM items WHERE id = ? AND store_id = ?`,
        [payload.item_id, payload.store_id],
      );
      const after = afterRow?.stock_qty ?? before + payload.qty;

      await run(
        db,
        `INSERT INTO stock_movements
         (store_id, item_id, movement_type, qty_before, qty_change, qty_after, reference_type, reference_id, created_by, created_at)
         VALUES (?, ?, 'restock', ?, ?, ?, 'incoming', NULL, ?, datetime('now'))`,
        [payload.store_id, payload.item_id, before, payload.qty, after, payload.created_by],
      );
    });
  },

  async addIncomingBatch(
    db: DB,
    payload: {
      store_id: number;
      created_by: number;
      purpose: 'restock' | 'adjustment';
      id_number?: string | null;
      remarks?: string | null;
      items: {
        item_id: number;
        qty: number;
        cost: number;
        selling_price: number;
      }[];
    },
  ) {
    const validItems = payload.items.filter((item) => item.qty > 0);
    if (validItems.length === 0) {
      throw new Error('At least one incoming item with qty > 0 is required');
    }

    const nextIncomingNo =
      payload.id_number?.trim() ||
      String(await InventoryRepo.getNextIncomingNumber(db, payload.store_id));

    await db.withTransactionAsync(async () => {
      for (const line of validItems) {
        const item = await one<{ stock_qty: number }>(
          db,
          `SELECT stock_qty FROM items WHERE id = ? AND store_id = ?`,
          [line.item_id, payload.store_id],
        );
        const before = item?.stock_qty ?? 0;

        await run(
          db,
          `INSERT INTO incoming
           (store_id, id_number, purpose, remarks, item_id, qty, cost, selling_price, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
          [
            payload.store_id,
            nextIncomingNo,
            payload.purpose,
            payload.remarks?.trim() || null,
            line.item_id,
            line.qty,
            line.cost,
            line.selling_price,
            payload.created_by,
          ],
        );

        await ItemsRepo.addStock(db, line.item_id, line.qty, payload.store_id);

        const afterRow = await one<{ stock_qty: number }>(
          db,
          `SELECT stock_qty FROM items WHERE id = ? AND store_id = ?`,
          [line.item_id, payload.store_id],
        );
        const after = afterRow?.stock_qty ?? before + line.qty;

        await run(
          db,
          `INSERT INTO stock_movements
           (store_id, item_id, movement_type, qty_before, qty_change, qty_after, reference_type, reference_id, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 'incoming', NULL, ?, datetime('now'))`,
          [
            payload.store_id,
            line.item_id,
            payload.purpose === 'adjustment' ? 'adjustment' : 'restock',
            before,
            line.qty,
            after,
            payload.created_by,
          ],
        );
      }
    });

    return nextIncomingNo;
  },

  async addOutgoing(
    db: DB,
    payload: {
      store_id: number;
      created_by: number;
      purpose: 'pull_out' | 'adjustment';
      id_number?: string | null;
      remarks?: string | null;
      item_id: number;
      qty: number;
      cost: number;
      selling_price: number;
    },
  ) {
    await db.withTransactionAsync(async () => {
      const item = await one<{ stock_qty: number }>(
        db,
        `SELECT stock_qty FROM items WHERE id = ? AND store_id = ?`,
        [payload.item_id, payload.store_id],
      );
      const before = item?.stock_qty ?? 0;

      await run(
        db,
        `INSERT INTO outgoing_items
         (store_id, id_number, purpose, remarks, item_id, qty, cost, selling_price, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
        [
          payload.store_id,
          payload.id_number ?? null,
          payload.purpose,
          payload.remarks,
          payload.item_id,
          payload.qty,
          payload.cost,
          payload.selling_price,
          payload.created_by,
        ],
      );

      await ItemsRepo.deductStock(db, payload.item_id, payload.qty, payload.store_id);

      const afterRow = await one<{ stock_qty: number }>(
        db,
        `SELECT stock_qty FROM items WHERE id = ? AND store_id = ?`,
        [payload.item_id, payload.store_id],
      );
      const after = afterRow?.stock_qty ?? before - payload.qty;
      const movementType = payload.purpose === 'pull_out' ? 'pull_out' : 'adjustment';

      await run(
        db,
        `INSERT INTO stock_movements
         (store_id, item_id, movement_type, qty_before, qty_change, qty_after, reference_type, reference_id, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'outgoing_items', NULL, ?, datetime('now'))`,
        [
          payload.store_id,
          payload.item_id,
          movementType,
          before,
          -payload.qty,
          after,
          payload.created_by,
        ],
      );
    });
  },

  async getNextOutgoingNumber(db: DB, storeId: number) {
    const row = await one<{ max_no: number | null }>(
      db,
      `SELECT MAX(CAST(id_number AS INTEGER)) AS max_no
       FROM outgoing_items
       WHERE store_id = ?
         AND NULLIF(TRIM(COALESCE(id_number, '')), '') IS NOT NULL
         AND TRIM(id_number) GLOB '[0-9]*'`,
      [storeId],
    );

    return Number(row?.max_no ?? 0) + 1;
  },

  async addOutgoingBatch(
    db: DB,
    payload: {
      store_id: number;
      created_by: number;
      purpose: 'pull_out' | 'adjustment';
      id_number?: string | null;
      remarks?: string | null;
      items: {
        item_id: number;
        qty: number;
        cost: number;
        selling_price: number;
      }[];
    },
  ) {
    const validItems = payload.items.filter((item) => item.qty > 0);
    if (validItems.length === 0) {
      throw new Error('At least one outgoing item with qty > 0 is required');
    }

    const nextOutgoingNo =
      payload.id_number?.trim() ||
      String(await InventoryRepo.getNextOutgoingNumber(db, payload.store_id));

    await db.withTransactionAsync(async () => {
      for (const line of validItems) {
        const item = await one<{ stock_qty: number }>(
          db,
          `SELECT stock_qty FROM items WHERE id = ? AND store_id = ?`,
          [line.item_id, payload.store_id],
        );
        const before = item?.stock_qty ?? 0;

        await run(
          db,
          `INSERT INTO outgoing_items
           (store_id, id_number, purpose, remarks, item_id, qty, cost, selling_price, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
          [
            payload.store_id,
            nextOutgoingNo,
            payload.purpose,
            payload.remarks?.trim() || null,
            line.item_id,
            line.qty,
            line.cost,
            line.selling_price,
            payload.created_by,
          ],
        );

        await ItemsRepo.deductStock(db, line.item_id, line.qty, payload.store_id);

        const afterRow = await one<{ stock_qty: number }>(
          db,
          `SELECT stock_qty FROM items WHERE id = ? AND store_id = ?`,
          [line.item_id, payload.store_id],
        );
        const after = afterRow?.stock_qty ?? before - line.qty;
        const movementType = payload.purpose === 'pull_out' ? 'pull_out' : 'adjustment';

        await run(
          db,
          `INSERT INTO stock_movements
           (store_id, item_id, movement_type, qty_before, qty_change, qty_after, reference_type, reference_id, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 'outgoing_items', NULL, ?, datetime('now'))`,
          [
            payload.store_id,
            line.item_id,
            movementType,
            before,
            -line.qty,
            after,
            payload.created_by,
          ],
        );
      }
    });

    return nextOutgoingNo;
  },

  async listIncoming(db: DB, storeId: number, limit = 50) {
    return all(
      db,
      `SELECT inc.*, it.name AS item_name
       FROM incoming inc
       JOIN items it ON it.id = inc.item_id
       WHERE inc.store_id = ?
       ORDER BY inc.id DESC
       LIMIT ?`,
      [storeId, limit],
    );
  },

  async listIncomingTransactionSummaries(db: DB, storeId: number, limit = 100) {
    return all<{
      id_number: string;
      purpose: 'restock' | 'adjustment';
      line_count: number;
      total_qty: number;
      total_cost_amount: number;
      total_selling_amount: number;
      latest_created_at: string;
      remarks: string | null;
    }>(
      db,
      `SELECT
         COALESCE(NULLIF(TRIM(id_number), ''), 'N/A') AS id_number,
         MAX(purpose) AS purpose,
         COUNT(*) AS line_count,
         COALESCE(SUM(qty), 0) AS total_qty,
         COALESCE(SUM(qty * cost), 0) AS total_cost_amount,
         COALESCE(SUM(qty * selling_price), 0) AS total_selling_amount,
         MAX(created_at) AS latest_created_at,
         MAX(remarks) AS remarks
       FROM incoming
       WHERE store_id = ?
       GROUP BY COALESCE(NULLIF(TRIM(id_number), ''), 'N/A')
       ORDER BY MAX(id) DESC
       LIMIT ?`,
      [storeId, limit],
    );
  },

  async listIncomingTransactionItems(db: DB, storeId: number, idNumber: string) {
    return all<{
      id: number;
      id_number: string | null;
      purpose: 'restock' | 'adjustment';
      remarks: string | null;
      item_id: number;
      item_name: string;
      category_name: string;
      qty: number;
      cost: number;
      selling_price: number;
      created_at: string;
    }>(
      db,
      `SELECT
         inc.id,
         inc.id_number,
         inc.purpose,
         inc.remarks,
         inc.item_id,
         it.name AS item_name,
         COALESCE(c.name, 'Uncategorized') AS category_name,
         inc.qty,
         inc.cost,
         inc.selling_price,
         inc.created_at
       FROM incoming inc
       JOIN items it ON it.id = inc.item_id
       LEFT JOIN categories c ON c.id = it.category_id
       WHERE inc.store_id = ?
         AND COALESCE(NULLIF(TRIM(inc.id_number), ''), 'N/A') = ?
       ORDER BY inc.id ASC`,
      [storeId, idNumber],
    );
  },

  async listOutgoing(db: DB, storeId: number, limit = 50) {
    return all(
      db,
      `SELECT og.*, it.name AS item_name
       FROM outgoing_items og
       JOIN items it ON it.id = og.item_id
       WHERE og.store_id = ?
       ORDER BY og.id DESC
       LIMIT ?`,
      [storeId, limit],
    );
  },

  async listOutgoingTransactionSummaries(db: DB, storeId: number, limit = 100) {
    return all<{
      id_number: string;
      purpose: 'pull_out' | 'adjustment';
      line_count: number;
      total_qty: number;
      total_cost_amount: number;
      total_selling_amount: number;
      latest_created_at: string;
      remarks: string | null;
    }>(
      db,
      `SELECT
         COALESCE(NULLIF(TRIM(id_number), ''), 'N/A') AS id_number,
         MAX(purpose) AS purpose,
         COUNT(*) AS line_count,
         COALESCE(SUM(qty), 0) AS total_qty,
         COALESCE(SUM(qty * cost), 0) AS total_cost_amount,
         COALESCE(SUM(qty * selling_price), 0) AS total_selling_amount,
         MAX(created_at) AS latest_created_at,
         MAX(remarks) AS remarks
       FROM outgoing_items
       WHERE store_id = ?
       GROUP BY COALESCE(NULLIF(TRIM(id_number), ''), 'N/A')
       ORDER BY MAX(id) DESC
       LIMIT ?`,
      [storeId, limit],
    );
  },

  async listOutgoingTransactionItems(db: DB, storeId: number, idNumber: string) {
    return all<{
      id: number;
      id_number: string | null;
      purpose: 'pull_out' | 'adjustment';
      remarks: string | null;
      item_id: number;
      item_name: string;
      category_name: string;
      qty: number;
      cost: number;
      selling_price: number;
      created_at: string;
    }>(
      db,
      `SELECT
         og.id,
         og.id_number,
         og.purpose,
         og.remarks,
         og.item_id,
         it.name AS item_name,
         COALESCE(c.name, 'Uncategorized') AS category_name,
         og.qty,
         og.cost,
         og.selling_price,
         og.created_at
       FROM outgoing_items og
       JOIN items it ON it.id = og.item_id
       LEFT JOIN categories c ON c.id = it.category_id
       WHERE og.store_id = ?
         AND COALESCE(NULLIF(TRIM(og.id_number), ''), 'N/A') = ?
       ORDER BY og.id ASC`,
      [storeId, idNumber],
    );
  },

  async listStockMovements(db: DB, storeId: number, limit = 100) {
    return all(
      db,
      `SELECT sm.*, it.name AS item_name, u.name AS created_by_name
       FROM stock_movements sm
       JOIN items it ON it.id = sm.item_id
       LEFT JOIN users u ON u.id = sm.created_by
       WHERE sm.store_id = ?
       ORDER BY sm.id DESC
       LIMIT ?`,
      [storeId, limit],
    );
  },
};
