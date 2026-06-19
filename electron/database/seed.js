const bcrypt = require('bcryptjs');
const { getDB } = require('./db');

function seed() {
  const db = getDB();

  // Check if already seeded
  const existing = db.prepare("SELECT COUNT(*) as c FROM users").get();
  if (existing.c > 0) return;

  console.log('Seeding database...');

  // Insert default roles
  const roles = [
    { name: 'owner', display_name: 'Owner', is_system: 1, permissions: JSON.stringify(['*']) },
    { name: 'admin', display_name: 'Admin', is_system: 1, permissions: JSON.stringify([
      'pos.sale','pos.discount','pos.hold','pos.void','pos.loan_override',
      'products.view','products.create','products.edit','products.delete','products.adjust_stock','products.import','products.export',
      'categories.view','categories.create','categories.edit','categories.delete',
      'customers.view','customers.create','customers.edit','customers.delete',
      'loans.view','loans.create','loans.collect','loans.write_off',
      'suppliers.view','suppliers.create','suppliers.edit',
      'purchases.view','purchases.create','purchases.edit',
      'returns.view','returns.create',
      'reports.sales','reports.profit','reports.stock','reports.customers','reports.loans','reports.expenses','reports.export',
      'expenses.view','expenses.create','expenses.edit','expenses.delete',
      'income.view','income.create','income.edit',
      'inventory.view','inventory.adjust',
      'employees.view','employees.create','employees.edit',
      'roles.view','roles.edit',
      'settings.view','settings.edit',
      'backup.create','backup.restore',
      'audit.view','cash_drawer.manage'
    ]) },
    { name: 'manager', display_name: 'Manager', is_system: 1, permissions: JSON.stringify([
      'pos.sale','pos.discount','pos.hold','pos.void',
      'products.view','products.create','products.edit','products.adjust_stock','products.export',
      'categories.view','categories.create','categories.edit',
      'customers.view','customers.create','customers.edit',
      'loans.view','loans.create','loans.collect',
      'suppliers.view','purchases.view','purchases.create',
      'returns.view','returns.create',
      'reports.sales','reports.profit','reports.stock','reports.export',
      'expenses.view','expenses.create','inventory.view','inventory.adjust',
      'employees.view','settings.view',
      'backup.create','audit.view','cash_drawer.manage'
    ]) },
    { name: 'cashier', display_name: 'Cashier', is_system: 1, permissions: JSON.stringify([
      'pos.sale','pos.hold',
      'products.view','categories.view',
      'customers.view','customers.create','customers.edit',
      'loans.view','loans.create','loans.collect',
      'reports.sales','inventory.view','cash_drawer.manage'
    ]) },
    { name: 'accountant', display_name: 'Accountant', is_system: 1, permissions: JSON.stringify([
      'products.view','customers.view',
      'loans.view','loans.collect',
      'suppliers.view','purchases.view',
      'reports.sales','reports.profit','reports.stock','reports.customers','reports.loans','reports.expenses','reports.export',
      'expenses.view','expenses.create','expenses.edit',
      'income.view','income.create','income.edit',
      'inventory.view','audit.view'
    ]) }
  ];

  const insertRole = db.prepare(`INSERT OR IGNORE INTO roles (name, display_name, permissions, is_system) VALUES (?, ?, ?, ?)`);
  roles.forEach(r => insertRole.run(r.name, r.display_name, r.permissions, r.is_system));

  // Default business settings
  db.prepare(`INSERT OR IGNORE INTO business_settings (id, name, currency, tax_rate) VALUES (1, 'My Store', 'Rs.', 17)`).run();

  // Default admin user (password: admin123)
  const ownerRole = db.prepare("SELECT id FROM roles WHERE name='owner'").get();
  const hash = bcrypt.hashSync('admin123', 10);
  db.prepare(`
    INSERT OR IGNORE INTO users (name, username, password_hash, role_id, joining_date)
    VALUES ('Administrator', 'admin', ?, ?, date('now'))
  `).run(hash, ownerRole.id);

  // Default categories
  const cats = [
    { name: 'Phones', slug: 'phones', color: '#2563EB', icon: 'Smartphone' },
    { name: 'Electronics', slug: 'electronics', color: '#4F46E5', icon: 'Zap' },
    { name: 'Accessories', slug: 'accessories', color: '#06B6D4', icon: 'Headphones' },
    { name: 'Tablets', slug: 'tablets', color: '#10B981', icon: 'Tablet' },
    { name: 'Laptops', slug: 'laptops', color: '#F59E0B', icon: 'Laptop' },
    { name: 'General', slug: 'general', color: '#64748B', icon: 'Package' },
  ];
  const insertCat = db.prepare(`INSERT OR IGNORE INTO categories (name, slug, color, icon) VALUES (?, ?, ?, ?)`);
  cats.forEach(c => insertCat.run(c.name, c.slug, c.color, c.icon));

  console.log('Seed complete. Default credentials: admin / admin123');
}

module.exports = { seed };
