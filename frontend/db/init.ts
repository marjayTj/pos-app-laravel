import { apiHealth } from './api';
import { getDb } from './db';

export async function initDb() {
  await apiHealth();
  return getDb();
}

