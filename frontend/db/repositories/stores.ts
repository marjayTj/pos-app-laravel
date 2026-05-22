import { DB, rpc } from '../db';

export const StoresRepo = {
  async create(
    _db: DB,
    data: { name: string; address?: string; tin?: string; phone?: string; vat_rate?: number },
  ) {
    return rpc<number>('stores', 'create', data);
  },

  async list(_db: DB) {
    return rpc<any[]>('stores', 'list');
  },

  async getById(_db: DB, id: number) {
    return rpc<{
      id: number;
      name: string;
      address: string | null;
      tin: string | null;
      phone: string | null;
      vat_rate: number;
      created_at: string;
      updated_at: string | null;
    } | null>('stores', 'getById', { id });
  },

  async getDefaultId(_db: DB) {
    return rpc<number>('stores', 'getDefaultId');
  },

  async update(
    _db: DB,
    id: number,
    patch: { name?: string; address?: string; tin?: string; phone?: string; vat_rate?: number },
  ) {
    await rpc<boolean>('stores', 'update', { id, patch });
  },

  async remove(_db: DB, id: number) {
    await rpc<boolean>('stores', 'remove', { id });
  },
};

