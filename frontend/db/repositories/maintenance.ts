import { DB, one, run } from '../db';
import { StoresRepo } from './stores';
import { DEFAULT_ADMIN_NAME, DEFAULT_ADMIN_PASSWORD, DEFAULT_ADMIN_USERNAME } from './users';

export type ZapResult = {
  admin_user_id: number;
  store_id: number;
  username: string;
  password: string;
};

export const ZAP_ADMIN_USERNAME = DEFAULT_ADMIN_USERNAME;
export const ZAP_ADMIN_PASSWORD = DEFAULT_ADMIN_PASSWORD;

export const MaintenanceRepo = {
  async zapRecordsKeepOneAdmin(db: DB): Promise<ZapResult> {
    const storeId = await StoresRepo.getDefaultId(db);

    const existingAdmin = await one<{
      id: number;
      store_id: number;
    }>(
      db,
      `SELECT id, store_id
       FROM users
       WHERE role = 'admin'
       ORDER BY id
       LIMIT 1`,
    );

    const fallbackUser = await one<{
      id: number;
      store_id: number;
    }>(
      db,
      `SELECT id, store_id
       FROM users
       ORDER BY id
       LIMIT 1`,
    );

    let adminUserId = Number(existingAdmin?.id ?? fallbackUser?.id ?? 0);
    const adminStoreId = Number(existingAdmin?.store_id ?? fallbackUser?.store_id ?? storeId);

    await db.execAsync('BEGIN IMMEDIATE TRANSACTION;');
    try {
      await run(db, `DELETE FROM z_readings`);
      await run(db, `DELETE FROM x_readings`);
      await run(db, `DELETE FROM tender_declarations`);
      await run(db, `DELETE FROM sale_items`);
      await run(db, `DELETE FROM sales`);
      await run(db, `DELETE FROM incoming`);
      await run(db, `DELETE FROM outgoing_items`);
      await run(db, `DELETE FROM stock_movements`);
      await run(db, `DELETE FROM customers`);
      await run(db, `DELETE FROM items`);
      await run(db, `DELETE FROM categories`);
      await run(db, `DELETE FROM sequences`);

      if (adminUserId > 0) {
        await run(db, `DELETE FROM users WHERE id <> ?`, [adminUserId]);
        await run(
          db,
          `UPDATE users
           SET store_id = ?,
               name = ?,
               username = ?,
               email = NULL,
               password_hash = ?,
               role = 'admin',
               is_active = 1,
               updated_at = datetime('now')
           WHERE id = ?`,
          [adminStoreId, DEFAULT_ADMIN_NAME, ZAP_ADMIN_USERNAME, ZAP_ADMIN_PASSWORD, adminUserId],
        );
      } else {
        const created = await run(
          db,
          `INSERT INTO users
           (store_id, name, username, email, password_hash, role, is_active, created_at, updated_at)
           VALUES (?, ?, ?, NULL, ?, 'admin', 1, datetime('now'), datetime('now'))`,
          [adminStoreId, DEFAULT_ADMIN_NAME, ZAP_ADMIN_USERNAME, ZAP_ADMIN_PASSWORD],
        );
        adminUserId = Number(created.lastInsertRowId);
      }

      await run(
        db,
        `INSERT INTO sequences (store_id, next_receipt_no, updated_at)
         VALUES (?, 1, datetime('now'))`,
        [adminStoreId],
      );

      await db.execAsync(
        `DELETE FROM sqlite_sequence
         WHERE name IN (
           'categories',
           'customers',
           'incoming',
           'items',
           'outgoing_items',
           'sale_items',
           'sales',
           'stock_movements',
           'tender_declarations',
           'x_readings',
           'z_readings'
         )`,
      );

      await db.execAsync('COMMIT;');
    } catch (error) {
      await db.execAsync('ROLLBACK;');
      throw error;
    }

    return {
      admin_user_id: adminUserId,
      store_id: adminStoreId,
      username: ZAP_ADMIN_USERNAME,
      password: ZAP_ADMIN_PASSWORD,
    };
  },
};
