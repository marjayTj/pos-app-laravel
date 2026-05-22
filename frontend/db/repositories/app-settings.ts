import { DB, rpc } from '../db';

const pad = (value: number) => String(value).padStart(2, '0');

export const toLocalDate = (value: Date) => {
  const yyyy = value.getFullYear();
  const mm = pad(value.getMonth() + 1);
  const dd = pad(value.getDate());
  return `${yyyy}-${mm}-${dd}`;
};

export const toSqlDateTime = (value: Date) => {
  const yyyy = value.getFullYear();
  const mm = pad(value.getMonth() + 1);
  const dd = pad(value.getDate());
  const hh = pad(value.getHours());
  const min = pad(value.getMinutes());
  const ss = pad(value.getSeconds());
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
};

export const AppSettingsRepo = {
  async getBusinessDateTime(_db: DB) {
    return rpc<string>('appSettings', 'getBusinessDateTime');
  },

  async getBusinessDate(_db: DB) {
    return rpc<string>('appSettings', 'getBusinessDate');
  },

  async setBusinessDate(_db: DB, businessDate: string) {
    return rpc<string>('appSettings', 'setBusinessDate', { businessDate });
  },

  async resetBusinessDateToToday(_db: DB) {
    return rpc<string>('appSettings', 'resetBusinessDateToToday');
  },
};

