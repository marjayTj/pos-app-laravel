import { DB, rpc } from '../db';

export type PaymentMethod = 'cash' | 'debit_card' | 'credit_card' | 'e_wallet';
export type SaleStatus = 'completed' | 'void' | 'returned';

export type ReceiptListRow = {
  id: number;
  receipt_no: string;
  status: SaleStatus;
  customer_name: string | null;
  payment_method: PaymentMethod;
  net_total: number;
  sold_at: string | null;
};

export type ReceiptDetail = {
  sale: {
    id: number;
    receipt_no: string;
    status: SaleStatus;
    sold_at: string | null;
    subtotal: number;
    discount_type: 'amount' | 'percent' | null;
    discount_value: number | null;
    discount_amount: number;
    net_total: number;
    amount_tendered: number;
    change_amount: number;
    vatable_sales: number;
    vat_amount: number;
    vat_exempt_sales: number;
    payment_method: PaymentMethod;
    store_name: string;
    store_address: string | null;
    store_tin: string | null;
    store_phone: string | null;
    customer_name: string | null;
    customer_address: string | null;
    customer_tin: string | null;
    customer_business_style: string | null;
    cashier_name: string | null;
  };
  items: {
    id: number;
    item_name: string;
    item_barcode: string | null;
    qty: number;
    unit_price: number;
    net_sales: number;
  }[];
};

export type DailyReport = {
  stocksCount: number;
  totalSales: number;
  profits: number;
  topStockLabel: string;
  topCategoryLabel: string;
  salesCount: number;
  paymentBreakdownLabel: string;
  averageSales: number;
  soldByLabel: string;
};

export type ItemRankingReportRow = {
  item_id: number;
  item_name: string;
  category_name: string;
  total_qty_sold: number;
  total_amount_sold: number;
};

export type SalesSummaryRangeReport = {
  gross_sales: number;
  total_discounts: number;
  net_sales: number;
  total_transactions: number;
  average_sale: number;
};

export type DailySalesTotalRow = {
  business_date: string;
  total_sales: number;
  total_transactions: number;
};

export type GrossProfitReportRow = {
  item_id: number;
  item_name: string;
  category_name: string;
  total_qty_sold: number;
  total_amount_sold: number;
  gross_profit: number;
};

export type GrossProfitRangeReport = {
  total_amount_sold: number;
  total_profit: number;
  rows: GrossProfitReportRow[];
};

const n = (value: unknown) => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalizeMoneyRow = (row: any, keys: string[]) => {
  const next: any = { ...row };
  for (const key of keys) {
    if (key in next) next[key] = n(next[key]);
  }
  return next;
};

export const SalesRepo = {
  async completeSale(
    _db: DB,
    payload: {
      store_id: number;
      cashier_user_id: number;
      customer_id?: number | null;
      subtotal: number;
      discount_type?: 'amount' | 'percent' | null;
      discount_value?: number | null;
      discount_amount: number;
      net_total: number;
      payment_method: PaymentMethod;
      payment_reference?: string | null;
      amount_tendered?: number;
      change_amount?: number;
      sold_at?: string | null;
      vatable_sales: number;
      vat_amount: number;
      vat_exempt_sales: number;
      items: {
        item_id: number;
        item_name: string;
        item_barcode?: string | null;
        qty: number;
        unit_price: number;
        gross_sales: number;
        discount: number;
        net_sales: number;
        cost_price: number;
        profit: number;
      }[];
    },
  ) {
    return rpc<{ saleId: number; receiptNo: string }>('sales', 'completeSale', { payload });
  },

  async voidSale(_db: DB, payload: { saleId: number; storeId: number; voidedBy: number }) {
    return rpc<{ saleId: number; voidAmount: number; restoredQty: number }>('sales', 'voidSale', {
      payload,
    });
  },

  async getReceipt(_db: DB, saleId: number) {
    const receipt = await rpc<{ sale: any; items: any[] }>('sales', 'getReceipt', { saleId });
    return {
      sale: receipt.sale
        ? normalizeMoneyRow(receipt.sale, [
            'id',
            'subtotal',
            'discount_value',
            'discount_amount',
            'net_total',
            'amount_tendered',
            'change_amount',
            'vatable_sales',
            'vat_amount',
            'vat_exempt_sales',
          ])
        : receipt.sale,
      items: receipt.items.map((item) =>
        normalizeMoneyRow(item, ['id', 'qty', 'unit_price', 'net_sales']),
      ),
    };
  },

  async listReceipts(
    _db: DB,
    options: {
      storeId: number;
      dateFrom?: string;
      dateTo?: string;
      beforeDateExclusive?: string;
      paymentMethod?: 'all' | PaymentMethod;
      status?: 'all' | SaleStatus;
      limit?: number;
      offset?: number;
    },
  ) {
    const rows = await rpc<ReceiptListRow[]>('sales', 'listReceipts', { options });
    return rows.map((row) => normalizeMoneyRow(row, ['id', 'net_total']));
  },

  async getReceiptDetail(_db: DB, saleId: number, storeId?: number) {
    const detail = await rpc<ReceiptDetail | null>('sales', 'getReceiptDetail', { saleId, storeId });
    if (!detail) return null;
    return {
      sale: normalizeMoneyRow(detail.sale, [
        'id',
        'subtotal',
        'discount_value',
        'discount_amount',
        'net_total',
        'amount_tendered',
        'change_amount',
        'vatable_sales',
        'vat_amount',
        'vat_exempt_sales',
      ]) as ReceiptDetail['sale'],
      items: detail.items.map((item) =>
        normalizeMoneyRow(item, ['id', 'qty', 'unit_price', 'net_sales']),
      ) as ReceiptDetail['items'],
    };
  },

  async getDailyReport(_db: DB, storeId: number, businessDate: string) {
    return normalizeMoneyRow(
      await rpc<DailyReport>('sales', 'getDailyReport', { storeId, businessDate }),
      ['stocksCount', 'totalSales', 'profits', 'salesCount', 'averageSales'],
    );
  },

  async getItemRankingReport(
    _db: DB,
    payload: {
      storeId: number;
      dateFrom: string;
      dateTo: string;
      categoryId?: number | null;
      limit?: number;
    },
  ) {
    const rows = await rpc<ItemRankingReportRow[]>('sales', 'getItemRankingReport', { payload });
    return rows.map((row) => normalizeMoneyRow(row, ['item_id', 'total_qty_sold', 'total_amount_sold']));
  },

  async getSalesSummaryByRange(_db: DB, payload: { storeId: number; dateFrom: string; dateTo: string }) {
    return normalizeMoneyRow(
      await rpc<SalesSummaryRangeReport>('sales', 'getSalesSummaryByRange', { payload }),
      ['gross_sales', 'total_discounts', 'net_sales', 'total_transactions', 'average_sale'],
    );
  },

  async getDailySalesTotals(_db: DB, payload: { storeId: number; dateFrom: string; dateTo: string }) {
    const rows = await rpc<DailySalesTotalRow[]>('sales', 'getDailySalesTotals', { payload });
    return rows.map((row) => normalizeMoneyRow(row, ['total_sales', 'total_transactions']));
  },

  async getGrossProfitByRange(
    _db: DB,
    payload: {
      storeId: number;
      dateFrom: string;
      dateTo: string;
      categoryId?: number | null;
      limit?: number;
    },
  ) {
    const report = await rpc<GrossProfitRangeReport>('sales', 'getGrossProfitByRange', { payload });
    return {
      total_amount_sold: n(report.total_amount_sold),
      total_profit: n(report.total_profit),
      rows: report.rows.map((row) =>
        normalizeMoneyRow(row, ['item_id', 'total_qty_sold', 'total_amount_sold', 'gross_profit']),
      ),
    };
  },
};
