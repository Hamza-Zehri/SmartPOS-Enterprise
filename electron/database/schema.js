// Complete Database Schema - SmartPOS Enterprise Pakistan

const SCHEMA_SQL = `
PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;

-- Business Settings (singleton)
CREATE TABLE IF NOT EXISTS business_settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  name TEXT NOT NULL DEFAULT 'My Store',
  logo_path TEXT,
  address TEXT,
  city TEXT,
  phone TEXT,
  email TEXT,
  ntn TEXT,
  strn TEXT,
  currency TEXT DEFAULT 'Rs.',
  tax_rate REAL DEFAULT 17,
  invoice_prefix TEXT DEFAULT 'INV',
  invoice_counter INTEGER DEFAULT 1,
  po_prefix TEXT DEFAULT 'PO',
  po_counter INTEGER DEFAULT 1,
  return_prefix TEXT DEFAULT 'RET',
  return_counter INTEGER DEFAULT 1,
  thermal_width TEXT DEFAULT '80mm',
  receipt_footer TEXT DEFAULT 'Thank you for shopping with us!',
  whatsapp_number TEXT,
  low_stock_threshold INTEGER DEFAULT 5,
  backup_interval TEXT DEFAULT 'daily',
  backup_path TEXT,
  backup_time TEXT DEFAULT '00:00',
  backup_keep INTEGER DEFAULT 10,
  max_discount_pct REAL DEFAULT 10,
  require_pin_refund INTEGER DEFAULT 1,
  require_pin_discount INTEGER DEFAULT 1,
  session_timeout INTEGER DEFAULT 30,
  easypaisa_merchant TEXT,
  jazzcash_merchant TEXT,
  return_days_limit INTEGER DEFAULT 30,
  payment_cash INTEGER DEFAULT 1,
  payment_easypaisa INTEGER DEFAULT 1,
  payment_jazzcash INTEGER DEFAULT 1,
  payment_bank INTEGER DEFAULT 1,
  payment_loan INTEGER DEFAULT 1,
  invoice_show_logo INTEGER DEFAULT 1,
  invoice_show_tax INTEGER DEFAULT 1,
  invoice_show_barcode INTEGER DEFAULT 0,
  auto_print INTEGER DEFAULT 1,
  business_type TEXT DEFAULT 'general',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Roles
CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  permissions TEXT NOT NULL DEFAULT '[]',
  is_system INTEGER DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Users / Employees
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role_id INTEGER NOT NULL REFERENCES roles(id),
  phone TEXT,
  email TEXT,
  address TEXT,
  cnic TEXT,
  salary INTEGER DEFAULT 0,
  joining_date TEXT NOT NULL DEFAULT (date('now')),
  is_active INTEGER DEFAULT 1,
  last_login TEXT,
  pin_hash TEXT,
  avatar_path TEXT,
  failed_attempts INTEGER DEFAULT 0,
  locked_until TEXT,
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Categories
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  image_path TEXT,
  color TEXT DEFAULT '#2563EB',
  icon TEXT DEFAULT 'Package',
  parent_id INTEGER REFERENCES categories(id),
  sort_order INTEGER DEFAULT 0,
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Products
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  sku TEXT UNIQUE NOT NULL,
  barcode TEXT UNIQUE,
  category_id INTEGER REFERENCES categories(id),
  description TEXT,
  image_path TEXT,
  sale_price INTEGER NOT NULL DEFAULT 0,
  price_editable INTEGER NOT NULL DEFAULT 0 CHECK (price_editable IN (0, 1)),
  cost_price INTEGER NOT NULL DEFAULT 0,
  tax_rate REAL DEFAULT 0,
  unit TEXT DEFAULT 'Pcs',
  min_stock INTEGER DEFAULT 5,
  current_stock INTEGER DEFAULT 0,
  has_variants INTEGER DEFAULT 0,
  is_active INTEGER DEFAULT 1,
  warranty_months INTEGER DEFAULT 0,
  supplier_id INTEGER,
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Product Variants
CREATE TABLE IF NOT EXISTS product_variants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id),
  name TEXT NOT NULL,
  sku TEXT UNIQUE NOT NULL,
  barcode TEXT UNIQUE,
  sale_price INTEGER NOT NULL,
  cost_price INTEGER NOT NULL,
  current_stock INTEGER DEFAULT 0,
  attributes TEXT,
  image_path TEXT,
  is_active INTEGER DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Customers
CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT,
  whatsapp TEXT,
  email TEXT,
  address TEXT,
  city TEXT,
  cnic TEXT,
  loan_limit INTEGER DEFAULT 0,
  total_purchases INTEGER DEFAULT 0,
  loyalty_points INTEGER DEFAULT 0,
  notes TEXT,
  avatar_path TEXT,
  is_active INTEGER DEFAULT 1,
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);

-- Suppliers
CREATE TABLE IF NOT EXISTS suppliers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  contact_person TEXT,
  phone TEXT,
  whatsapp TEXT,
  email TEXT,
  address TEXT,
  city TEXT,
  ntn TEXT,
  outstanding_balance INTEGER DEFAULT 0,
  total_purchases INTEGER DEFAULT 0,
  notes TEXT,
  is_active INTEGER DEFAULT 1,
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Sales (Invoices)
CREATE TABLE IF NOT EXISTS sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_number TEXT UNIQUE NOT NULL,
  customer_id INTEGER REFERENCES customers(id),
  walkin_customer_name TEXT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  subtotal INTEGER NOT NULL DEFAULT 0,
  discount_amount INTEGER DEFAULT 0,
  discount_pct REAL DEFAULT 0,
  tax_amount INTEGER DEFAULT 0,
  total_amount INTEGER NOT NULL DEFAULT 0,
  paid_amount INTEGER DEFAULT 0,
  due_amount INTEGER DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'cash',
  payment_reference TEXT,
  status TEXT DEFAULT 'completed',
  notes TEXT,
  is_loan INTEGER DEFAULT 0,
  sale_date TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(sale_date);
CREATE INDEX IF NOT EXISTS idx_sales_customer ON sales(customer_id);

-- Sale Items
CREATE TABLE IF NOT EXISTS sale_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id INTEGER NOT NULL REFERENCES sales(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  variant_id INTEGER REFERENCES product_variants(id),
  product_name TEXT NOT NULL,
  sku TEXT NOT NULL,
  qty INTEGER NOT NULL,
  unit_price INTEGER NOT NULL,
  cost_price INTEGER NOT NULL DEFAULT 0,
  discount_pct REAL DEFAULT 0,
  discount_amount INTEGER DEFAULT 0,
  tax_rate REAL DEFAULT 0,
  tax_amount INTEGER DEFAULT 0,
  line_total INTEGER NOT NULL
);

-- Customer Loans
CREATE TABLE IF NOT EXISTS customer_loans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  sale_id INTEGER REFERENCES sales(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  principal_amount INTEGER NOT NULL,
  paid_amount INTEGER DEFAULT 0,
  remaining_amount INTEGER NOT NULL,
  notes TEXT,
  due_date TEXT,
  status TEXT DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_loans_customer ON customer_loans(customer_id);
CREATE INDEX IF NOT EXISTS idx_loans_status ON customer_loans(status);

-- Loan Payments
CREATE TABLE IF NOT EXISTS loan_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  loan_id INTEGER NOT NULL REFERENCES customer_loans(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'cash',
  reference TEXT,
  notes TEXT,
  payment_date TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Purchases
CREATE TABLE IF NOT EXISTS purchases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  purchase_number TEXT UNIQUE NOT NULL,
  supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  subtotal INTEGER NOT NULL DEFAULT 0,
  discount_amount INTEGER DEFAULT 0,
  tax_amount INTEGER DEFAULT 0,
  total_amount INTEGER NOT NULL DEFAULT 0,
  paid_amount INTEGER DEFAULT 0,
  due_amount INTEGER DEFAULT 0,
  payment_method TEXT DEFAULT 'cash',
  status TEXT DEFAULT 'received',
  reference TEXT,
  notes TEXT,
  purchase_date TEXT NOT NULL DEFAULT (date('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Purchase Items
CREATE TABLE IF NOT EXISTS purchase_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  purchase_id INTEGER NOT NULL REFERENCES purchases(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  variant_id INTEGER REFERENCES product_variants(id),
  qty INTEGER NOT NULL,
  unit_cost INTEGER NOT NULL,
  sale_price INTEGER,
  expiry_date TEXT,
  batch_number TEXT,
  line_total INTEGER NOT NULL
);

-- Purchase Payments
CREATE TABLE IF NOT EXISTS purchase_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  purchase_id INTEGER NOT NULL REFERENCES purchases(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'cash',
  reference TEXT,
  notes TEXT,
  payment_date TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Stock Movements
CREATE TABLE IF NOT EXISTS stock_movements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id),
  variant_id INTEGER REFERENCES product_variants(id),
  type TEXT NOT NULL,
  qty_change INTEGER NOT NULL,
  qty_before INTEGER NOT NULL,
  qty_after INTEGER NOT NULL,
  reference_type TEXT,
  reference_id INTEGER,
  user_id INTEGER REFERENCES users(id),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_stock_product ON stock_movements(product_id);

-- Returns
CREATE TABLE IF NOT EXISTS returns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  return_number TEXT UNIQUE NOT NULL,
  sale_id INTEGER NOT NULL REFERENCES sales(id),
  customer_id INTEGER REFERENCES customers(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  type TEXT NOT NULL DEFAULT 'return',
  total_amount INTEGER NOT NULL DEFAULT 0,
  refund_method TEXT,
  exchange_sale_id INTEGER REFERENCES sales(id),
  reason TEXT,
  notes TEXT,
  status TEXT DEFAULT 'processed',
  return_date TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Return Items
CREATE TABLE IF NOT EXISTS return_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  return_id INTEGER NOT NULL REFERENCES returns(id),
  sale_item_id INTEGER NOT NULL REFERENCES sale_items(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  qty INTEGER NOT NULL,
  unit_price INTEGER NOT NULL,
  line_total INTEGER NOT NULL
);

-- Expenses
CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'other',
  amount INTEGER NOT NULL,
  payment_method TEXT DEFAULT 'cash',
  reference TEXT,
  user_id INTEGER REFERENCES users(id),
  notes TEXT,
  expense_date TEXT NOT NULL DEFAULT (date('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date);

-- Income (non-sale)
CREATE TABLE IF NOT EXISTS income (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'other',
  amount INTEGER NOT NULL,
  payment_method TEXT DEFAULT 'cash',
  reference TEXT,
  user_id INTEGER REFERENCES users(id),
  notes TEXT,
  income_date TEXT NOT NULL DEFAULT (date('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Cash Drawers
CREATE TABLE IF NOT EXISTS cash_drawers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  opening_amount INTEGER NOT NULL DEFAULT 0,
  closing_amount INTEGER,
  expected_amount INTEGER,
  difference INTEGER,
  notes TEXT,
  opened_at TEXT NOT NULL DEFAULT (datetime('now')),
  closed_at TEXT
);

-- Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id INTEGER,
  old_values TEXT,
  new_values TEXT,
  description TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_date ON audit_logs(created_at);

-- Backups
CREATE TABLE IF NOT EXISTS backups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size INTEGER NOT NULL DEFAULT 0,
  type TEXT NOT NULL DEFAULT 'manual',
  status TEXT DEFAULT 'success',
  checksum TEXT,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Held Invoices (parked carts)
CREATE TABLE IF NOT EXISTS held_invoices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref TEXT UNIQUE NOT NULL,
  label TEXT,
  customer_id INTEGER REFERENCES customers(id),
  cart_data TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Sessions (JWT refresh)
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  token TEXT UNIQUE NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

module.exports = { SCHEMA_SQL };
