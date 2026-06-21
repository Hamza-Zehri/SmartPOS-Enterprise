const express = require('express');
const { getDB } = require('../database/db');
const { authMiddleware, requirePermission, auditLog } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

// ─── Categories ───────────────────────────────────────────────────────────────
router.get('/categories', (req, res) => {
  const db = getDB();
  const rows = db.prepare(`SELECT c.*, COUNT(p.id) as product_count FROM categories c LEFT JOIN products p ON p.category_id=c.id AND p.deleted_at IS NULL WHERE c.deleted_at IS NULL GROUP BY c.id ORDER BY c.sort_order, c.name`).all();
  res.json({ success: true, data: rows });
});
router.post('/categories', requirePermission('categories.create'), (req, res) => {
  const db = getDB();
  const { name, color, icon, parent_id } = req.body;
  if (!name) return res.status(400).json({ success: false, error: 'Name required' });
  const slug = name.toLowerCase().replace(/\s+/g,'-').replace(/[^a-z0-9-]/g,'') + '-' + Date.now();
  const result = db.prepare(`INSERT INTO categories (name,slug,color,icon,parent_id) VALUES (?,?,?,?,?)`).run(name, slug, color||'#2563EB', icon||'Package', parent_id||null);
  auditLog(db, req.user.id, 'CREATE', 'category', result.lastInsertRowid, `Category created: ${name}`);
  res.json({ success: true, data: db.prepare(`SELECT * FROM categories WHERE id=?`).get(result.lastInsertRowid) });
});
router.put('/categories/:id', requirePermission('categories.edit'), (req, res) => {
  const db = getDB();
  const { name, color, icon, sort_order } = req.body;
  const old = db.prepare(`SELECT * FROM categories WHERE id=?`).get(req.params.id);
  if (!old) return res.status(404).json({ success: false, error: 'Not found' });
  db.prepare(`UPDATE categories SET name=?,color=?,icon=?,sort_order=? WHERE id=?`).run(name||old.name, color||old.color, icon||old.icon, sort_order??old.sort_order, req.params.id);
  auditLog(db, req.user.id, 'UPDATE', 'category', +req.params.id, `Category updated: ${name||old.name}`);
  res.json({ success: true, data: db.prepare(`SELECT * FROM categories WHERE id=?`).get(req.params.id) });
});
router.delete('/categories/:id', requirePermission('categories.delete'), (req, res) => {
  const db = getDB();
  const count = db.prepare(`SELECT COUNT(*) as c FROM products WHERE category_id=? AND deleted_at IS NULL`).get(req.params.id).c;
  if (count > 0) return res.status(400).json({ success: false, error: `Cannot delete: ${count} products still use this category` });
  db.prepare(`UPDATE categories SET deleted_at=datetime('now') WHERE id=?`).run(req.params.id);
  res.json({ success: true });
});

// ─── Suppliers ────────────────────────────────────────────────────────────────
router.get('/suppliers', (req, res) => {
  const db = getDB();
  const { search } = req.query;
  let where = ["deleted_at IS NULL"];
  let params = [];
  if (search) { where.push("(name LIKE ? OR contact_person LIKE ? OR phone LIKE ?)"); params.push(`%${search}%`,`%${search}%`,`%${search}%`); }
  const rows = db.prepare(`SELECT * FROM suppliers WHERE ${where.join(' AND ')} ORDER BY name`).all(...params);
  res.json({ success: true, data: rows });
});
router.post('/suppliers', requirePermission('suppliers.create'), (req, res) => {
  const db = getDB();
  const { name, contact_person, phone, whatsapp, email, address, city, ntn, notes } = req.body;
  if (!name) return res.status(400).json({ success: false, error: 'Name required' });
  const result = db.prepare(`INSERT INTO suppliers (name,contact_person,phone,whatsapp,email,address,city,ntn,notes) VALUES (?,?,?,?,?,?,?,?,?)`).run(name, contact_person||null, phone||null, whatsapp||null, email||null, address||null, city||null, ntn||null, notes||null);
  auditLog(db, req.user.id, 'CREATE', 'supplier', result.lastInsertRowid, `Supplier created: ${name}`);
  res.json({ success: true, data: db.prepare(`SELECT * FROM suppliers WHERE id=?`).get(result.lastInsertRowid) });
});
router.put('/suppliers/:id', requirePermission('suppliers.edit'), (req, res) => {
  const db = getDB();
  const old = db.prepare(`SELECT * FROM suppliers WHERE id=?`).get(req.params.id);
  if (!old) return res.status(404).json({ success: false, error: 'Not found' });
  const { name, contact_person, phone, whatsapp, email, address, city, ntn, notes, is_active } = req.body;
  db.prepare(`UPDATE suppliers SET name=?,contact_person=?,phone=?,whatsapp=?,email=?,address=?,city=?,ntn=?,notes=?,is_active=?,updated_at=datetime('now') WHERE id=?`).run(name||old.name,contact_person??old.contact_person,phone??old.phone,whatsapp??old.whatsapp,email??old.email,address??old.address,city??old.city,ntn??old.ntn,notes??old.notes,+(is_active??old.is_active),req.params.id);
  res.json({ success: true, data: db.prepare(`SELECT * FROM suppliers WHERE id=?`).get(req.params.id) });
});

// ─── Purchases ────────────────────────────────────────────────────────────────
router.get('/purchases', (req, res) => {
  const db = getDB();
  const { page=1, limit=50 } = req.query;
  const total = db.prepare(`SELECT COUNT(*) as c FROM purchases`).get().c;
  const rows = db.prepare(`SELECT p.*, s.name as supplier_name FROM purchases p JOIN suppliers s ON p.supplier_id=s.id ORDER BY p.created_at DESC LIMIT ${limit} OFFSET ${(page-1)*limit}`).all();
  res.json({ success: true, data: rows, pagination: { page:+page, limit:+limit, total } });
});
router.get('/purchases/:id', (req, res) => {
  const db = getDB();
  const p = db.prepare(`SELECT p.*, s.name as supplier_name FROM purchases p JOIN suppliers s ON p.supplier_id=s.id WHERE p.id=?`).get(req.params.id);
  if (!p) return res.status(404).json({ success: false, error: 'Not found' });
  const items = db.prepare(`SELECT pi.*, pr.name as product_name, pr.sku FROM purchase_items pi JOIN products pr ON pi.product_id=pr.id WHERE pi.purchase_id=?`).all(req.params.id);
  const payments = db.prepare(`SELECT pp.*, u.name as paid_by FROM purchase_payments pp JOIN users u ON pp.user_id=u.id WHERE pp.purchase_id=? ORDER BY pp.payment_date DESC`).all(req.params.id);
  res.json({ success: true, data: { ...p, items, payments } });
});

router.post('/purchases/:id/payment', requirePermission('purchases.create'), (req, res) => {
  const db = getDB();
  const purchase = db.prepare(`SELECT * FROM purchases WHERE id=?`).get(req.params.id);
  if (!purchase) return res.status(404).json({ success: false, error: 'Purchase not found' });
  if (purchase.due_amount <= 0) return res.status(400).json({ success: false, error: 'Purchase is already fully paid' });
  
  const { amount, payment_method, reference, notes } = req.body;
  if (!amount || +amount <= 0) return res.status(400).json({ success: false, error: 'Valid amount required' });
  if (+amount > purchase.due_amount) return res.status(400).json({ success: false, error: `Amount exceeds outstanding balance of Rs.${purchase.due_amount}` });

  const pay = db.transaction(() => {
    db.prepare(`INSERT INTO purchase_payments (purchase_id, user_id, amount, payment_method, reference, notes, payment_date) VALUES (?, ?, ?, ?, ?, ?, datetime('now'))`)
      .run(purchase.id, req.user.id, +amount, payment_method || 'cash', reference || null, notes || null);
      
    const newPaid = purchase.paid_amount + +amount;
    const newDue = purchase.due_amount - +amount;
    const newStatus = newDue <= 0 ? 'received' : 'partial';
    
    db.prepare(`UPDATE purchases SET paid_amount=?, due_amount=?, status=? WHERE id=?`)
      .run(newPaid, newDue, newStatus, purchase.id);
      
    db.prepare(`UPDATE suppliers SET outstanding_balance=outstanding_balance-? WHERE id=?`)
      .run(+amount, purchase.supplier_id);
      
    return { newPaid, newDue, newStatus };
  });

  const result = pay();
  auditLog(db, req.user.id, 'PURCHASE_PAYMENT', 'purchase', purchase.id, `Purchase payment: Rs.${amount} for purchase order #${purchase.purchase_number}`);
  res.json({ success: true, data: { ...result, purchase_id: purchase.id, amount_paid: +amount } });
});
router.post('/purchases', requirePermission('purchases.create'), (req, res) => {
  const db = getDB();
  const { supplier_id, items, payment_method, paid_amount, notes, reference, purchase_date } = req.body;
  if (!supplier_id || !items?.length) return res.status(400).json({ success: false, error: 'Supplier and items required' });
  const s = db.prepare(`SELECT * FROM business_settings WHERE id=1`).get();
  const num = String(s.po_counter).padStart(5, '0');
  const purchaseNumber = `${s.po_prefix}-${new Date().getFullYear()}-${num}`;
  db.prepare(`UPDATE business_settings SET po_counter=po_counter+1 WHERE id=1`).run();

  let subtotal = 0;
  const processedItems = items.map(item => { subtotal += item.unit_cost * item.qty; return item; });
  const totalAmount = subtotal;
  const paidAmt = +(paid_amount || 0);
  const dueAmt = totalAmount - paidAmt;

  const create = db.transaction(() => {
    const result = db.prepare(`INSERT INTO purchases (purchase_number,supplier_id,user_id,subtotal,total_amount,paid_amount,due_amount,payment_method,reference,notes,purchase_date,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(purchaseNumber, supplier_id, req.user.id, subtotal, totalAmount, paidAmt, dueAmt, payment_method||'cash', reference||null, notes||null, purchase_date||new Date().toISOString().split('T')[0], dueAmt>0?'partial':'received');
    const pid = result.lastInsertRowid;
    for (const item of processedItems) {
      db.prepare(`INSERT INTO purchase_items (purchase_id,product_id,qty,unit_cost,sale_price,line_total) VALUES (?,?,?,?,?,?)`).run(pid, item.product_id, item.qty, item.unit_cost, item.sale_price||null, item.unit_cost*item.qty);
      const p = db.prepare(`SELECT current_stock FROM products WHERE id=?`).get(item.product_id);
      const after = p.current_stock + item.qty;
      db.prepare(`UPDATE products SET current_stock=?, cost_price=?, updated_at=datetime('now') WHERE id=?`).run(after, item.unit_cost, item.product_id);
      if (item.sale_price) db.prepare(`UPDATE products SET sale_price=? WHERE id=?`).run(item.sale_price, item.product_id);
      db.prepare(`INSERT INTO stock_movements (product_id,type,qty_change,qty_before,qty_after,reference_type,reference_id,user_id) VALUES (?,?,?,?,?,?,?,?)`).run(item.product_id,'purchase',item.qty,p.current_stock,after,'purchase',pid,req.user.id);
    }
    if (dueAmt > 0) db.prepare(`UPDATE suppliers SET outstanding_balance=outstanding_balance+?,total_purchases=total_purchases+?,updated_at=datetime('now') WHERE id=?`).run(dueAmt, totalAmount, supplier_id);
    else db.prepare(`UPDATE suppliers SET total_purchases=total_purchases+?,updated_at=datetime('now') WHERE id=?`).run(totalAmount, supplier_id);
    return pid;
  });
  const purchaseId = create();
  auditLog(db, req.user.id, 'CREATE', 'purchase', purchaseId, `Purchase order: ${purchaseNumber} Rs.${totalAmount}`);
  res.json({ success: true, data: { id: purchaseId, purchase_number: purchaseNumber } });
});

// ─── Expenses ─────────────────────────────────────────────────────────────────
router.get('/expenses', (req, res) => {
  const db = getDB();
  const { date_from, date_to } = req.query;
  let where = ["1=1"];
  let params = [];
  if (date_from) { where.push("date(expense_date)>=?"); params.push(date_from); }
  if (date_to) { where.push("date(expense_date)<=?"); params.push(date_to); }
  const rows = db.prepare(`SELECT e.*, u.name as entered_by FROM expenses e LEFT JOIN users u ON e.user_id=u.id WHERE ${where.join(' AND ')} ORDER BY expense_date DESC`).all(...params);
  res.json({ success: true, data: rows });
});
router.post('/expenses', requirePermission('expenses.create'), (req, res) => {
  const db = getDB();
  const { title, category, amount, payment_method, reference, notes, expense_date } = req.body;
  if (!title || !amount) return res.status(400).json({ success: false, error: 'Title and amount required' });
  const result = db.prepare(`INSERT INTO expenses (title,category,amount,payment_method,reference,user_id,notes,expense_date) VALUES (?,?,?,?,?,?,?,?)`).run(title, category||'other', +amount, payment_method||'cash', reference||null, req.user.id, notes||null, expense_date||new Date().toISOString().split('T')[0]);
  auditLog(db, req.user.id, 'CREATE', 'expense', result.lastInsertRowid, `Expense added: ${title} Rs.${amount}`);
  res.json({ success: true, data: db.prepare(`SELECT * FROM expenses WHERE id=?`).get(result.lastInsertRowid) });
});
router.put('/expenses/:id', requirePermission('expenses.edit'), (req, res) => {
  const db = getDB();
  const old = db.prepare(`SELECT * FROM expenses WHERE id=?`).get(req.params.id);
  if (!old) return res.status(404).json({ success: false, error: 'Not found' });
  const { title, category, amount, payment_method, notes, expense_date } = req.body;
  db.prepare(`UPDATE expenses SET title=?,category=?,amount=?,payment_method=?,notes=?,expense_date=? WHERE id=?`).run(title||old.title, category||old.category, +(amount??old.amount), payment_method||old.payment_method, notes??old.notes, expense_date||old.expense_date, req.params.id);
  res.json({ success: true, data: db.prepare(`SELECT * FROM expenses WHERE id=?`).get(req.params.id) });
});
router.delete('/expenses/:id', requirePermission('expenses.delete'), (req, res) => {
  const db = getDB();
  db.prepare(`DELETE FROM expenses WHERE id=?`).run(req.params.id);
  res.json({ success: true });
});

// ─── Income ───────────────────────────────────────────────────────────────────
router.get('/income', (req, res) => {
  const db = getDB();
  const rows = db.prepare(`SELECT i.*, u.name as entered_by FROM income i LEFT JOIN users u ON i.user_id=u.id ORDER BY income_date DESC`).all();
  res.json({ success: true, data: rows });
});
router.post('/income', requirePermission('income.create'), (req, res) => {
  const db = getDB();
  const { title, category, amount, payment_method, notes, income_date } = req.body;
  if (!title || !amount) return res.status(400).json({ success: false, error: 'Title and amount required' });
  const result = db.prepare(`INSERT INTO income (title,category,amount,payment_method,user_id,notes,income_date) VALUES (?,?,?,?,?,?,?)`).run(title, category||'other', +amount, payment_method||'cash', req.user.id, notes||null, income_date||new Date().toISOString().split('T')[0]);
  res.json({ success: true, data: db.prepare(`SELECT * FROM income WHERE id=?`).get(result.lastInsertRowid) });
});
router.delete('/income/:id', (req, res) => {
  const db = getDB();
  db.prepare(`DELETE FROM income WHERE id=?`).run(req.params.id);
  res.json({ success: true });
});

// ─── Audit Logs ───────────────────────────────────────────────────────────────
router.get('/audit-logs', requirePermission('audit.view'), (req, res) => {
  const db = getDB();
  const { user_id, action, entity_type, page=1, limit=50 } = req.query;
  let where = ["1=1"];
  let params = [];
  if (user_id) { where.push("al.user_id=?"); params.push(user_id); }
  if (action) { where.push("al.action=?"); params.push(action); }
  if (entity_type) { where.push("al.entity_type=?"); params.push(entity_type); }
  const total = db.prepare(`SELECT COUNT(*) as c FROM audit_logs al WHERE ${where.join(' AND ')}`).get(...params).c;
  const rows = db.prepare(`SELECT al.*, u.name as user_name, u.username FROM audit_logs al LEFT JOIN users u ON al.user_id=u.id WHERE ${where.join(' AND ')} ORDER BY al.created_at DESC LIMIT ${limit} OFFSET ${(page-1)*limit}`).all(...params);
  res.json({ success: true, data: rows, pagination: { page:+page, limit:+limit, total } });
});

// ─── Settings ─────────────────────────────────────────────────────────────────
router.get('/settings', (req, res) => {
  const db = getDB();
  const s = db.prepare(`SELECT * FROM business_settings WHERE id=1`).get();
  res.json({ success: true, data: s });
});
router.put('/settings', (req, res, next) => {
  // Allow settings update without settings.edit permission ONLY during setup (when settings name is default 'My Store')
  const db = getDB();
  const s = db.prepare(`SELECT name FROM business_settings WHERE id=1`).get();
  if (s && s.name === 'My Store') return next();
  return requirePermission('settings.edit')(req, res, next);
}, (req, res) => {
  const db = getDB();
  const updates = req.body;
  const fields = Object.keys(updates).filter(k => !['id','created_at'].includes(k));
  if (!fields.length) return res.status(400).json({ success: false, error: 'No fields to update' });
  const setClause = fields.map(f => `${f}=?`).join(', ');
  db.prepare(`UPDATE business_settings SET ${setClause}, updated_at=datetime('now') WHERE id=1`).run(...fields.map(f => updates[f]));
  auditLog(db, req.user ? req.user.id : 1, 'UPDATE', 'settings', 1, 'Business settings updated');
  res.json({ success: true, data: db.prepare(`SELECT * FROM business_settings WHERE id=1`).get() });
});

// ─── Users/Employees ──────────────────────────────────────────────────────────
const bcrypt = require('bcryptjs');
router.get('/users', requirePermission('employees.view'), (req, res) => {
  const db = getDB();
  const rows = db.prepare(`SELECT u.id,u.name,u.username,u.phone,u.email,u.is_active,u.joining_date,u.last_login,u.salary,u.cnic,r.name as role_name,r.display_name as role_display FROM users u JOIN roles r ON u.role_id=r.id WHERE u.deleted_at IS NULL ORDER BY u.name`).all();
  res.json({ success: true, data: rows });
});
router.post('/users', requirePermission('employees.create'), (req, res) => {
  const db = getDB();
  const { name, username, password, role_id, phone, email, address, cnic, salary, joining_date, pin } = req.body;
  if (!name || !username || !password || !role_id) return res.status(400).json({ success: false, error: 'Name, username, password and role required' });
  const existing = db.prepare(`SELECT id FROM users WHERE username=?`).get(username);
  if (existing) return res.status(400).json({ success: false, error: 'Username already taken' });
  const hash = bcrypt.hashSync(password, 10);
  const pinHash = pin ? bcrypt.hashSync(pin, 10) : null;
  const result = db.prepare(`INSERT INTO users (name,username,password_hash,role_id,phone,email,address,cnic,salary,joining_date,pin_hash) VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(name, username, hash, role_id, phone||null, email||null, address||null, cnic||null, +(salary||0), joining_date||new Date().toISOString().split('T')[0], pinHash);
  auditLog(db, req.user.id, 'CREATE', 'user', result.lastInsertRowid, `Employee created: ${name}`);
  res.json({ success: true, data: { id: result.lastInsertRowid, name, username } });
});
router.put('/users/:id', (req, res, next) => {
  const db = getDB();
  const s = db.prepare(`SELECT name FROM business_settings WHERE id=1`).get();
  if (s && s.name === 'My Store') return next();
  return requirePermission('employees.edit')(req, res, next);
}, (req, res) => {
  const db = getDB();
  const old = db.prepare(`SELECT * FROM users WHERE id=? AND deleted_at IS NULL`).get(req.params.id);
  if (!old) return res.status(404).json({ success: false, error: 'Not found' });
  const { name, phone, email, address, cnic, salary, is_active, role_id, password, pin } = req.body;
  let hash = old.password_hash;
  if (password) hash = bcrypt.hashSync(password, 10);
  let pinHash = old.pin_hash;
  if (pin) pinHash = bcrypt.hashSync(pin, 10);
  db.prepare(`UPDATE users SET name=?,phone=?,email=?,address=?,cnic=?,salary=?,is_active=?,role_id=?,password_hash=?,pin_hash=?,updated_at=datetime('now') WHERE id=?`).run(name||old.name,phone??old.phone,email??old.email,address??old.address,cnic??old.cnic,+(salary??old.salary),+(is_active??old.is_active),role_id||old.role_id,hash,pinHash,req.params.id);
  auditLog(db, req.user ? req.user.id : 1, 'UPDATE', 'user', +req.params.id, `Employee updated: ${name||old.name}`);
  res.json({ success: true });
});
router.delete('/users/:id', requirePermission('employees.edit'), (req, res) => {
  const db = getDB();
  if (+req.params.id === req.user.id) return res.status(400).json({ success: false, error: 'Cannot delete your own account' });
  db.prepare(`UPDATE users SET deleted_at=datetime('now'), is_active=0 WHERE id=?`).run(req.params.id);
  res.json({ success: true });
});

// ─── Roles ────────────────────────────────────────────────────────────────────
router.get('/roles', (req, res) => {
  const db = getDB();
  const rows = db.prepare(`SELECT * FROM roles ORDER BY id`).all();
  res.json({ success: true, data: rows.map(r => ({ ...r, permissions: JSON.parse(r.permissions || '[]') })) });
});
router.put('/roles/:id', requirePermission('roles.edit'), (req, res) => {
  const db = getDB();
  const role = db.prepare(`SELECT * FROM roles WHERE id=?`).get(req.params.id);
  if (!role) return res.status(404).json({ success: false, error: 'Not found' });
  if (role.name === 'owner') return res.status(400).json({ success: false, error: 'Cannot modify owner role' });
  const { permissions, display_name } = req.body;
  db.prepare(`UPDATE roles SET permissions=?, display_name=? WHERE id=?`).run(JSON.stringify(permissions || []), display_name || role.display_name, req.params.id);
  res.json({ success: true });
});

// ─── Returns ──────────────────────────────────────────────────────────────────
router.get('/returns', requirePermission('returns.view'), (req, res) => {
  const db = getDB();
  const rows = db.prepare(`SELECT r.*, c.name as customer_name, u.name as processed_by FROM returns r LEFT JOIN customers c ON r.customer_id=c.id JOIN users u ON r.user_id=u.id ORDER BY r.return_date DESC LIMIT 100`).all();
  res.json({ success: true, data: rows });
});
router.post('/returns', requirePermission('returns.create'), (req, res) => {
  const db = getDB();
  const { sale_id, items, type, reason, notes, refund_method } = req.body;
  if (!sale_id || !items?.length) return res.status(400).json({ success: false, error: 'Sale and items required' });
  const sale = db.prepare(`SELECT * FROM sales WHERE id=? AND status NOT IN ('returned','voided')`).get(sale_id);
  if (!sale) return res.status(404).json({ success: false, error: 'Sale not found or already returned' });
  const s = db.prepare(`SELECT return_prefix,return_counter FROM business_settings WHERE id=1`).get();
  const returnNumber = `${s.return_prefix}-${new Date().getFullYear()}-${String(s.return_counter).padStart(5,'0')}`;
  db.prepare(`UPDATE business_settings SET return_counter=return_counter+1 WHERE id=1`).run();
  let totalReturn = 0;
  const ret = db.transaction(() => {
    const result = db.prepare(`INSERT INTO returns (return_number,sale_id,customer_id,user_id,type,reason,notes,refund_method,return_date) VALUES (?,?,?,?,?,?,?,?,datetime('now'))`).run(returnNumber,sale_id,sale.customer_id,req.user.id,type||'return',reason||null,notes||null,refund_method||null);
    const retId = result.lastInsertRowid;
    for (const item of items) {
      const si = db.prepare(`SELECT * FROM sale_items WHERE id=? AND sale_id=?`).get(item.sale_item_id, sale_id);
      if (!si) continue;
      const lineTotal = si.unit_price * item.qty;
      totalReturn += lineTotal;
      db.prepare(`INSERT INTO return_items (return_id,sale_item_id,product_id,qty,unit_price,line_total) VALUES (?,?,?,?,?,?)`).run(retId,si.id,si.product_id,item.qty,si.unit_price,lineTotal);
      if (type !== 'exchange') {
        const p = db.prepare(`SELECT current_stock FROM products WHERE id=?`).get(si.product_id);
        const after = p.current_stock + item.qty;
        db.prepare(`UPDATE products SET current_stock=? WHERE id=?`).run(after, si.product_id);
        db.prepare(`INSERT INTO stock_movements (product_id,type,qty_change,qty_before,qty_after,reference_type,reference_id,user_id) VALUES (?,?,?,?,?,?,?,?)`).run(si.product_id,'return',item.qty,p.current_stock,after,'return',retId,req.user.id);
      }
    }
    db.prepare(`UPDATE returns SET total_amount=? WHERE id=?`).run(totalReturn, retId);
    db.prepare(`UPDATE sales SET status=? WHERE id=?`).run(items.length >= db.prepare(`SELECT COUNT(*) as c FROM sale_items WHERE sale_id=?`).get(sale_id).c ? 'returned' : 'partial_return', sale_id);
    return retId;
  });
  const retId = ret();
  auditLog(db, req.user.id, 'CREATE', 'return', retId, `Return processed: ${returnNumber} Rs.${totalReturn}`);
  res.json({ success: true, data: { id: retId, return_number: returnNumber, total_amount: totalReturn } });
});

// ─── Held Invoices ────────────────────────────────────────────────────────────
router.get('/held-invoices', (req, res) => {
  const db = getDB();
  const rows = db.prepare(`SELECT h.*, c.name as customer_name FROM held_invoices h LEFT JOIN customers c ON h.customer_id=c.id WHERE h.user_id=? ORDER BY h.created_at DESC`).all(req.user.id);
  res.json({ success: true, data: rows });
});
router.post('/held-invoices', (req, res) => {
  const db = getDB();
  const { label, customer_id, cart_data } = req.body;
  const ref = 'HOLD-' + Date.now();
  db.prepare(`INSERT INTO held_invoices (ref,label,customer_id,cart_data,user_id) VALUES (?,?,?,?,?)`).run(ref, label||null, customer_id||null, JSON.stringify(cart_data), req.user.id);
  res.json({ success: true, data: { ref } });
});
router.delete('/held-invoices/:ref', (req, res) => {
  const db = getDB();
  db.prepare(`DELETE FROM held_invoices WHERE ref=? AND user_id=?`).run(req.params.ref, req.user.id);
  res.json({ success: true });
});

// ─── Dashboard ────────────────────────────────────────────────────────────────
router.get('/dashboard', (req, res) => {
  const db = getDB();
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now()-86400000).toISOString().split('T')[0];
  const monthStart = new Date(new Date().setDate(1)).toISOString().split('T')[0];
  const lastMonthStart = new Date(new Date().getFullYear(), new Date().getMonth()-1, 1).toISOString().split('T')[0];
  const lastMonthEnd = new Date(new Date().getFullYear(), new Date().getMonth(), 0).toISOString().split('T')[0];

  const todaySales = db.prepare(`SELECT COALESCE(SUM(total_amount),0) as total, COUNT(*) as count FROM sales WHERE date(sale_date)=? AND status NOT IN ('voided','returned')`).get(today);
  const yesterdaySales = db.prepare(`SELECT COALESCE(SUM(total_amount),0) as total FROM sales WHERE date(sale_date)=? AND status NOT IN ('voided','returned')`).get(yesterday);
  const monthSales = db.prepare(`SELECT COALESCE(SUM(total_amount),0) as total FROM sales WHERE date(sale_date)>=? AND status NOT IN ('voided','returned')`).get(monthStart);
  const lastMonthSales = db.prepare(`SELECT COALESCE(SUM(total_amount),0) as total FROM sales WHERE date(sale_date) BETWEEN ? AND ? AND status NOT IN ('voided','returned')`).get(lastMonthStart, lastMonthEnd);
  const profit = db.prepare(`SELECT COALESCE(SUM(si.line_total - si.qty*si.cost_price),0) as gross FROM sale_items si JOIN sales s ON si.sale_id=s.id WHERE date(s.sale_date)>=? AND s.status NOT IN ('voided','returned')`).get(monthStart);
  const stockValue = db.prepare(`SELECT COALESCE(SUM(current_stock*cost_price),0) as total FROM products WHERE deleted_at IS NULL`).get();
  const loans = db.prepare(`SELECT COALESCE(SUM(remaining_amount),0) as total, COUNT(DISTINCT customer_id) as customers FROM customer_loans WHERE status IN ('active','overdue')`).get();
  const customers = db.prepare(`SELECT COUNT(*) as total, COUNT(CASE WHEN created_at>=date('now','-30 days') THEN 1 END) as new_month FROM customers WHERE deleted_at IS NULL AND is_active=1`).get();
  const lowStock = db.prepare(`SELECT COUNT(*) as c FROM products WHERE current_stock<=min_stock AND current_stock>0 AND deleted_at IS NULL`).get().c;
  const outOfStock = db.prepare(`SELECT COUNT(*) as c FROM products WHERE current_stock=0 AND deleted_at IS NULL`).get().c;

  const annualData = [];
  for (let m = 0; m < 12; m++) {
    const mStart = new Date(new Date().getFullYear(), m, 1).toISOString().split('T')[0];
    const mEnd = new Date(new Date().getFullYear(), m+1, 0).toISOString().split('T')[0];
    const mSales = db.prepare(`SELECT COALESCE(SUM(total_amount),0) as sales FROM sales WHERE date(sale_date) BETWEEN ? AND ? AND status NOT IN ('voided','returned')`).get(mStart, mEnd);
    const mProfit = db.prepare(`SELECT COALESCE(SUM(si.line_total-si.qty*si.cost_price),0) as profit FROM sale_items si JOIN sales s ON si.sale_id=s.id WHERE date(s.sale_date) BETWEEN ? AND ? AND s.status NOT IN ('voided','returned')`).get(mStart, mEnd);
    annualData.push({ month: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m], sales: mSales.sales, profit: mProfit.profit });
  }

  const recentSales = db.prepare(`SELECT s.*, c.name as customer_name FROM sales s LEFT JOIN customers c ON s.customer_id=c.id ORDER BY s.sale_date DESC LIMIT 10`).all();
  const lowStockProducts = db.prepare(`SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id=c.id WHERE p.current_stock<=p.min_stock AND p.deleted_at IS NULL ORDER BY p.current_stock ASC LIMIT 10`).all();

  res.json({ success: true, data: {
    kpis: { todaySales: todaySales.total, todayCount: todaySales.count, yesterdaySales: yesterdaySales.total, monthSales: monthSales.total, lastMonthSales: lastMonthSales.total, grossProfit: profit.gross, stockValue: stockValue.total, totalOutstandingLoans: loans.total, loanCustomers: loans.customers, totalCustomers: customers.total, newCustomersMonth: customers.new_month, lowStock, outOfStock },
    annualData, recentSales, lowStockProducts
  }});
});

module.exports = router;
