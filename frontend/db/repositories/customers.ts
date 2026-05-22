import { DB, one, run } from '../db';

type CustomerPayload = {
  store_id: number;
  customer_name: string;
  address?: string | null;
  tin?: string | null;
  business_style?: string | null;
};

const normalize = (value: string | null | undefined) => value?.trim() ?? '';

export const CustomersRepo = {
  async create(db: DB, payload: CustomerPayload) {
    const r = await run(
      db,
      `INSERT INTO customers
       (store_id, customer_name, address, tin, business_style, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
      [
        payload.store_id,
        payload.customer_name.trim(),
        payload.address?.trim() || null,
        payload.tin?.trim() || null,
        payload.business_style?.trim() || null,
      ],
    );

    return Number(r.lastInsertRowId);
  },

  async upsertByIdentity(
    db: DB,
    payload: {
      store_id: number;
      customer_name: string;
      address?: string | null;
      tin?: string | null;
      business_style?: string | null;
    },
  ) {
    const customerName = normalize(payload.customer_name);
    const address = normalize(payload.address);
    const tin = normalize(payload.tin);
    const businessStyle = normalize(payload.business_style);

    if (!customerName) return null;

    // Prefer TIN identity when available.
    let existing = tin
      ? await one<{ id: number }>(
          db,
          `SELECT id
           FROM customers
           WHERE store_id = ?
             AND lower(trim(COALESCE(tin, ''))) = lower(?)
           ORDER BY id
           LIMIT 1`,
          [payload.store_id, tin],
        )
      : null;

    if (!existing) {
      existing = await one<{ id: number }>(
        db,
        `SELECT id
         FROM customers
         WHERE store_id = ?
           AND lower(trim(customer_name)) = lower(?)
           AND trim(COALESCE(address, '')) = ?
           AND trim(COALESCE(business_style, '')) = ?
         ORDER BY id
         LIMIT 1`,
        [payload.store_id, customerName, address, businessStyle],
      );
    }

    if (!existing?.id) {
      return this.create(db, {
        store_id: payload.store_id,
        customer_name: customerName,
        address: address || null,
        tin: tin || null,
        business_style: businessStyle || null,
      });
    }

    await run(
      db,
      `UPDATE customers
       SET customer_name = ?,
           address = ?,
           tin = ?,
           business_style = ?,
           updated_at = datetime('now')
       WHERE id = ?`,
      [customerName, address || null, tin || null, businessStyle || null, existing.id],
    );

    return existing.id;
  },
};
