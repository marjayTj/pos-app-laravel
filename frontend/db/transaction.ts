// src/db/transaction.ts
import { DB } from './db';

export async function inTx<T>(db: DB, fn: () => Promise<T>): Promise<T> {
  await db.execAsync('BEGIN');
  try {
    const result = await fn();
    await db.execAsync('COMMIT');
    return result;
  } catch (e) {
    await db.execAsync('ROLLBACK');
    throw e;
  }
}
