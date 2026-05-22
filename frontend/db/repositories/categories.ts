import { DB, rpc } from '../db';

export const CategoriesRepo = {
  async listByStore(_db: DB, storeId: number) {
    return rpc<{ id: number; name: string }[]>('categories', 'listByStore', { storeId });
  },

  async get(_db: DB, categoryId: number, storeId?: number) {
    return rpc<{ id: number; store_id: number; name: string } | null>('categories', 'get', {
      categoryId,
      storeId,
    });
  },

  async findByName(_db: DB, storeId: number, name: string) {
    return rpc<{ id: number; name: string } | null>('categories', 'findByName', { storeId, name });
  },

  async insert(_db: DB, data: { store_id: number; name: string }) {
    return rpc<number>('categories', 'insert', { data });
  },

  async update(
    _db: DB,
    categoryId: number,
    patch: Partial<{ name: string; is_active: number }>,
    storeId?: number,
  ) {
    await rpc<boolean>('categories', 'update', { categoryId, patch, storeId });
  },

  async remove(_db: DB, categoryId: number, storeId?: number) {
    await rpc<boolean>('categories', 'remove', { categoryId, storeId });
  },
};

