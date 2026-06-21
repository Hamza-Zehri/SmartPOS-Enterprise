const express = require('express');
const { getDB } = require('../database/db');
const { authMiddleware, requirePermission, auditLog } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/', (req, res) => {
  const db = getDB();
  const { search, page=1, limit=50 } = req.query;
  let where = ["deleted_at IS NULL"];
  let params = [];
  if (search) { where.push("(name LIKE ? OR phone LIKE ? OR cnic LIKE ?)"); params.push(`%${search}%`,`%${search}%`,`%${search}%`); }
  const total = db.prepare(`SELECT COUNT(*) as c FROM customers WHERE ${where.join(' AND ')}`).get(...params).c;
  const rows = db.prepare(`SELECT c.*, COALESCE((SELECT SUM(remaining_amount) FROM customer_loans WHERE customer_id=c.id AND status='active'),0) as loan_balance FROM customers c WHERE ${where.join(' AND ')} ORDER BY c.name LIMIT ${limit} OFFSET ${(page-1)*limit}`).all(...params);
  res.json({ success: true, data: rows, pagination: { page:+page, limit:+limit, total } });
});

router.get('/search', (req, res) => {
  const db = getDB();
  const { q, limit = 10 } = req.query;
  if (!q) return res.json({ success: true, data: [] });
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100);
  const rows = db.prepare(`SELECT c.*, COALESCE((SELECT SUM(remaining_amount) FROM customer_loans WHERE customer_id=c.id AND status='active'),0) as loan_balance FROM customers c WHERE (c.name LIKE ? OR c.phone LIKE ? OR c.cnic LIKE ?) AND c.deleted_at IS NULL AND c.is_active=1 ORDER BY c.name LIMIT ?`).all(`%${q}%`,`%${q}%`,`%${q}%`, safeLimit);
  res.json({ success: true, data: rows });
});

router.get('/:id', (req, res) => {
  const db = getDB();
  const c = db.prepare(`SELECT c.*, COALESCE((SELECT SUM(remaining_amount) FROM customer_loans WHERE customer_id=c.id AND status='active'),0) as loan_balance FROM customers c WHERE c.id=? AND c.deleted_at IS NULL`).get(req.params.id);
  if (!c) return res.status(404).json({ success: false, error: 'Not found' });
  const sales = db.prepare(`SELECT * FROM sales WHERE customer_id=? ORDER BY sale_date DESC LIMIT 20`).all(req.params.id);
  const loans = db.prepare(`SELECT cl.*, u.name as created_by_name FROM customer_loans cl JOIN users u ON cl.user_id=u.id WHERE cl.customer_id=? ORDER BY cl.created_at DESC`).all(req.params.id);
  res.json({ success: true, data: { ...c, sales, loans } });
});

router.post('/', requirePermission('customers.create'), (req, res) => {
  const db = getDB();
  const { name, phone, whatsapp, email, address, city, cnic, loan_limit, notes } = req.body;
  if (!name) return res.status(400).json({ success: false, error: 'Name required' });
  const result = db.prepare(`INSERT INTO customers (name,phone,whatsapp,email,address,city,cnic,loan_limit,notes) VALUES (?,?,?,?,?,?,?,?,?)`).run(name, phone||null, whatsapp||null, email||null, address||null, city||null, cnic||null, +(loan_limit||0), notes||null);
  auditLog(db, req.user.id, 'CREATE', 'customer', result.lastInsertRowid, `Customer created: ${name}`);
  const newC = db.prepare(`SELECT * FROM customers WHERE id=?`).get(result.lastInsertRowid);
  res.json({ success: true, data: newC });
});

router.put('/:id', requirePermission('customers.edit'), (req, res) => {
  const db = getDB();
  const old = db.prepare(`SELECT * FROM customers WHERE id=? AND deleted_at IS NULL`).get(req.params.id);
  if (!old) return res.status(404).json({ success: false, error: 'Not found' });
  const { name, phone, whatsapp, email, address, city, cnic, loan_limit, notes, is_active } = req.body;
  db.prepare(`UPDATE customers SET name=?,phone=?,whatsapp=?,email=?,address=?,city=?,cnic=?,loan_limit=?,notes=?,is_active=?,updated_at=datetime('now') WHERE id=?`).run(name||old.name, phone??old.phone, whatsapp??old.whatsapp, email??old.email, address??old.address, city??old.city, cnic??old.cnic, +(loan_limit??old.loan_limit), notes??old.notes, +(is_active??old.is_active), req.params.id);
  auditLog(db, req.user.id, 'UPDATE', 'customer', +req.params.id, `Customer updated: ${name||old.name}`, old, req.body);
  res.json({ success: true, data: db.prepare(`SELECT * FROM customers WHERE id=?`).get(req.params.id) });
});

router.delete('/:id', requirePermission('customers.delete'), (req, res) => {
  const db = getDB();
  const c = db.prepare(`SELECT * FROM customers WHERE id=? AND deleted_at IS NULL`).get(req.params.id);
  if (!c) return res.status(404).json({ success: false, error: 'Not found' });
  const hasLoan = db.prepare(`SELECT COUNT(*) as c FROM customer_loans WHERE customer_id=? AND status='active'`).get(req.params.id).c;
  if (hasLoan) return res.status(400).json({ success: false, error: 'Customer has active loans. Clear loans before deleting.' });
  db.prepare(`UPDATE customers SET deleted_at=datetime('now') WHERE id=?`).run(req.params.id);
  auditLog(db, req.user.id, 'DELETE', 'customer', +req.params.id, `Customer deleted: ${c.name}`);
  res.json({ success: true, message: 'Customer deleted' });
});

module.exports = router;
