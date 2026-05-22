import * as SQLite from 'expo-sqlite';

export type DB = SQLite.SQLiteDatabase;

let _db: DB | null = null;

/**
 * Opens (or returns) the singleton DB connection.
 */
export async function getDb(): Promise<DB> {
  if (_db) return _db;
  _db = await SQLite.openDatabaseAsync('pos.db');

  // Recommended pragmas
  await _db.execAsync(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
  `);

  return _db;
}

/**
 * Small helpers
 */
export async function run(db: DB, sql: string, params: any[] = []) {
  return db.runAsync(sql, params);
}

export async function one<T = any>(db: DB, sql: string, params: any[] = []) {
  return db.getFirstAsync<T>(sql, params);
}

export async function all<T = any>(db: DB, sql: string, params: any[] = []) {
  return db.getAllAsync<T>(sql, params);
}
