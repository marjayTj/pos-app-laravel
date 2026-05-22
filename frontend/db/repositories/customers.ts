import { DB, rpc } from '../db';

type CustomerPayload = {
  store_id: number;
  customer_name: string;
  address?: string | null;
  tin?: string | null;
  business_style?: string | null;
};

export const CustomersRepo = {
  async create(_db: DB, payload: CustomerPayload) {
    return rpc<number>('customers', 'create', { payload });
  },

  async upsertByIdentity(_db: DB, payload: CustomerPayload) {
    return rpc<number | null>('customers', 'upsertByIdentity', { payload });
  },
};

