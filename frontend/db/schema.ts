import { DB } from './db';

type TableInfoRow = { name: string };

async function hasColumn(db: DB, table: string, column: string) {
  const rows = await db.getAllAsync<TableInfoRow>(`PRAGMA table_info(${table})`);
  return rows.some((row) => row.name === column);
}

async function ensureColumn(db: DB, table: string, column: string, definition: string) {
  if (await hasColumn(db, table, column)) return;
  await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}

export async function createSchema(db: DB) {
  await db.execAsync(`
    PRAGMA foreign_keys = ON;

    -- STORES
    CREATE TABLE IF NOT EXISTS stores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      address TEXT,
      tin TEXT,
      phone TEXT,
      vat_rate REAL NOT NULL DEFAULT 0.00,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT
    );

    -- USERS
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      username TEXT NOT NULL,
      email TEXT,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL, -- owner|cashier|admin
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT,
      FOREIGN KEY (store_id) REFERENCES stores(id)
    );

    -- CATEGORIES
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT,
      FOREIGN KEY (store_id) REFERENCES stores(id)
    );

    -- ITEMS
    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      category_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      barcode TEXT,
      image_uri TEXT,
      sell_by TEXT NOT NULL, -- unit|fraction
      fraction_unit TEXT,
      selling_price REAL NOT NULL DEFAULT 0.00,
      cost_price REAL NOT NULL DEFAULT 0.00,
      stock_qty REAL NOT NULL DEFAULT 0,
      min_stock REAL,
      max_stock REAL,
      expiration_date TEXT, -- YYYY-MM-DD
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT,
      FOREIGN KEY (store_id) REFERENCES stores(id),
      FOREIGN KEY (category_id) REFERENCES categories(id)
    );

    -- CUSTOMERS
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      customer_name TEXT NOT NULL,
      address TEXT,
      tin TEXT,
      business_style TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT,
      FOREIGN KEY (store_id) REFERENCES stores(id)
    );

    -- PER-STORE RECEIPT SEQUENCE
    CREATE TABLE IF NOT EXISTS sequences (
      store_id INTEGER PRIMARY KEY,
      next_receipt_no INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (store_id) REFERENCES stores(id)
    );

    -- APP SETTINGS
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- SALES
    -- receipt_no stored as TEXT (ex: '00000001'). Generated from sequences.next_receipt_no per store.
    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      receipt_no TEXT NOT NULL,
      customer_id INTEGER,
      cashier_user_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed', -- completed|void|returned
      subtotal REAL NOT NULL DEFAULT 0.00,
      discount_type TEXT, -- amount|percent
      discount_value REAL DEFAULT 0.00,
      discount_amount REAL NOT NULL DEFAULT 0.00,
      net_total REAL NOT NULL DEFAULT 0.00,
      payment_method TEXT NOT NULL, -- cash|debit_card|credit_card|e_wallet
      payment_reference TEXT,
      amount_tendered REAL DEFAULT 0.00,
      change_amount REAL DEFAULT 0.00,
      vatable_sales REAL NOT NULL DEFAULT 0.00,
      vat_amount REAL NOT NULL DEFAULT 0.00,
      vat_exempt_sales REAL NOT NULL DEFAULT 0.00,
      sold_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (store_id) REFERENCES stores(id),
      FOREIGN KEY (customer_id) REFERENCES customers(id),
      FOREIGN KEY (cashier_user_id) REFERENCES users(id)
    );

    -- SALE ITEMS
    CREATE TABLE IF NOT EXISTS sale_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sale_id INTEGER NOT NULL,
      item_id INTEGER NOT NULL,
      item_name TEXT NOT NULL,
      item_barcode TEXT,
      qty REAL NOT NULL DEFAULT 0,
      unit_price REAL NOT NULL DEFAULT 0.00,
      gross_sales REAL NOT NULL DEFAULT 0.00,
      discount REAL NOT NULL DEFAULT 0.00,
      net_sales REAL NOT NULL DEFAULT 0.00,
      cost_price REAL NOT NULL DEFAULT 0.00,
      profit REAL NOT NULL DEFAULT 0.00,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (sale_id) REFERENCES sales(id),
      FOREIGN KEY (item_id) REFERENCES items(id)
    );

    -- STOCK MOVEMENTS
    CREATE TABLE IF NOT EXISTS stock_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      item_id INTEGER NOT NULL,
      movement_type TEXT NOT NULL, -- sale|return|void|adjustment|opening|restock|pull_out
      qty_before REAL NOT NULL DEFAULT 0,
      qty_change REAL NOT NULL DEFAULT 0,
      qty_after REAL NOT NULL DEFAULT 0,
      reference_type TEXT,
      reference_id INTEGER,
      created_by INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (store_id) REFERENCES stores(id),
      FOREIGN KEY (item_id) REFERENCES items(id),
      FOREIGN KEY (created_by) REFERENCES users(id)
    );

    -- INCOMING
    CREATE TABLE IF NOT EXISTS incoming (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      id_number TEXT,
      purpose TEXT NOT NULL, -- restock|adjustment
      remarks TEXT,
      item_id INTEGER NOT NULL,
      qty REAL NOT NULL,
      cost REAL NOT NULL,
      selling_price REAL NOT NULL,
      created_by INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (store_id) REFERENCES stores(id),
      FOREIGN KEY (item_id) REFERENCES items(id),
      FOREIGN KEY (created_by) REFERENCES users(id)
    );

    -- OUTGOING ITEMS
    CREATE TABLE IF NOT EXISTS outgoing_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      id_number TEXT,
      purpose TEXT NOT NULL, -- pull_out|adjustment
      remarks TEXT,
      item_id INTEGER NOT NULL,
      qty REAL NOT NULL,
      cost REAL NOT NULL,
      selling_price REAL NOT NULL,
      created_by INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (store_id) REFERENCES stores(id),
      FOREIGN KEY (item_id) REFERENCES items(id),
      FOREIGN KEY (created_by) REFERENCES users(id)
    );

    -- Indexes
    CREATE INDEX IF NOT EXISTS idx_users_store_id ON users(store_id);
    CREATE INDEX IF NOT EXISTS idx_categories_store_id ON categories(store_id);
    CREATE INDEX IF NOT EXISTS idx_items_store_id ON items(store_id);
    CREATE INDEX IF NOT EXISTS idx_items_category_id ON items(category_id);
    CREATE INDEX IF NOT EXISTS idx_sales_store_id ON sales(store_id);
    CREATE INDEX IF NOT EXISTS idx_sales_cashier_id ON sales(cashier_user_id);
    CREATE INDEX IF NOT EXISTS idx_sale_items_sale_id ON sale_items(sale_id);
    CREATE INDEX IF NOT EXISTS idx_stock_movements_item_id ON stock_movements(item_id);
    CREATE INDEX IF NOT EXISTS idx_sequences_store_id ON sequences(store_id);
    CREATE INDEX IF NOT EXISTS idx_incoming_item_id ON incoming(item_id);
    CREATE INDEX IF NOT EXISTS idx_incoming_store_id ON incoming(store_id);
    CREATE INDEX IF NOT EXISTS idx_outgoing_item_id ON outgoing_items(item_id);
    CREATE INDEX IF NOT EXISTS idx_outgoing_store_id ON outgoing_items(store_id);

    -- Optional: Make receipt_no unique per store
    CREATE UNIQUE INDEX IF NOT EXISTS uq_sales_receipt_per_store ON sales(store_id, receipt_no);


    -- TENDER DECLARATION (opening/closing cash per cashier shift)
    CREATE TABLE IF NOT EXISTS tender_declarations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      cashier_user_id INTEGER NOT NULL,

      shift_started_at TEXT NOT NULL,
      shift_ended_at TEXT,

      opening_cash REAL NOT NULL DEFAULT 0.00,
      expected_cash REAL NOT NULL DEFAULT 0.00,
      expected_card REAL NOT NULL DEFAULT 0.00,
      expected_ewallet REAL NOT NULL DEFAULT 0.00,
      declared_cash REAL NOT NULL DEFAULT 0.00,
      declared_card REAL NOT NULL DEFAULT 0.00,
      declared_ewallet REAL NOT NULL DEFAULT 0.00,
      variance REAL NOT NULL DEFAULT 0.00,

      notes TEXT,

      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT,

      FOREIGN KEY (store_id) REFERENCES stores(id),
      FOREIGN KEY (cashier_user_id) REFERENCES users(id)
    );

    CREATE INDEX IF NOT EXISTS idx_tender_store_cashier
    ON tender_declarations(store_id, cashier_user_id);


    -- X READING (mid-shift reading; can be generated multiple times per day)
    CREATE TABLE IF NOT EXISTS x_readings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      cashier_user_id INTEGER NOT NULL,

      from_datetime TEXT NOT NULL,
      to_datetime TEXT NOT NULL,

      gross_sales REAL NOT NULL DEFAULT 0.00,
      total_discounts REAL NOT NULL DEFAULT 0.00,
      net_sales REAL NOT NULL DEFAULT 0.00,

      vatable_sales REAL NOT NULL DEFAULT 0.00,
      vat_amount REAL NOT NULL DEFAULT 0.00,
      vat_exempt_sales REAL NOT NULL DEFAULT 0.00,

      cash_sales REAL NOT NULL DEFAULT 0.00,
      card_sales REAL NOT NULL DEFAULT 0.00,
      ewallet_sales REAL NOT NULL DEFAULT 0.00,

      total_transactions INTEGER NOT NULL DEFAULT 0,
      void_count INTEGER NOT NULL DEFAULT 0,
      void_amount REAL NOT NULL DEFAULT 0.00,

      generated_at TEXT NOT NULL DEFAULT (datetime('now')),

      FOREIGN KEY (store_id) REFERENCES stores(id),
      FOREIGN KEY (cashier_user_id) REFERENCES users(id)
    );

    CREATE INDEX IF NOT EXISTS idx_xread_store_range
    ON x_readings(store_id, from_datetime, to_datetime);


    -- Z READING (end-of-day / end-of-business-date close; typically 1 per store per date)
    CREATE TABLE IF NOT EXISTS z_readings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      generated_by INTEGER NOT NULL,

      business_date TEXT NOT NULL,         -- YYYY-MM-DD
      from_datetime TEXT NOT NULL,
      to_datetime TEXT NOT NULL,

      gross_sales REAL NOT NULL DEFAULT 0.00,
      total_discounts REAL NOT NULL DEFAULT 0.00,
      net_sales REAL NOT NULL DEFAULT 0.00,

      vatable_sales REAL NOT NULL DEFAULT 0.00,
      vat_amount REAL NOT NULL DEFAULT 0.00,
      vat_exempt_sales REAL NOT NULL DEFAULT 0.00,

      cash_sales REAL NOT NULL DEFAULT 0.00,
      card_sales REAL NOT NULL DEFAULT 0.00,
      ewallet_sales REAL NOT NULL DEFAULT 0.00,

      total_transactions INTEGER NOT NULL DEFAULT 0,
      void_count INTEGER NOT NULL DEFAULT 0,
      void_amount REAL NOT NULL DEFAULT 0.00,

      tender_declaration_id INTEGER,

      generated_at TEXT NOT NULL DEFAULT (datetime('now')),

      FOREIGN KEY (store_id) REFERENCES stores(id),
      FOREIGN KEY (generated_by) REFERENCES users(id),
      FOREIGN KEY (tender_declaration_id) REFERENCES tender_declarations(id)
    );

    -- Enforce 1 Z reading per store per business date
    CREATE UNIQUE INDEX IF NOT EXISTS uq_zread_store_date
    ON z_readings(store_id, business_date);

    CREATE INDEX IF NOT EXISTS idx_zread_store_date
    ON z_readings(store_id, business_date);
  `);

  // Lightweight migrations for existing local databases.
  await ensureColumn(db, 'incoming', 'store_id', 'INTEGER');
  await ensureColumn(db, 'incoming', 'id_number', 'TEXT');
  await ensureColumn(db, 'incoming', 'created_by', 'INTEGER');
  await ensureColumn(db, 'outgoing_items', 'store_id', 'INTEGER');
  await ensureColumn(db, 'outgoing_items', 'id_number', 'TEXT');
  await ensureColumn(db, 'outgoing_items', 'created_by', 'INTEGER');
  await ensureColumn(db, 'items', 'barcode', 'TEXT');
  await ensureColumn(db, 'items', 'image_uri', 'TEXT');
  await ensureColumn(db, 'items', 'min_stock', 'REAL');
  await ensureColumn(db, 'items', 'max_stock', 'REAL');
  await ensureColumn(db, 'items', 'expiration_date', 'TEXT');
  await ensureColumn(db, 'sale_items', 'item_barcode', 'TEXT');
  await ensureColumn(db, 'tender_declarations', 'expected_card', 'REAL NOT NULL DEFAULT 0.00');
  await ensureColumn(db, 'tender_declarations', 'expected_ewallet', 'REAL NOT NULL DEFAULT 0.00');
  await ensureColumn(db, 'tender_declarations', 'declared_card', 'REAL NOT NULL DEFAULT 0.00');
  await ensureColumn(db, 'tender_declarations', 'declared_ewallet', 'REAL NOT NULL DEFAULT 0.00');

  // Preserve existing image links from old schema/image flow.
  if (await hasColumn(db, 'items', 'image_url')) {
    await db.execAsync(`
      UPDATE items
      SET image_uri = COALESCE(NULLIF(TRIM(image_uri), ''), NULLIF(TRIM(image_url), ''))
      WHERE (image_uri IS NULL OR TRIM(image_uri) = '')
        AND image_url IS NOT NULL
    `);
  }

  await db.execAsync(`
    CREATE INDEX IF NOT EXISTS idx_sequences_store_id ON sequences(store_id);
    CREATE INDEX IF NOT EXISTS idx_incoming_store_id ON incoming(store_id);
    CREATE INDEX IF NOT EXISTS idx_outgoing_store_id ON outgoing_items(store_id);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_users_username_per_store ON users(store_id, username);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_category_name_per_store ON categories(store_id, name);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_item_name_per_store ON items(store_id, name);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_receipt_per_store ON sales(store_id, receipt_no);
  `);
}
