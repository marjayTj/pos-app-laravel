import { DB, rpc } from '../db';

export type SellBy = 'unit' | 'fraction';

const n = (value: unknown) => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalizeItemRow = (row: any) => ({
  ...row,
  id: n(row?.id),
  category_id: n(row?.category_id),
  stock_qty: n(row?.stock_qty),
  min_stock: row?.min_stock == null ? null : n(row.min_stock),
  max_stock: row?.max_stock == null ? null : n(row.max_stock),
  selling_price: n(row?.selling_price),
  cost_price: n(row?.cost_price),
});

const normalizeAlertRow = (row: any) => ({
  ...row,
  id: n(row?.id),
  category_id: row?.category_id == null ? row?.category_id : n(row.category_id),
  stock_qty: row?.stock_qty == null ? row?.stock_qty : n(row.stock_qty),
  min_stock: row?.min_stock == null ? row?.min_stock : n(row.min_stock),
  max_stock: row?.max_stock == null ? row?.max_stock : n(row.max_stock),
  selling_price: row?.selling_price == null ? row?.selling_price : n(row.selling_price),
  cost_price: row?.cost_price == null ? row?.cost_price : n(row.cost_price),
  qty: row?.qty == null ? row?.qty : n(row.qty),
  current_stock: row?.current_stock == null ? row?.current_stock : n(row.current_stock),
  available_stock: row?.available_stock == null ? row?.available_stock : n(row.available_stock),
  threshold: row?.threshold == null ? row?.threshold : n(row.threshold),
  expiry_days: row?.expiry_days == null ? row?.expiry_days : n(row.expiry_days),
  days_left: row?.days_left == null ? row?.days_left : n(row.days_left),
  days_until_expiry: row?.days_until_expiry == null ? row?.days_until_expiry : n(row.days_until_expiry),
});

export const ItemsRepo = {
  async insert(
    _db: DB,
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
    return rpc<number>('items', 'insert', { data });
  },

  async listByStore(_db: DB, storeId: number) {
    const rows = await rpc<any[]>('items', 'listByStore', { storeId });
    return rows.map(normalizeItemRow);
  },

  async get(_db: DB, itemId: number, storeId?: number) {
    const row = await rpc<any | null>('items', 'get', { itemId, storeId });
    return row ? normalizeItemRow(row) : null;
  },

  async getWithCategory(_db: DB, itemId: number, storeId: number) {
    const row = await rpc<any | null>('items', 'getWithCategory', { itemId, storeId });
    return row ? normalizeItemRow(row) : null;
  },

  async update(
    _db: DB,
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
      is_active: number;
    }>,
    storeId?: number,
  ) {
    await rpc<boolean>('items', 'update', { itemId, patch, storeId });
  },

  async remove(_db: DB, itemId: number, storeId?: number) {
    await rpc<boolean>('items', 'remove', { itemId, storeId });
  },

  async addStock(_db: DB, itemId: number, qty: number, storeId?: number) {
    await rpc<boolean>('items', 'addStock', { itemId, qty, storeId });
  },

  async deductStock(_db: DB, itemId: number, qty: number, storeId?: number) {
    await rpc<boolean>('items', 'deductStock', { itemId, qty, storeId });
  },

  async listLowStocks(_db: DB, storeId: number) {
    const rows = await rpc<any[]>('items', 'listLowStocks', { storeId });
    return rows.map(normalizeAlertRow);
  },

  async listOverStocks(_db: DB, storeId: number) {
    const rows = await rpc<any[]>('items', 'listOverStocks', { storeId });
    return rows.map(normalizeAlertRow);
  },

  async listExpiryTracking(_db: DB, storeId: number) {
    const rows = await rpc<any[]>('items', 'listExpiryTracking', { storeId });
    return rows.map(normalizeAlertRow);
  },
};
