import { getDb } from './db';
import { createSchema } from './schema';
import { StoresRepo } from './repositories/stores';
import { UsersRepo } from './repositories/users';

/**
 * Call this once on app start.
 */
export async function initDb() {
  const db = await getDb();
  await createSchema(db);
  const storeId = await StoresRepo.getDefaultId(db);
  await UsersRepo.ensureDefaultAdmin(db, storeId);
  return db;
}
