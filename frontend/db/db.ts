import { rpc } from './api';

export type DB = {
  getAllAsync: <T = any>(sql: string, params?: any[]) => Promise<T[]>;
  getFirstAsync: <T = any>(sql: string, params?: any[]) => Promise<T | null>;
  runAsync: (sql: string, params?: any[]) => Promise<{ lastInsertRowId?: number; changes?: number }>;
  execAsync: (sql: string) => Promise<void>;
  withTransactionAsync: (work: () => Promise<void>) => Promise<void>;
};

const unsupportedSql = (): never => {
  throw new Error('Direct SQL is no longer available. This app now uses the Laravel API.');
};

const remoteDb: DB = {
  getAllAsync: unsupportedSql,
  getFirstAsync: unsupportedSql,
  runAsync: unsupportedSql,
  execAsync: unsupportedSql,
  withTransactionAsync: async (work) => work(),
};

export async function getDb(): Promise<DB> {
  return remoteDb;
}

export async function run() {
  unsupportedSql();
}

export async function one<T = any>(): Promise<T | null> {
  return Promise.reject(unsupportedSql());
}

export async function all<T = any>(): Promise<T[]> {
  return Promise.reject(unsupportedSql());
}

export { rpc };
