import { DB, rpc } from '../db';

const n = (value: unknown) => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalizeRows = (rows: any[], keys: string[]) =>
  rows.map((row) => {
    const next: any = { ...row };
    for (const key of keys) {
      if (key in next) next[key] = n(next[key]);
    }
    return next;
  });

const normalizeIncomingSummary = (row: any) => ({
  ...row,
  line_count: n(row?.line_count),
  total_qty: n(row?.total_qty),
  total_cost_amount: n(row?.total_cost_amount),
  total_selling_amount: n(row?.total_selling_amount),
});

const normalizeOutgoingSummary = normalizeIncomingSummary;

const normalizeIncomingItem = (row: any) => ({
  ...row,
  id: n(row?.id),
  item_id: n(row?.item_id),
  qty: n(row?.qty),
  cost: n(row?.cost),
  selling_price: n(row?.selling_price),
});

const normalizeOutgoingItem = normalizeIncomingItem;

const normalizeStockMovement = (row: any) => ({
  ...row,
  id: n(row?.id),
  qty_before: n(row?.qty_before),
  qty_change: n(row?.qty_change),
  qty_after: n(row?.qty_after),
  reference_id: row?.reference_id == null ? null : n(row.reference_id),
});

export const InventoryRepo = {
  async getNextIncomingNumber(_db: DB, storeId: number) {
    return n(await rpc<number>('inventory', 'getNextIncomingNumber', { storeId }));
  },

  async addIncoming(
    _db: DB,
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
    await rpc<boolean>('inventory', 'addIncoming', { payload });
  },

  async addIncomingBatch(
    _db: DB,
    payload: {
      store_id: number;
      created_by: number;
      purpose: 'restock' | 'adjustment';
      id_number?: string | null;
      remarks?: string | null;
      items: { item_id: number; qty: number; cost: number; selling_price: number }[];
    },
  ) {
    return rpc<string>('inventory', 'addIncomingBatch', { payload });
  },

  async addOutgoing(
    _db: DB,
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
    await rpc<boolean>('inventory', 'addOutgoing', { payload });
  },

  async getNextOutgoingNumber(_db: DB, storeId: number) {
    return n(await rpc<number>('inventory', 'getNextOutgoingNumber', { storeId }));
  },

  async addOutgoingBatch(
    _db: DB,
    payload: {
      store_id: number;
      created_by: number;
      purpose: 'pull_out' | 'adjustment';
      id_number?: string | null;
      remarks?: string | null;
      items: { item_id: number; qty: number; cost: number; selling_price: number }[];
    },
  ) {
    return rpc<string>('inventory', 'addOutgoingBatch', { payload });
  },

  async listIncoming(_db: DB, storeId: number, limit = 50) {
    const rows = await rpc<any[]>('inventory', 'listIncoming', { storeId, limit });
    return normalizeRows(rows, ['id', 'store_id', 'created_by', 'item_id', 'qty', 'cost', 'selling_price']);
  },

  async listIncomingTransactionSummaries(_db: DB, storeId: number, limit = 100) {
    const rows = await rpc<any[]>('inventory', 'listIncomingTransactionSummaries', { storeId, limit });
    return rows.map(normalizeIncomingSummary);
  },

  async listIncomingTransactionItems(_db: DB, storeId: number, idNumber: string) {
    const rows = await rpc<any[]>('inventory', 'listIncomingTransactionItems', { storeId, idNumber });
    return rows.map(normalizeIncomingItem);
  },

  async listOutgoing(_db: DB, storeId: number, limit = 50) {
    const rows = await rpc<any[]>('inventory', 'listOutgoing', { storeId, limit });
    return normalizeRows(rows, ['id', 'store_id', 'created_by', 'item_id', 'qty', 'cost', 'selling_price']);
  },

  async listOutgoingTransactionSummaries(_db: DB, storeId: number, limit = 100) {
    const rows = await rpc<any[]>('inventory', 'listOutgoingTransactionSummaries', { storeId, limit });
    return rows.map(normalizeOutgoingSummary);
  },

  async listOutgoingTransactionItems(_db: DB, storeId: number, idNumber: string) {
    const rows = await rpc<any[]>('inventory', 'listOutgoingTransactionItems', { storeId, idNumber });
    return rows.map(normalizeOutgoingItem);
  },

  async listStockMovements(_db: DB, storeId: number, limit = 100) {
    const rows = await rpc<any[]>('inventory', 'listStockMovements', { storeId, limit });
    return rows.map(normalizeStockMovement);
  },
};
