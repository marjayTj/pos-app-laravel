import { DB, all, one, run } from '../db';
import { ItemsRepo } from './items';
import { SequencesRepo } from './sequence';

// (create sale + items + stock deduct + receipt auto)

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

export const SalesRepo = {
  async completeSale(
    db: DB,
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
  ): Promise<{ saleId: number; receiptNo: string }> {
    let result: { saleId: number; receiptNo: string } | null = null;

    await db.withTransactionAsync(async () => {
      const receiptNo = await SequencesRepo.nextReceiptNo(db, payload.store_id, {
        inTransaction: true,
      });

      const saleRes = await run(
        db,
        `INSERT INTO sales
         (store_id, receipt_no, customer_id, cashier_user_id, status,
          subtotal, discount_type, discount_value, discount_amount, net_total,
          payment_method, payment_reference, amount_tendered, change_amount,
          vatable_sales, vat_amount, vat_exempt_sales, sold_at, created_at)
         VALUES (?, ?, ?, ?, 'completed',
                 ?, ?, ?, ?, ?,
                 ?, ?, ?, ?,
                 ?, ?, ?, COALESCE(?, datetime('now')), datetime('now'))`,
        [
          payload.store_id,
          receiptNo,
          payload.customer_id ?? null,
          payload.cashier_user_id,

          payload.subtotal,
          payload.discount_type ?? null,
          payload.discount_value ?? null,
          payload.discount_amount,
          payload.net_total,

          payload.payment_method,
          payload.payment_reference ?? null,
          payload.amount_tendered ?? 0,
          payload.change_amount ?? 0,

          payload.vatable_sales,
          payload.vat_amount,
          payload.vat_exempt_sales,
          payload.sold_at ?? null,
        ],
      );

      const saleId = Number(saleRes.lastInsertRowId);

      for (const line of payload.items) {
        await run(
          db,
          `INSERT INTO sale_items
           (sale_id, item_id, item_name, item_barcode, qty, unit_price, gross_sales, discount, net_sales, cost_price, profit, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
          [
            saleId,
            line.item_id,
            line.item_name,
            line.item_barcode ?? null,
            line.qty,
            line.unit_price,
            line.gross_sales,
            line.discount,
            line.net_sales,
            line.cost_price,
            line.profit,
          ],
        );

        // Deduct stock
        await ItemsRepo.deductStock(db, line.item_id, line.qty, payload.store_id);

        // Optional: stock movement record
        const afterRow = await one<{ stock_qty: number }>(
          db,
          `SELECT stock_qty FROM items WHERE id = ? AND store_id = ?`,
          [line.item_id, payload.store_id],
        );
        const after = afterRow?.stock_qty ?? 0;
        const before = after + line.qty;

        await run(
          db,
          `INSERT INTO stock_movements
           (store_id, item_id, movement_type, qty_before, qty_change, qty_after, reference_type, reference_id, created_by, created_at)
           VALUES (?, ?, 'sale', ?, ?, ?, 'sales', ?, ?, datetime('now'))`,
          [
            payload.store_id,
            line.item_id,
            before,
            -line.qty,
            after,
            saleId,
            payload.cashier_user_id,
          ],
        );
      }

      result = { saleId, receiptNo };
    });

    if (!result) {
      throw new Error('Failed to complete sale');
    }
    return result;
  },

  async voidSale(
    db: DB,
    payload: {
      saleId: number;
      storeId: number;
      voidedBy: number;
    },
  ) {
    let result: { saleId: number; voidAmount: number; restoredQty: number } | null = null;

    await db.withTransactionAsync(async () => {
      const sale = await one<{
        id: number;
        status: SaleStatus;
        net_total: number;
      }>(
        db,
        `SELECT id, status, net_total
         FROM sales
         WHERE id = ? AND store_id = ?
         LIMIT 1`,
        [payload.saleId, payload.storeId],
      );

      if (!sale) {
        throw new Error('Sale not found.');
      }
      if (sale.status === 'void') {
        throw new Error('Sale is already voided.');
      }
      if (sale.status !== 'completed') {
        throw new Error('Only completed sales can be voided.');
      }

      const lines = await all<{
        id: number;
        item_id: number;
        qty: number;
      }>(
        db,
        `SELECT id, item_id, qty
         FROM sale_items
         WHERE sale_id = ?
         ORDER BY id`,
        [payload.saleId],
      );

      let restoredQty = 0;
      for (const line of lines) {
        const qty = Number(line.qty ?? 0);
        if (!Number.isFinite(qty) || qty <= 0) continue;

        await run(
          db,
          `UPDATE items
           SET stock_qty = stock_qty + ?, updated_at = datetime('now')
           WHERE id = ? AND store_id = ?`,
          [qty, line.item_id, payload.storeId],
        );

        const afterRow = await one<{ stock_qty: number }>(
          db,
          `SELECT stock_qty
           FROM items
           WHERE id = ? AND store_id = ?
           LIMIT 1`,
          [line.item_id, payload.storeId],
        );
        if (!afterRow) {
          throw new Error(`Unable to restore stock for item #${line.item_id}.`);
        }

        const afterQty = Number(afterRow.stock_qty ?? 0);
        const beforeQty = afterQty - qty;
        restoredQty += qty;

        await run(
          db,
          `INSERT INTO stock_movements
           (store_id, item_id, movement_type, qty_before, qty_change, qty_after, reference_type, reference_id, created_by, created_at)
           VALUES (?, ?, 'void', ?, ?, ?, 'sales', ?, ?, datetime('now'))`,
          [
            payload.storeId,
            line.item_id,
            beforeQty,
            qty,
            afterQty,
            payload.saleId,
            payload.voidedBy,
          ],
        );
      }

      await run(
        db,
        `UPDATE sales
         SET status = 'void'
        WHERE id = ? AND store_id = ?`,
        [payload.saleId, payload.storeId],
      );

      result = {
        saleId: Number(sale.id),
        voidAmount: Number(sale.net_total ?? 0),
        restoredQty,
      };
    });

    if (!result) {
      throw new Error('Failed to void sale.');
    }
    return result;
  },

  async getReceipt(db: DB, saleId: number) {
    const sale = await one(db, `SELECT * FROM sales WHERE id = ?`, [saleId]);
    const items = await all(db, `SELECT * FROM sale_items WHERE sale_id = ? ORDER BY id`, [saleId]);
    return { sale, items };
  },

  async listReceipts(
    db: DB,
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
    const where: string[] = ['s.store_id = ?'];
    const params: (number | string)[] = [options.storeId];

    if (options.dateFrom) {
      where.push(`date(COALESCE(s.sold_at, s.created_at)) >= date(?)`);
      params.push(options.dateFrom);
    }
    if (options.dateTo) {
      where.push(`date(COALESCE(s.sold_at, s.created_at)) <= date(?)`);
      params.push(options.dateTo);
    }
    if (options.beforeDateExclusive) {
      where.push(`date(COALESCE(s.sold_at, s.created_at)) < date(?)`);
      params.push(options.beforeDateExclusive);
    }
    if (options.paymentMethod && options.paymentMethod !== 'all') {
      where.push(`s.payment_method = ?`);
      params.push(options.paymentMethod);
    }
    if ((options.status ?? 'completed') !== 'all') {
      where.push(`s.status = ?`);
      params.push(options.status ?? 'completed');
    }

    const limit = options.limit ?? 100;
    const offset = options.offset ?? 0;
    params.push(limit, offset);

    return all<ReceiptListRow>(
      db,
      `SELECT s.id,
              s.receipt_no,
              s.status,
              s.payment_method,
              s.net_total,
              s.sold_at,
              c.customer_name
       FROM sales s
       LEFT JOIN customers c ON c.id = s.customer_id
       WHERE ${where.join(' AND ')}
       ORDER BY datetime(COALESCE(s.sold_at, s.created_at)) DESC, s.id DESC
       LIMIT ? OFFSET ?`,
      params,
    );
  },

  async getReceiptDetail(db: DB, saleId: number, storeId?: number): Promise<ReceiptDetail | null> {
    const sale = await one<ReceiptDetail['sale']>(
      db,
      `SELECT s.id,
              s.receipt_no,
              s.status,
              s.sold_at,
              s.subtotal,
              s.discount_type,
              s.discount_value,
              s.discount_amount,
              s.net_total,
              s.amount_tendered,
              s.change_amount,
              s.vatable_sales,
              s.vat_amount,
              s.vat_exempt_sales,
              s.payment_method,
              st.name AS store_name,
              st.address AS store_address,
              st.tin AS store_tin,
              st.phone AS store_phone,
              c.customer_name,
              c.address AS customer_address,
              c.tin AS customer_tin,
              c.business_style AS customer_business_style,
              NULLIF(TRIM(COALESCE(u.username, u.name)), '') AS cashier_name
       FROM sales s
       JOIN stores st ON st.id = s.store_id
       LEFT JOIN customers c ON c.id = s.customer_id
       LEFT JOIN users u ON u.id = s.cashier_user_id
       WHERE s.id = ?${storeId == null ? '' : ' AND s.store_id = ?'}
       LIMIT 1`,
      [saleId, ...(storeId == null ? [] : [storeId])],
    );

    if (!sale) return null;

    const items = await all<ReceiptDetail['items'][number]>(
      db,
      `SELECT id, item_name, item_barcode, qty, unit_price, net_sales
       FROM sale_items
       WHERE sale_id = ?
       ORDER BY id`,
      [saleId],
    );

    return { sale, items };
  },

  async getDailyReport(db: DB, storeId: number, businessDate: string): Promise<DailyReport> {
    const dayFilter = `date(COALESCE(s.sold_at, s.created_at)) = date(?) AND s.status = 'completed'`;

    const stocksRow = await one<{ count: number }>(
      db,
      `SELECT COUNT(*) AS count
       FROM items
       WHERE store_id = ? AND is_active = 1`,
      [storeId],
    );

    const salesRow = await one<{ total_sales: number; sales_count: number; avg_sales: number }>(
      db,
      `SELECT COALESCE(SUM(s.net_total), 0) AS total_sales,
              COUNT(*) AS sales_count,
              COALESCE(AVG(s.net_total), 0) AS avg_sales
       FROM sales s
       WHERE s.store_id = ? AND ${dayFilter}`,
      [storeId, businessDate],
    );

    const profitRow = await one<{ profits: number }>(
      db,
      `SELECT COALESCE(SUM(si.profit), 0) AS profits
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
       WHERE s.store_id = ? AND ${dayFilter}`,
      [storeId, businessDate],
    );

    const topStock = await one<{ item_name: string; qty: number }>(
      db,
      `SELECT si.item_name, SUM(si.qty) AS qty
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
       WHERE s.store_id = ? AND ${dayFilter}
       GROUP BY si.item_name
       ORDER BY qty DESC, si.item_name ASC
       LIMIT 1`,
      [storeId, businessDate],
    );

    const topCategory = await one<{ category_name: string; qty: number }>(
      db,
      `SELECT c.name AS category_name, SUM(si.qty) AS qty
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
       JOIN items i ON i.id = si.item_id
       JOIN categories c ON c.id = i.category_id
       WHERE s.store_id = ? AND ${dayFilter}
       GROUP BY c.name
       ORDER BY qty DESC, c.name ASC
       LIMIT 1`,
      [storeId, businessDate],
    );

    const paymentRows = await all<{ payment_method: PaymentMethod; total: number }>(
      db,
      `SELECT s.payment_method, COALESCE(SUM(s.net_total), 0) AS total
       FROM sales s
       WHERE s.store_id = ? AND ${dayFilter}
       GROUP BY s.payment_method
       ORDER BY total DESC`,
      [storeId, businessDate],
    );

    const soldByRow = await one<{ cashier_name: string; sales_count: number }>(
      db,
      `SELECT COALESCE(NULLIF(TRIM(COALESCE(u.username, u.name)), ''), 'Unknown User') AS cashier_name,
              COUNT(*) AS sales_count
       FROM sales s
       LEFT JOIN users u ON u.id = s.cashier_user_id
       WHERE s.store_id = ? AND ${dayFilter}
       GROUP BY cashier_name
       ORDER BY sales_count DESC, cashier_name ASC
       LIMIT 1`,
      [storeId, businessDate],
    );

    const topStockLabel = topStock ? `${topStock.item_name} : ${Number(topStock.qty)}` : 'N/A';
    const topCategoryLabel = topCategory
      ? `${topCategory.category_name} : ${Number(topCategory.qty)}`
      : 'N/A';
    const paymentBreakdownLabel =
      paymentRows.length === 0
        ? 'N/A'
        : paymentRows
            .map((row) => `${row.payment_method}: P${Number(row.total).toFixed(2)}`)
            .join(', ');

    return {
      stocksCount: Number(stocksRow?.count ?? 0),
      totalSales: Number(salesRow?.total_sales ?? 0),
      profits: Number(profitRow?.profits ?? 0),
      topStockLabel,
      topCategoryLabel,
      salesCount: Number(salesRow?.sales_count ?? 0),
      paymentBreakdownLabel,
      averageSales: Number(salesRow?.avg_sales ?? 0),
      soldByLabel: soldByRow?.cashier_name ?? 'N/A',
    };
  },

  async getItemRankingReport(
    db: DB,
    payload: {
      storeId: number;
      dateFrom: string;
      dateTo: string;
      categoryId?: number | null;
      limit?: number;
    },
  ): Promise<ItemRankingReportRow[]> {
    const startDate = payload.dateFrom <= payload.dateTo ? payload.dateFrom : payload.dateTo;
    const endDate = payload.dateFrom <= payload.dateTo ? payload.dateTo : payload.dateFrom;
    const where: string[] = [
      's.store_id = ?',
      "s.status = 'completed'",
      `date(COALESCE(s.sold_at, s.created_at)) BETWEEN date(?) AND date(?)`,
    ];
    const params: (number | string)[] = [payload.storeId, startDate, endDate];

    if (payload.categoryId != null && payload.categoryId > 0) {
      where.push('i.category_id = ?');
      params.push(payload.categoryId);
    }

    params.push(payload.limit ?? 300);

    const rows = await all<ItemRankingReportRow>(
      db,
      `SELECT
         si.item_id,
         si.item_name,
         COALESCE(c.name, 'Uncategorized') AS category_name,
         COALESCE(SUM(si.qty), 0) AS total_qty_sold,
         COALESCE(SUM(si.net_sales), 0) AS total_amount_sold
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
       LEFT JOIN items i ON i.id = si.item_id
       LEFT JOIN categories c ON c.id = i.category_id
       WHERE ${where.join(' AND ')}
       GROUP BY si.item_id, si.item_name, category_name
       ORDER BY total_qty_sold DESC, total_amount_sold DESC, si.item_name ASC
       LIMIT ?`,
      params,
    );

    return rows.map((row) => ({
      item_id: Number(row.item_id),
      item_name: row.item_name,
      category_name: row.category_name,
      total_qty_sold: Number(row.total_qty_sold ?? 0),
      total_amount_sold: Number(row.total_amount_sold ?? 0),
    }));
  },

  async getSalesSummaryByRange(
    db: DB,
    payload: {
      storeId: number;
      dateFrom: string;
      dateTo: string;
    },
  ): Promise<SalesSummaryRangeReport> {
    const startDate = payload.dateFrom <= payload.dateTo ? payload.dateFrom : payload.dateTo;
    const endDate = payload.dateFrom <= payload.dateTo ? payload.dateTo : payload.dateFrom;

    const row = await one<SalesSummaryRangeReport>(
      db,
      `SELECT
         COALESCE(SUM(s.subtotal), 0) AS gross_sales,
         COALESCE(SUM(s.discount_amount), 0) AS total_discounts,
         COALESCE(SUM(s.net_total), 0) AS net_sales,
         COUNT(*) AS total_transactions,
         COALESCE(AVG(s.net_total), 0) AS average_sale
       FROM sales s
       WHERE s.store_id = ?
         AND s.status = 'completed'
         AND date(COALESCE(s.sold_at, s.created_at)) BETWEEN date(?) AND date(?)`,
      [payload.storeId, startDate, endDate],
    );

    return {
      gross_sales: Number(row?.gross_sales ?? 0),
      total_discounts: Number(row?.total_discounts ?? 0),
      net_sales: Number(row?.net_sales ?? 0),
      total_transactions: Number(row?.total_transactions ?? 0),
      average_sale: Number(row?.average_sale ?? 0),
    };
  },

  async getDailySalesTotals(
    db: DB,
    payload: {
      storeId: number;
      dateFrom: string;
      dateTo: string;
    },
  ): Promise<DailySalesTotalRow[]> {
    const startDate = payload.dateFrom <= payload.dateTo ? payload.dateFrom : payload.dateTo;
    const endDate = payload.dateFrom <= payload.dateTo ? payload.dateTo : payload.dateFrom;

    const rows = await all<DailySalesTotalRow>(
      db,
      `SELECT
         date(COALESCE(s.sold_at, s.created_at)) AS business_date,
         COALESCE(SUM(s.net_total), 0) AS total_sales,
         COUNT(*) AS total_transactions
       FROM sales s
       WHERE s.store_id = ?
         AND s.status = 'completed'
         AND date(COALESCE(s.sold_at, s.created_at)) BETWEEN date(?) AND date(?)
       GROUP BY business_date
       ORDER BY business_date ASC`,
      [payload.storeId, startDate, endDate],
    );

    return rows.map((row) => ({
      business_date: row.business_date,
      total_sales: Number(row.total_sales ?? 0),
      total_transactions: Number(row.total_transactions ?? 0),
    }));
  },

  async getGrossProfitByRange(
    db: DB,
    payload: {
      storeId: number;
      dateFrom: string;
      dateTo: string;
      categoryId?: number | null;
      limit?: number;
    },
  ): Promise<GrossProfitRangeReport> {
    const startDate = payload.dateFrom <= payload.dateTo ? payload.dateFrom : payload.dateTo;
    const endDate = payload.dateFrom <= payload.dateTo ? payload.dateTo : payload.dateFrom;
    const where: string[] = [
      's.store_id = ?',
      "s.status = 'completed'",
      `date(COALESCE(s.sold_at, s.created_at)) BETWEEN date(?) AND date(?)`,
    ];
    const params: (number | string)[] = [payload.storeId, startDate, endDate];

    if (payload.categoryId != null && payload.categoryId > 0) {
      where.push('i.category_id = ?');
      params.push(payload.categoryId);
    }

    const totals = await one<{ total_amount_sold: number; total_profit: number }>(
      db,
      `SELECT
         COALESCE(SUM(si.net_sales), 0) AS total_amount_sold,
         COALESCE(SUM(si.profit), 0) AS total_profit
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
       LEFT JOIN items i ON i.id = si.item_id
       WHERE ${where.join(' AND ')}`,
      params,
    );

    const rows = await all<GrossProfitReportRow>(
      db,
      `SELECT
         si.item_id,
         si.item_name,
         COALESCE(c.name, 'Uncategorized') AS category_name,
         COALESCE(SUM(si.qty), 0) AS total_qty_sold,
         COALESCE(SUM(si.net_sales), 0) AS total_amount_sold,
         COALESCE(SUM(si.profit), 0) AS gross_profit
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
       LEFT JOIN items i ON i.id = si.item_id
       LEFT JOIN categories c ON c.id = i.category_id
       WHERE ${where.join(' AND ')}
       GROUP BY si.item_id, si.item_name, category_name
       ORDER BY gross_profit DESC, total_amount_sold DESC, si.item_name ASC
       LIMIT ?`,
      [...params, payload.limit ?? 300],
    );

    return {
      total_amount_sold: Number(totals?.total_amount_sold ?? 0),
      total_profit: Number(totals?.total_profit ?? 0),
      rows: rows.map((row) => ({
        item_id: Number(row.item_id),
        item_name: row.item_name,
        category_name: row.category_name,
        total_qty_sold: Number(row.total_qty_sold ?? 0),
        total_amount_sold: Number(row.total_amount_sold ?? 0),
        gross_profit: Number(row.gross_profit ?? 0),
      })),
    };
  },
};
