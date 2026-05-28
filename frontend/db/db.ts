import { rpc } from './api';

export type DB = Record<string, never>;

const remoteDb: DB = {};

export async function getDb(): Promise<DB> {
  return remoteDb;
}

export { rpc };
