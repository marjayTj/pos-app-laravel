import { DB, rpc } from '../db';

export type SalesSummary = {
  gross_sales: number;
  total_discounts: number;
  net_sales: number;
  vatable_sales: number;
  vat_amount: number;
  vat_exempt_sales: number;
  cash_sales: number;
  card_sales: number;
  ewallet_sales: number;
  total_transactions: number;
  void_count: number;
  void_amount: number;
};

export type ZReadingCashierValidationRow = {
  cashier_user_id: number;
  cashier_name: string | null;
  has_tender_declaration: boolean;
  has_x_reading: boolean;
};

export type ZReadingValidation = {
  total_cashiers: number;
  is_ready: boolean;
  missing_cashiers: ZReadingCashierValidationRow[];
};

export type SalesReadingReceiptType = 'tender' | 'x_reading' | 'z_reading';

export type SalesReadingReceiptListRow = {
  entry_type: SalesReadingReceiptType;
  entry_id: number;
  business_date: string;
  event_datetime: string;
  cashier_name: string | null;
  expected_total: number | null;
  declared_total: number | null;
  variance: number | null;
  net_sales: number | null;
  total_transactions: number | null;
};

export type SalesReadingReceiptDetail =
  | ({
      entry_type: 'tender';
      entry_id: number;
      store_name: string;
      store_address: string | null;
      store_tin: string | null;
      store_phone: string | null;
      cashier_name: string | null;
      shift_started_at: string;
      shift_ended_at: string | null;
      opening_cash: number;
      expected_cash: number;
      expected_card: number;
      expected_ewallet: number;
      declared_cash: number;
      declared_card: number;
      declared_ewallet: number;
      variance: number;
      notes: string | null;
      created_at: string;
    })
  | ({
      entry_type: 'x_reading';
      entry_id: number;
      store_name: string;
      store_address: string | null;
      store_tin: string | null;
      store_phone: string | null;
      cashier_name: string | null;
      from_datetime: string;
      to_datetime: string;
      generated_at: string;
    } & SalesSummary)
  | ({
      entry_type: 'z_reading';
      entry_id: number;
      store_name: string;
      store_address: string | null;
      store_tin: string | null;
      store_phone: string | null;
      cashier_name: string | null;
      business_date: string;
      from_datetime: string;
      to_datetime: string;
      generated_at: string;
    } & SalesSummary);

const emptySummary: SalesSummary = {
  gross_sales: 0,
  total_discounts: 0,
  net_sales: 0,
  vatable_sales: 0,
  vat_amount: 0,
  vat_exempt_sales: 0,
  cash_sales: 0,
  card_sales: 0,
  ewallet_sales: 0,
  total_transactions: 0,
  void_count: 0,
  void_amount: 0,
};

const n = (value: unknown) => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalizeSummary = (row: Partial<SalesSummary> | null | undefined): SalesSummary => ({
  gross_sales: n(row?.gross_sales),
  total_discounts: n(row?.total_discounts),
  net_sales: n(row?.net_sales),
  vatable_sales: n(row?.vatable_sales),
  vat_amount: n(row?.vat_amount),
  vat_exempt_sales: n(row?.vat_exempt_sales),
  cash_sales: n(row?.cash_sales),
  card_sales: n(row?.card_sales),
  ewallet_sales: n(row?.ewallet_sales),
  total_transactions: n(row?.total_transactions),
  void_count: n(row?.void_count),
  void_amount: n(row?.void_amount),
});

const normalizeTenderRow = (row: any) => ({
  ...row,
  id: n(row?.id),
  opening_cash: n(row?.opening_cash),
  expected_cash: n(row?.expected_cash),
  expected_card: n(row?.expected_card),
  expected_ewallet: n(row?.expected_ewallet),
  declared_cash: n(row?.declared_cash),
  declared_card: n(row?.declared_card),
  declared_ewallet: n(row?.declared_ewallet),
  variance: n(row?.variance),
});

const normalizeXRow = (row: any) => ({
  ...row,
  id: n(row?.id),
  gross_sales: n(row?.gross_sales),
  total_discounts: n(row?.total_discounts),
  net_sales: n(row?.net_sales),
  vatable_sales: n(row?.vatable_sales),
  vat_amount: n(row?.vat_amount),
  vat_exempt_sales: n(row?.vat_exempt_sales),
  cash_sales: n(row?.cash_sales),
  card_sales: n(row?.card_sales),
  ewallet_sales: n(row?.ewallet_sales),
  total_transactions: n(row?.total_transactions),
  void_count: n(row?.void_count),
  void_amount: n(row?.void_amount),
});

const normalizeZRow = normalizeXRow;

export const ReadingsRepo = {
  async getCashierSalesSummary(
    _db: DB,
    payload: { store_id: number; cashier_user_id: number; from_datetime: string; to_datetime: string },
  ) {
    return normalizeSummary(await rpc<SalesSummary>('readings', 'getCashierSalesSummary', { payload }));
  },

  async getStoreSalesSummary(
    _db: DB,
    payload: { store_id: number; from_datetime: string; to_datetime: string },
  ) {
    return normalizeSummary(await rpc<SalesSummary>('readings', 'getStoreSalesSummary', { payload }));
  },

  async getStoreSalesSummaryByBusinessDate(_db: DB, payload: { store_id: number; business_date: string }) {
    return normalizeSummary(
      await rpc<SalesSummary>('readings', 'getStoreSalesSummaryByBusinessDate', { payload }),
    );
  },

  async getCashierSalesSummaryByBusinessDate(
    _db: DB,
    payload: { store_id: number; cashier_user_id: number; business_date: string },
  ) {
    return normalizeSummary(
      await rpc<SalesSummary>('readings', 'getCashierSalesSummaryByBusinessDate', { payload }),
    );
  },

  async createTenderDeclaration(
    _db: DB,
    payload: {
      store_id: number;
      cashier_user_id: number;
      shift_started_at: string;
      shift_ended_at?: string | null;
      opening_cash: number;
      expected_cash: number;
      expected_card?: number;
      expected_ewallet?: number;
      declared_cash: number;
      declared_card?: number;
      declared_ewallet?: number;
      notes?: string | null;
    },
  ) {
    return rpc<number>('readings', 'createTenderDeclaration', { payload });
  },

  async listTenderDeclarations(
    _db: DB,
    storeId: number,
    limit = 100,
    cashierUserId?: number,
    businessDate?: string,
  ) {
    const rows = await rpc<any[]>('readings', 'listTenderDeclarations', {
      storeId,
      limit,
      cashierUserId,
      businessDate,
    });
    return rows.map(normalizeTenderRow);
  },

  async hasCashierTenderDeclarationOnBusinessDate(
    _db: DB,
    payload: { store_id: number; cashier_user_id: number; business_date: string },
  ) {
    return rpc<boolean>('readings', 'hasCashierTenderDeclarationOnBusinessDate', { payload });
  },

  async createXReading(_db: DB, payload: { store_id: number; cashier_user_id: number; from_datetime: string; to_datetime: string } & Partial<SalesSummary>) {
    return rpc<number>('readings', 'createXReading', { payload });
  },

  async listXReadings(
    _db: DB,
    storeId: number,
    limit = 100,
    cashierUserId?: number,
    businessDate?: string,
  ) {
    const rows = await rpc<any[]>('readings', 'listXReadings', { storeId, limit, cashierUserId, businessDate });
    return rows.map(normalizeXRow);
  },

  async hasCashierXReadingOnBusinessDate(
    _db: DB,
    payload: { store_id: number; cashier_user_id: number; business_date: string },
  ) {
    return rpc<boolean>('readings', 'hasCashierXReadingOnBusinessDate', { payload });
  },

  async getZReadingValidation(_db: DB, payload: { store_id: number; business_date: string }) {
    return rpc<ZReadingValidation>('readings', 'getZReadingValidation', { payload });
  },

  async listSalesReadingReceipts(
    _db: DB,
    payload: {
      store_id: number;
      date_from: string;
      date_to: string;
      entry_type?: SalesReadingReceiptType | 'all';
      limit?: number;
      offset?: number;
    },
  ) {
    return rpc<SalesReadingReceiptListRow[]>('readings', 'listSalesReadingReceipts', { payload });
  },

  async getSalesReadingReceiptDetail(
    _db: DB,
    payload: { store_id: number; entry_type: SalesReadingReceiptType; entry_id: number },
  ) {
    return rpc<SalesReadingReceiptDetail | null>('readings', 'getSalesReadingReceiptDetail', {
      payload,
    });
  },

  async createZReading(
    _db: DB,
    payload: {
      store_id: number;
      generated_by: number;
      business_date: string;
      from_datetime: string;
      to_datetime: string;
      tender_declaration_id?: number | null;
    } & Partial<SalesSummary>,
  ) {
    return rpc<number>('readings', 'createZReading', { payload });
  },

  async listZReadings(_db: DB, storeId: number, limit = 100, businessDate?: string) {
    const rows = await rpc<any[]>('readings', 'listZReadings', { storeId, limit, businessDate });
    return rows.map(normalizeZRow);
  },

  async hasStoreZReadingOnBusinessDate(_db: DB, payload: { store_id: number; business_date: string }) {
    return rpc<boolean>('readings', 'hasStoreZReadingOnBusinessDate', { payload });
  },

  async getLatestStoreZReadingBusinessDate(_db: DB, payload: { store_id: number }) {
    return rpc<string | null>('readings', 'getLatestStoreZReadingBusinessDate', { payload });
  },
};

export { emptySummary };
