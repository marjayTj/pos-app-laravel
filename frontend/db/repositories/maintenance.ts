import { DB, rpc } from '../db';
import { DEFAULT_ADMIN_PASSWORD, DEFAULT_ADMIN_USERNAME } from './users';

export type ZapResult = {
  admin_user_id: number;
  store_id: number;
  username: string;
  password: string;
};

export const ZAP_ADMIN_USERNAME = DEFAULT_ADMIN_USERNAME;
export const ZAP_ADMIN_PASSWORD = DEFAULT_ADMIN_PASSWORD;

export const MaintenanceRepo = {
  async zapRecordsKeepOneAdmin(_db: DB): Promise<ZapResult> {
    return rpc<ZapResult>('maintenance', 'zapRecordsKeepOneAdmin');
  },
};

