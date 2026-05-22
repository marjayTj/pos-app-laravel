import { DB, all, one, run } from '../db';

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
  | {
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
    }
  | {
      entry_type: 'x_reading';
      entry_id: number;
      store_name: string;
      store_address: string | null;
      store_tin: string | null;
      store_phone: string | null;
      cashier_name: string | null;
      from_datetime: string;
      to_datetime: string;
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
      generated_at: string;
    }
  | {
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
      generated_at: string;
    };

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

const summarizeSales = async (
  db: DB,
  filters: {
    store_id: number;
    from_datetime: string;
    to_datetime: string;
    cashier_user_id?: number;
  },
) => {
  const where: string[] = [
    's.store_id = ?',
    `datetime(COALESCE(s.sold_at, s.created_at)) >= datetime(?)`,
    `datetime(COALESCE(s.sold_at, s.created_at)) <= datetime(?)`,
  ];
  const params: (number | string)[] = [
    filters.store_id,
    filters.from_datetime,
    filters.to_datetime,
  ];

  if (filters.cashier_user_id != null) {
    where.push('s.cashier_user_id = ?');
    params.push(filters.cashier_user_id);
  }

  const row = await one<SalesSummary>(
    db,
    `SELECT
       COALESCE(SUM(CASE WHEN s.status = 'completed' THEN s.subtotal ELSE 0 END), 0) AS gross_sales,
       COALESCE(SUM(CASE WHEN s.status = 'completed' THEN s.discount_amount ELSE 0 END), 0) AS total_discounts,
       COALESCE(SUM(CASE WHEN s.status = 'completed' THEN s.net_total ELSE 0 END), 0) AS net_sales,
       COALESCE(SUM(CASE WHEN s.status = 'completed' THEN s.vatable_sales ELSE 0 END), 0) AS vatable_sales,
       COALESCE(SUM(CASE WHEN s.status = 'completed' THEN s.vat_amount ELSE 0 END), 0) AS vat_amount,
       COALESCE(SUM(CASE WHEN s.status = 'completed' THEN s.vat_exempt_sales ELSE 0 END), 0) AS vat_exempt_sales,
       COALESCE(SUM(CASE WHEN s.status = 'completed' AND s.payment_method = 'cash' THEN s.net_total ELSE 0 END), 0) AS cash_sales,
       COALESCE(SUM(CASE WHEN s.status = 'completed' AND s.payment_method IN ('debit_card', 'credit_card') THEN s.net_total ELSE 0 END), 0) AS card_sales,
       COALESCE(SUM(CASE WHEN s.status = 'completed' AND s.payment_method = 'e_wallet' THEN s.net_total ELSE 0 END), 0) AS ewallet_sales,
       COALESCE(COUNT(CASE WHEN s.status = 'completed' THEN 1 END), 0) AS total_transactions,
       COALESCE(COUNT(CASE WHEN s.status = 'void' THEN 1 END), 0) AS void_count,
       COALESCE(SUM(CASE WHEN s.status = 'void' THEN s.net_total ELSE 0 END), 0) AS void_amount
     FROM sales s
     WHERE ${where.join(' AND ')}`,
    params,
  );

  return {
    gross_sales: Number(row?.gross_sales ?? 0),
    total_discounts: Number(row?.total_discounts ?? 0),
    net_sales: Number(row?.net_sales ?? 0),
    vatable_sales: Number(row?.vatable_sales ?? 0),
    vat_amount: Number(row?.vat_amount ?? 0),
    vat_exempt_sales: Number(row?.vat_exempt_sales ?? 0),
    cash_sales: Number(row?.cash_sales ?? 0),
    card_sales: Number(row?.card_sales ?? 0),
    ewallet_sales: Number(row?.ewallet_sales ?? 0),
    total_transactions: Number(row?.total_transactions ?? 0),
    void_count: Number(row?.void_count ?? 0),
    void_amount: Number(row?.void_amount ?? 0),
  };
};

export const ReadingsRepo = {
  async getCashierSalesSummary(
    db: DB,
    payload: {
      store_id: number;
      cashier_user_id: number;
      from_datetime: string;
      to_datetime: string;
    },
  ) {
    return summarizeSales(db, payload);
  },

  async getStoreSalesSummary(
    db: DB,
    payload: {
      store_id: number;
      from_datetime: string;
      to_datetime: string;
    },
  ) {
    return summarizeSales(db, payload);
  },

  async getStoreSalesSummaryByBusinessDate(
    db: DB,
    payload: {
      store_id: number;
      business_date: string;
    },
  ) {
    const from_datetime = `${payload.business_date} 00:00:00`;
    const to_datetime = `${payload.business_date} 23:59:59`;
    return summarizeSales(db, {
      store_id: payload.store_id,
      from_datetime,
      to_datetime,
    });
  },

  async getCashierSalesSummaryByBusinessDate(
    db: DB,
    payload: {
      store_id: number;
      cashier_user_id: number;
      business_date: string;
    },
  ) {
    const row = await one<SalesSummary>(
      db,
      `SELECT
         COALESCE(SUM(CASE WHEN s.status = 'completed' THEN s.subtotal ELSE 0 END), 0) AS gross_sales,
         COALESCE(SUM(CASE WHEN s.status = 'completed' THEN s.discount_amount ELSE 0 END), 0) AS total_discounts,
         COALESCE(SUM(CASE WHEN s.status = 'completed' THEN s.net_total ELSE 0 END), 0) AS net_sales,
         COALESCE(SUM(CASE WHEN s.status = 'completed' THEN s.vatable_sales ELSE 0 END), 0) AS vatable_sales,
         COALESCE(SUM(CASE WHEN s.status = 'completed' THEN s.vat_amount ELSE 0 END), 0) AS vat_amount,
         COALESCE(SUM(CASE WHEN s.status = 'completed' THEN s.vat_exempt_sales ELSE 0 END), 0) AS vat_exempt_sales,
         COALESCE(SUM(CASE WHEN s.status = 'completed' AND s.payment_method = 'cash' THEN s.net_total ELSE 0 END), 0) AS cash_sales,
         COALESCE(SUM(CASE WHEN s.status = 'completed' AND s.payment_method IN ('debit_card', 'credit_card') THEN s.net_total ELSE 0 END), 0) AS card_sales,
         COALESCE(SUM(CASE WHEN s.status = 'completed' AND s.payment_method = 'e_wallet' THEN s.net_total ELSE 0 END), 0) AS ewallet_sales,
         COALESCE(COUNT(CASE WHEN s.status = 'completed' THEN 1 END), 0) AS total_transactions,
         COALESCE(COUNT(CASE WHEN s.status = 'void' THEN 1 END), 0) AS void_count,
         COALESCE(SUM(CASE WHEN s.status = 'void' THEN s.net_total ELSE 0 END), 0) AS void_amount
       FROM sales s
       WHERE s.store_id = ?
         AND s.cashier_user_id = ?
         AND date(COALESCE(s.sold_at, s.created_at)) = date(?)`,
      [payload.store_id, payload.cashier_user_id, payload.business_date],
    );

    return {
      gross_sales: Number(row?.gross_sales ?? 0),
      total_discounts: Number(row?.total_discounts ?? 0),
      net_sales: Number(row?.net_sales ?? 0),
      vatable_sales: Number(row?.vatable_sales ?? 0),
      vat_amount: Number(row?.vat_amount ?? 0),
      vat_exempt_sales: Number(row?.vat_exempt_sales ?? 0),
      cash_sales: Number(row?.cash_sales ?? 0),
      card_sales: Number(row?.card_sales ?? 0),
      ewallet_sales: Number(row?.ewallet_sales ?? 0),
      total_transactions: Number(row?.total_transactions ?? 0),
      void_count: Number(row?.void_count ?? 0),
      void_amount: Number(row?.void_amount ?? 0),
    };
  },

  async createTenderDeclaration(
    db: DB,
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
    const expectedTotal = payload.expected_cash;
    const declaredTotal =
      payload.declared_cash + (payload.declared_card ?? 0) + (payload.declared_ewallet ?? 0);
    const variance = declaredTotal - expectedTotal;

    const r = await run(
      db,
      `INSERT INTO tender_declarations
       (store_id, cashier_user_id, shift_started_at, shift_ended_at, opening_cash, expected_cash, expected_card, expected_ewallet, declared_cash, declared_card, declared_ewallet, variance, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
      [
        payload.store_id,
        payload.cashier_user_id,
        payload.shift_started_at,
        payload.shift_ended_at ?? null,
        payload.opening_cash,
        expectedTotal,
        payload.expected_card ?? 0,
        payload.expected_ewallet ?? 0,
        payload.declared_cash,
        payload.declared_card ?? 0,
        payload.declared_ewallet ?? 0,
        variance,
        payload.notes ?? null,
      ],
    );
    return Number(r.lastInsertRowId);
  },

  async listTenderDeclarations(
    db: DB,
    storeId: number,
    limit = 100,
    cashierUserId?: number,
    businessDate?: string,
  ) {
    const where = ['td.store_id = ?'];
    const params: (number | string)[] = [storeId];
    if (cashierUserId != null) {
      where.push('td.cashier_user_id = ?');
      params.push(cashierUserId);
    }
    if (businessDate?.trim()) {
      where.push('date(COALESCE(td.shift_started_at, td.created_at)) = date(?)');
      params.push(businessDate.trim());
    }

    params.push(limit);

    return all(
      db,
      `SELECT td.*, NULLIF(TRIM(COALESCE(u.username, u.name)), '') AS cashier_name
       FROM tender_declarations td
       LEFT JOIN users u ON u.id = td.cashier_user_id
       WHERE ${where.join(' AND ')}
       ORDER BY td.id DESC
       LIMIT ?`,
      params,
    );
  },

  async hasCashierTenderDeclarationOnBusinessDate(
    db: DB,
    payload: {
      store_id: number;
      cashier_user_id: number;
      business_date: string;
    },
  ) {
    const row = await one<{ has_tender_declaration: number }>(
      db,
      `SELECT EXISTS (
         SELECT 1
         FROM tender_declarations td
         WHERE td.store_id = ?
           AND td.cashier_user_id = ?
           AND date(COALESCE(td.shift_started_at, td.created_at)) <= date(?)
           AND date(COALESCE(td.shift_ended_at, td.shift_started_at, td.created_at)) >= date(?)
       ) AS has_tender_declaration`,
      [payload.store_id, payload.cashier_user_id, payload.business_date, payload.business_date],
    );

    return Number(row?.has_tender_declaration ?? 0) > 0;
  },

  async createXReading(
    db: DB,
    payload: {
      store_id: number;
      cashier_user_id: number;
      from_datetime: string;
      to_datetime: string;
      gross_sales?: number;
      total_discounts?: number;
      net_sales?: number;
      vatable_sales?: number;
      vat_amount?: number;
      vat_exempt_sales?: number;
      cash_sales?: number;
      card_sales?: number;
      ewallet_sales?: number;
      total_transactions?: number;
      void_count?: number;
      void_amount?: number;
    },
  ) {
    const r = await run(
      db,
      `INSERT INTO x_readings
       (store_id, cashier_user_id, from_datetime, to_datetime, gross_sales, total_discounts, net_sales, vatable_sales, vat_amount, vat_exempt_sales, cash_sales, card_sales, ewallet_sales, total_transactions, void_count, void_amount, generated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
      [
        payload.store_id,
        payload.cashier_user_id,
        payload.from_datetime,
        payload.to_datetime,
        payload.gross_sales ?? 0,
        payload.total_discounts ?? 0,
        payload.net_sales ?? 0,
        payload.vatable_sales ?? 0,
        payload.vat_amount ?? 0,
        payload.vat_exempt_sales ?? 0,
        payload.cash_sales ?? 0,
        payload.card_sales ?? 0,
        payload.ewallet_sales ?? 0,
        payload.total_transactions ?? 0,
        payload.void_count ?? 0,
        payload.void_amount ?? 0,
      ],
    );
    return Number(r.lastInsertRowId);
  },

  async listXReadings(
    db: DB,
    storeId: number,
    limit = 100,
    cashierUserId?: number,
    businessDate?: string,
  ) {
    const where = ['xr.store_id = ?'];
    const params: (number | string)[] = [storeId];
    if (cashierUserId != null) {
      where.push('xr.cashier_user_id = ?');
      params.push(cashierUserId);
    }
    if (businessDate?.trim()) {
      where.push('date(COALESCE(xr.to_datetime, xr.from_datetime, xr.generated_at)) = date(?)');
      params.push(businessDate.trim());
    }
    params.push(limit);

    return all(
      db,
      `SELECT xr.*, NULLIF(TRIM(COALESCE(u.username, u.name)), '') AS cashier_name
       FROM x_readings xr
       LEFT JOIN users u ON u.id = xr.cashier_user_id
       WHERE ${where.join(' AND ')}
       ORDER BY xr.id DESC
       LIMIT ?`,
      params,
    );
  },

  async hasCashierXReadingOnBusinessDate(
    db: DB,
    payload: {
      store_id: number;
      cashier_user_id: number;
      business_date: string;
    },
  ) {
    const row = await one<{ has_x_reading: number }>(
      db,
      `SELECT EXISTS (
         SELECT 1
         FROM x_readings xr
         WHERE xr.store_id = ?
           AND xr.cashier_user_id = ?
           AND date(COALESCE(xr.to_datetime, xr.from_datetime, xr.generated_at)) = date(?)
       ) AS has_x_reading`,
      [payload.store_id, payload.cashier_user_id, payload.business_date],
    );

    return Number(row?.has_x_reading ?? 0) > 0;
  },

  async getZReadingValidation(
    db: DB,
    payload: {
      store_id: number;
      business_date: string;
    },
  ): Promise<ZReadingValidation> {
    const rows = await all<{
      cashier_user_id: number;
      cashier_name: string | null;
      has_tender_declaration: number;
      has_x_reading: number;
    }>(
      db,
      `SELECT
         src.cashier_user_id AS cashier_user_id,
         NULLIF(TRIM(COALESCE(u.username, u.name)), '') AS cashier_name,
         EXISTS (
           SELECT 1
           FROM tender_declarations td
           WHERE td.store_id = ?
             AND td.cashier_user_id = src.cashier_user_id
             AND date(COALESCE(td.shift_started_at, td.created_at)) <= date(?)
             AND date(COALESCE(td.shift_ended_at, td.shift_started_at, td.created_at)) >= date(?)
         ) AS has_tender_declaration,
         EXISTS (
           SELECT 1
           FROM x_readings xr
           WHERE xr.store_id = ?
             AND xr.cashier_user_id = src.cashier_user_id
             AND date(COALESCE(xr.to_datetime, xr.from_datetime, xr.generated_at)) = date(?)
         ) AS has_x_reading
       FROM (
         SELECT DISTINCT s.cashier_user_id
         FROM sales s
         WHERE s.store_id = ?
           AND s.cashier_user_id IS NOT NULL
           AND s.status IN ('completed', 'void')
           AND date(COALESCE(s.sold_at, s.created_at)) = date(?)
       ) src
       LEFT JOIN users u ON u.id = src.cashier_user_id
       ORDER BY src.cashier_user_id`,
      [
        payload.store_id,
        payload.business_date,
        payload.business_date,
        payload.store_id,
        payload.business_date,
        payload.store_id,
        payload.business_date,
      ],
    );

    const normalized = rows.map((row) => ({
      cashier_user_id: Number(row.cashier_user_id),
      cashier_name: row.cashier_name ?? null,
      has_tender_declaration: Number(row.has_tender_declaration) > 0,
      has_x_reading: Number(row.has_x_reading) > 0,
    }));

    const missingCashiers = normalized.filter(
      (row) => !row.has_tender_declaration || !row.has_x_reading,
    );

    return {
      total_cashiers: normalized.length,
      is_ready: missingCashiers.length === 0,
      missing_cashiers: missingCashiers,
    };
  },

  async listSalesReadingReceipts(
    db: DB,
    payload: {
      store_id: number;
      date_from: string;
      date_to: string;
      entry_type?: SalesReadingReceiptType | 'all';
      limit?: number;
      offset?: number;
    },
  ) {
    const startDate = payload.date_from <= payload.date_to ? payload.date_from : payload.date_to;
    const endDate = payload.date_from <= payload.date_to ? payload.date_to : payload.date_from;
    const limit = payload.limit ?? 300;
    const offset = payload.offset ?? 0;

    const typeWhere =
      payload.entry_type && payload.entry_type !== 'all' ? 'WHERE src.entry_type = ?' : '';
    const typeParams =
      payload.entry_type && payload.entry_type !== 'all' ? [payload.entry_type] : [];

    const rows = await all<{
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
    }>(
      db,
      `SELECT *
       FROM (
         SELECT
           'tender' AS entry_type,
           td.id AS entry_id,
           date(COALESCE(td.shift_started_at, td.created_at)) AS business_date,
           COALESCE(td.shift_ended_at, td.shift_started_at, td.created_at) AS event_datetime,
           NULLIF(TRIM(COALESCE(u.username, u.name)), '') AS cashier_name,
           td.expected_cash AS expected_total,
           (td.declared_cash + td.declared_card + td.declared_ewallet) AS declared_total,
           td.variance AS variance,
           NULL AS net_sales,
           NULL AS total_transactions
         FROM tender_declarations td
         LEFT JOIN users u ON u.id = td.cashier_user_id
         WHERE td.store_id = ?
           AND date(COALESCE(td.shift_started_at, td.created_at)) BETWEEN date(?) AND date(?)

         UNION ALL

         SELECT
           'x_reading' AS entry_type,
           xr.id AS entry_id,
           date(COALESCE(xr.to_datetime, xr.from_datetime, xr.generated_at)) AS business_date,
           COALESCE(xr.to_datetime, xr.from_datetime, xr.generated_at) AS event_datetime,
           NULLIF(TRIM(COALESCE(u.username, u.name)), '') AS cashier_name,
           NULL AS expected_total,
           NULL AS declared_total,
           NULL AS variance,
           xr.net_sales AS net_sales,
           xr.total_transactions AS total_transactions
         FROM x_readings xr
         LEFT JOIN users u ON u.id = xr.cashier_user_id
         WHERE xr.store_id = ?
           AND date(COALESCE(xr.to_datetime, xr.from_datetime, xr.generated_at)) BETWEEN date(?) AND date(?)

         UNION ALL

         SELECT
           'z_reading' AS entry_type,
           zr.id AS entry_id,
           zr.business_date AS business_date,
           COALESCE(zr.generated_at, zr.to_datetime, zr.from_datetime) AS event_datetime,
           NULLIF(TRIM(COALESCE(u.username, u.name)), '') AS cashier_name,
           NULL AS expected_total,
           NULL AS declared_total,
           NULL AS variance,
           zr.net_sales AS net_sales,
           zr.total_transactions AS total_transactions
         FROM z_readings zr
         LEFT JOIN users u ON u.id = zr.generated_by
         WHERE zr.store_id = ?
           AND date(zr.business_date) BETWEEN date(?) AND date(?)
       ) src
       ${typeWhere}
       ORDER BY date(src.business_date) DESC, datetime(src.event_datetime) DESC, src.entry_id DESC
       LIMIT ? OFFSET ?`,
      [
        payload.store_id,
        startDate,
        endDate,
        payload.store_id,
        startDate,
        endDate,
        payload.store_id,
        startDate,
        endDate,
        ...typeParams,
        limit,
        offset,
      ],
    );

    return rows.map((row) => ({
      entry_type: row.entry_type,
      entry_id: Number(row.entry_id),
      business_date: row.business_date,
      event_datetime: row.event_datetime,
      cashier_name: row.cashier_name ?? null,
      expected_total:
        row.expected_total == null ? null : Number(Number(row.expected_total).toFixed(2)),
      declared_total:
        row.declared_total == null ? null : Number(Number(row.declared_total).toFixed(2)),
      variance: row.variance == null ? null : Number(Number(row.variance).toFixed(2)),
      net_sales: row.net_sales == null ? null : Number(Number(row.net_sales).toFixed(2)),
      total_transactions:
        row.total_transactions == null ? null : Number(row.total_transactions ?? 0),
    })) as SalesReadingReceiptListRow[];
  },

  async getSalesReadingReceiptDetail(
    db: DB,
    payload: {
      store_id: number;
      entry_type: SalesReadingReceiptType;
      entry_id: number;
    },
  ): Promise<SalesReadingReceiptDetail | null> {
    if (payload.entry_type === 'tender') {
      const row = await one<{
        id: number;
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
      }>(
        db,
        `SELECT
           td.id,
           st.name AS store_name,
           st.address AS store_address,
           st.tin AS store_tin,
           st.phone AS store_phone,
           NULLIF(TRIM(COALESCE(u.username, u.name)), '') AS cashier_name,
           td.shift_started_at,
           td.shift_ended_at,
           td.opening_cash,
           td.expected_cash,
           td.expected_card,
           td.expected_ewallet,
           td.declared_cash,
           td.declared_card,
           td.declared_ewallet,
           td.variance,
           td.notes,
           td.created_at
         FROM tender_declarations td
         JOIN stores st ON st.id = td.store_id
         LEFT JOIN users u ON u.id = td.cashier_user_id
         WHERE td.store_id = ? AND td.id = ?
         LIMIT 1`,
        [payload.store_id, payload.entry_id],
      );

      if (!row) return null;
      return {
        entry_type: 'tender',
        entry_id: Number(row.id),
        store_name: row.store_name,
        store_address: row.store_address ?? null,
        store_tin: row.store_tin ?? null,
        store_phone: row.store_phone ?? null,
        cashier_name: row.cashier_name ?? null,
        shift_started_at: row.shift_started_at,
        shift_ended_at: row.shift_ended_at ?? null,
        opening_cash: Number(row.opening_cash ?? 0),
        expected_cash: Number(row.expected_cash ?? 0),
        expected_card: Number(row.expected_card ?? 0),
        expected_ewallet: Number(row.expected_ewallet ?? 0),
        declared_cash: Number(row.declared_cash ?? 0),
        declared_card: Number(row.declared_card ?? 0),
        declared_ewallet: Number(row.declared_ewallet ?? 0),
        variance: Number(row.variance ?? 0),
        notes: row.notes ?? null,
        created_at: row.created_at,
      };
    }

    if (payload.entry_type === 'x_reading') {
      const row = await one<{
        id: number;
        store_name: string;
        store_address: string | null;
        store_tin: string | null;
        store_phone: string | null;
        cashier_name: string | null;
        from_datetime: string;
        to_datetime: string;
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
        generated_at: string;
      }>(
        db,
        `SELECT
           xr.id,
           st.name AS store_name,
           st.address AS store_address,
           st.tin AS store_tin,
           st.phone AS store_phone,
           NULLIF(TRIM(COALESCE(u.username, u.name)), '') AS cashier_name,
           xr.from_datetime,
           xr.to_datetime,
           xr.gross_sales,
           xr.total_discounts,
           xr.net_sales,
           xr.vatable_sales,
           xr.vat_amount,
           xr.vat_exempt_sales,
           xr.cash_sales,
           xr.card_sales,
           xr.ewallet_sales,
           xr.total_transactions,
           xr.void_count,
           xr.void_amount,
           xr.generated_at
         FROM x_readings xr
         JOIN stores st ON st.id = xr.store_id
         LEFT JOIN users u ON u.id = xr.cashier_user_id
         WHERE xr.store_id = ? AND xr.id = ?
         LIMIT 1`,
        [payload.store_id, payload.entry_id],
      );

      if (!row) return null;
      return {
        entry_type: 'x_reading',
        entry_id: Number(row.id),
        store_name: row.store_name,
        store_address: row.store_address ?? null,
        store_tin: row.store_tin ?? null,
        store_phone: row.store_phone ?? null,
        cashier_name: row.cashier_name ?? null,
        from_datetime: row.from_datetime,
        to_datetime: row.to_datetime,
        gross_sales: Number(row.gross_sales ?? 0),
        total_discounts: Number(row.total_discounts ?? 0),
        net_sales: Number(row.net_sales ?? 0),
        vatable_sales: Number(row.vatable_sales ?? 0),
        vat_amount: Number(row.vat_amount ?? 0),
        vat_exempt_sales: Number(row.vat_exempt_sales ?? 0),
        cash_sales: Number(row.cash_sales ?? 0),
        card_sales: Number(row.card_sales ?? 0),
        ewallet_sales: Number(row.ewallet_sales ?? 0),
        total_transactions: Number(row.total_transactions ?? 0),
        void_count: Number(row.void_count ?? 0),
        void_amount: Number(row.void_amount ?? 0),
        generated_at: row.generated_at,
      };
    }

    const row = await one<{
      id: number;
      store_name: string;
      store_address: string | null;
      store_tin: string | null;
      store_phone: string | null;
      cashier_name: string | null;
      business_date: string;
      from_datetime: string;
      to_datetime: string;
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
      generated_at: string;
    }>(
      db,
      `SELECT
         zr.id,
         st.name AS store_name,
         st.address AS store_address,
         st.tin AS store_tin,
         st.phone AS store_phone,
         NULLIF(TRIM(COALESCE(u.username, u.name)), '') AS cashier_name,
         zr.business_date,
         zr.from_datetime,
         zr.to_datetime,
         zr.gross_sales,
         zr.total_discounts,
         zr.net_sales,
         zr.vatable_sales,
         zr.vat_amount,
         zr.vat_exempt_sales,
         zr.cash_sales,
         zr.card_sales,
         zr.ewallet_sales,
         zr.total_transactions,
         zr.void_count,
         zr.void_amount,
         zr.generated_at
       FROM z_readings zr
       JOIN stores st ON st.id = zr.store_id
       LEFT JOIN users u ON u.id = zr.generated_by
       WHERE zr.store_id = ? AND zr.id = ?
       LIMIT 1`,
      [payload.store_id, payload.entry_id],
    );

    if (!row) return null;
    return {
      entry_type: 'z_reading',
      entry_id: Number(row.id),
      store_name: row.store_name,
      store_address: row.store_address ?? null,
      store_tin: row.store_tin ?? null,
      store_phone: row.store_phone ?? null,
      cashier_name: row.cashier_name ?? null,
      business_date: row.business_date,
      from_datetime: row.from_datetime,
      to_datetime: row.to_datetime,
      gross_sales: Number(row.gross_sales ?? 0),
      total_discounts: Number(row.total_discounts ?? 0),
      net_sales: Number(row.net_sales ?? 0),
      vatable_sales: Number(row.vatable_sales ?? 0),
      vat_amount: Number(row.vat_amount ?? 0),
      vat_exempt_sales: Number(row.vat_exempt_sales ?? 0),
      cash_sales: Number(row.cash_sales ?? 0),
      card_sales: Number(row.card_sales ?? 0),
      ewallet_sales: Number(row.ewallet_sales ?? 0),
      total_transactions: Number(row.total_transactions ?? 0),
      void_count: Number(row.void_count ?? 0),
      void_amount: Number(row.void_amount ?? 0),
      generated_at: row.generated_at,
    };
  },

  async createZReading(
    db: DB,
    payload: {
      store_id: number;
      generated_by: number;
      business_date: string;
      from_datetime: string;
      to_datetime: string;
      gross_sales?: number;
      total_discounts?: number;
      net_sales?: number;
      vatable_sales?: number;
      vat_amount?: number;
      vat_exempt_sales?: number;
      cash_sales?: number;
      card_sales?: number;
      ewallet_sales?: number;
      total_transactions?: number;
      void_count?: number;
      void_amount?: number;
      tender_declaration_id?: number | null;
    },
  ) {
    const r = await run(
      db,
      `INSERT INTO z_readings
       (store_id, generated_by, business_date, from_datetime, to_datetime, gross_sales, total_discounts, net_sales, vatable_sales, vat_amount, vat_exempt_sales, cash_sales, card_sales, ewallet_sales, total_transactions, void_count, void_amount, tender_declaration_id, generated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
      [
        payload.store_id,
        payload.generated_by,
        payload.business_date,
        payload.from_datetime,
        payload.to_datetime,
        payload.gross_sales ?? 0,
        payload.total_discounts ?? 0,
        payload.net_sales ?? 0,
        payload.vatable_sales ?? 0,
        payload.vat_amount ?? 0,
        payload.vat_exempt_sales ?? 0,
        payload.cash_sales ?? 0,
        payload.card_sales ?? 0,
        payload.ewallet_sales ?? 0,
        payload.total_transactions ?? 0,
        payload.void_count ?? 0,
        payload.void_amount ?? 0,
        payload.tender_declaration_id ?? null,
      ],
    );
    return Number(r.lastInsertRowId);
  },

  async listZReadings(db: DB, storeId: number, limit = 100, businessDate?: string) {
    const where = ['zr.store_id = ?'];
    const params: (number | string)[] = [storeId];
    if (businessDate?.trim()) {
      where.push('date(zr.business_date) = date(?)');
      params.push(businessDate.trim());
    }
    params.push(limit);

    return all(
      db,
      `SELECT zr.*, NULLIF(TRIM(COALESCE(u.username, u.name)), '') AS generated_by_name
       FROM z_readings zr
       LEFT JOIN users u ON u.id = zr.generated_by
       WHERE ${where.join(' AND ')}
       ORDER BY zr.id DESC
       LIMIT ?`,
      params,
    );
  },

  async hasStoreZReadingOnBusinessDate(
    db: DB,
    payload: {
      store_id: number;
      business_date: string;
    },
  ) {
    const row = await one<{ has_z_reading: number }>(
      db,
      `SELECT EXISTS (
         SELECT 1
         FROM z_readings zr
         WHERE zr.store_id = ?
           AND date(zr.business_date) = date(?)
       ) AS has_z_reading`,
      [payload.store_id, payload.business_date],
    );

    return Number(row?.has_z_reading ?? 0) > 0;
  },

  async getLatestStoreZReadingBusinessDate(
    db: DB,
    payload: {
      store_id: number;
    },
  ) {
    const row = await one<{ latest_business_date: string | null }>(
      db,
      `SELECT MAX(date(zr.business_date)) AS latest_business_date
       FROM z_readings zr
       WHERE zr.store_id = ?`,
      [payload.store_id],
    );
    const latestBusinessDate = String(row?.latest_business_date ?? '').trim();
    return latestBusinessDate || null;
  },
};

export { emptySummary };
