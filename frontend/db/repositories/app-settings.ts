import { DB, one, run } from '../db';

const APP_BUSINESS_DATETIME_KEY = 'app_business_datetime';
const APP_BUSINESS_DATE_MODE_KEY = 'app_business_date_mode';
type BusinessDateMode = 'auto' | 'manual';

const pad = (value: number) => String(value).padStart(2, '0');

const toLocalDate = (value: Date) => {
  const yyyy = value.getFullYear();
  const mm = pad(value.getMonth() + 1);
  const dd = pad(value.getDate());
  return `${yyyy}-${mm}-${dd}`;
};

const toSqlDateTime = (value: Date) => {
  const yyyy = value.getFullYear();
  const mm = pad(value.getMonth() + 1);
  const dd = pad(value.getDate());
  const hh = pad(value.getHours());
  const min = pad(value.getMinutes());
  const ss = pad(value.getSeconds());
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
};

const isBusinessDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);
const isBusinessDateMode = (value: string): value is BusinessDateMode =>
  value === 'auto' || value === 'manual';

const normalizeDateTime = (value?: string | null) => {
  const trimmed = String(value ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return `${trimmed} 00:00:00`;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)) return trimmed;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 19).replace('T', ' ');
  }
  return toSqlDateTime(new Date());
};

const upsertValue = async (db: DB, key: string, value: string) => {
  await run(
    db,
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
    [key, value],
  );
};

const getBusinessDateMode = async (db: DB): Promise<BusinessDateMode> => {
  const row = await one<{ value: string }>(
    db,
    `SELECT value FROM app_settings WHERE key = ? LIMIT 1`,
    [APP_BUSINESS_DATE_MODE_KEY],
  );
  const rawMode = String(row?.value ?? '').trim();
  const mode: BusinessDateMode = isBusinessDateMode(rawMode) ? rawMode : 'auto';
  if (!row?.value || row.value !== mode) {
    await upsertValue(db, APP_BUSINESS_DATE_MODE_KEY, mode);
  }
  return mode;
};

export const AppSettingsRepo = {
  async getBusinessDateTime(db: DB) {
    const row = await one<{ value: string }>(
      db,
      `SELECT value FROM app_settings WHERE key = ? LIMIT 1`,
      [APP_BUSINESS_DATETIME_KEY],
    );
    let effective = normalizeDateTime(row?.value);
    if (!row?.value || row.value !== effective) {
      await upsertValue(db, APP_BUSINESS_DATETIME_KEY, effective);
    }
    const mode = await getBusinessDateMode(db);
    if (mode === 'auto') {
      const todayLocal = toLocalDate(new Date());
      if (effective.slice(0, 10) !== todayLocal) {
        effective = toSqlDateTime(new Date());
        await upsertValue(db, APP_BUSINESS_DATETIME_KEY, effective);
      }
    }
    return effective;
  },

  async getBusinessDate(db: DB) {
    const value = await this.getBusinessDateTime(db);
    return value.slice(0, 10);
  },

  async setBusinessDate(db: DB, businessDate: string) {
    const normalizedDate = businessDate.trim();
    if (!isBusinessDate(normalizedDate)) {
      throw new Error('Invalid business date. Expected YYYY-MM-DD.');
    }
    const current = await this.getBusinessDateTime(db);
    const timePart = /^\d{2}:\d{2}:\d{2}$/.test(current.slice(11, 19))
      ? current.slice(11, 19)
      : toSqlDateTime(new Date()).slice(11, 19);
    const next = `${normalizedDate} ${timePart}`;
    await upsertValue(db, APP_BUSINESS_DATETIME_KEY, next);
    await upsertValue(db, APP_BUSINESS_DATE_MODE_KEY, 'manual');
    return next;
  },

  async resetBusinessDateToToday(db: DB) {
    const now = toSqlDateTime(new Date());
    await upsertValue(db, APP_BUSINESS_DATETIME_KEY, now);
    await upsertValue(db, APP_BUSINESS_DATE_MODE_KEY, 'auto');
    return now;
  },
};

export { toLocalDate, toSqlDateTime };
