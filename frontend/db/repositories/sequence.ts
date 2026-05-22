import { DB, one, run } from '../db';

export function padNo(n: number, width = 8) {
  return String(n).padStart(width, '0');
}

export const SequencesRepo = {
  async ensure(db: DB, storeId: number) {
    await run(
      db,
      `INSERT OR IGNORE INTO sequences (store_id, next_receipt_no)
       VALUES (?, 1)`,
      [storeId],
    );
  },

  async nextReceiptNo(
    db: DB,
    storeId: number,
    options?: { inTransaction?: boolean },
  ): Promise<string> {
    await this.ensure(db, storeId);

    let result = '';

    const work = async () => {
      const row = await one<{ n: number }>(
        db,
        `SELECT next_receipt_no AS n FROM sequences WHERE store_id = ?`,
        [storeId],
      );

      const current = row?.n ?? 1;

      await run(
        db,
        `UPDATE sequences
         SET next_receipt_no = next_receipt_no + 1,
             updated_at = datetime('now')
         WHERE store_id = ?`,
        [storeId],
      );

      result = padNo(current, 8);
    };

    if (options?.inTransaction) {
      await work();
    } else {
      await db.withTransactionAsync(work);
    }

    return result;
  },
};
