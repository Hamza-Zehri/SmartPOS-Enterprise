const express = require('express');
const path = require('path');
const { getDB } = require('../database/db');
const { authMiddleware, requirePermission, auditLog } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

// List products
router.get('/', (req, res) => {
  const db = getDB();
  const { search, category, status, page = 1, limit = 100 } = req.query;
  let where = ["p.deleted_at IS NULL"];
  let params = [];

  if (search) { where.push("(p.name LIKE ? OR p.sku LIKE ? OR p.barcode LIKE ?)"); params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
  if (category) { where.push("p.category_id=?"); params.push(category); }
  if (status === 'low') { where.push("p.current_stock <= p.min_stock AND p.current_stock > 0"); }
  if (status === 'out') { where.push("p.current_stock = 0"); }
  if (status === 'active') { where.push("p.is_active=1"); }

  const sql = `SELECT p.*, c.name as category_name, c.color as category_color FROM products p LEFT JOIN categories c ON p.category_id=c.id WHERE ${where.join(' AND ')} ORDER BY p.name LIMIT ${limit} OFFSET ${(page-1)*limit}`;
  const total = db.prepare(`SELECT COUNT(*) as c FROM products p WHERE ${where.join(' AND ')}`).get(...params).c;
  const rows = db.prepare(sql).all(...params);
  res.json({ success: true, data: rows, pagination: { page: +page, limit: +limit, total } });
});

// Barcode lookup
router.get('/barcode/:code', (req, res) => {
  const db = getDB();
  const p = db.prepare(`SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id=c.id WHERE (p.barcode=? OR p.sku=?) AND p.deleted_at IS NULL AND p.is_active=1`).get(req.params.code, req.params.code);
  if (!p) return res.status(404).json({ success: false, error: 'Product not found' });
  res.json({ success: true, data: p });
});

// Low stock
router.get('/low-stock', (req, res) => {
  const db = getDB();
  const rows = db.prepare(`SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id=c.id WHERE p.current_stock <= p.min_stock AND p.deleted_at IS NULL ORDER BY p.current_stock ASC`).all();
  res.json({ success: true, data: rows });
});

// Single product
router.get('/:id', (req, res) => {
  const db = getDB();
  const p = db.prepare(`SELECT p.*, c.name as category_name, c.color as category_color FROM products p LEFT JOIN categories c ON p.category_id=c.id WHERE p.id=? AND p.deleted_at IS NULL`).get(req.params.id);
  if (!p) return res.status(404).json({ success: false, error: 'Not found' });
  const variants = db.prepare(`SELECT * FROM product_variants WHERE product_id=? AND is_active=1`).all(req.params.id);
  res.json({ success: true, data: { ...p, variants } });
});

// Create product
router.post('/', requirePermission('products.create'), (req, res) => {
  const db = getDB();
  const { name, sku, barcode, category_id, description, sale_price, price_editable, cost_price, tax_rate, unit, min_stock, current_stock, has_variants, warranty_months, supplier_id, image_path } = req.body;
  if (!name || !sku || sale_price === undefined) return res.status(400).json({ success: false, error: 'Name, SKU and sale price required' });
  if (price_editable !== undefined && ![0, 1, '0', '1'].includes(price_editable)) return res.status(400).json({ success: false, error: 'price_editable must be 1 or 0' });

  const existing = db.prepare(`SELECT id FROM products WHERE (sku=? OR (barcode=? AND barcode IS NOT NULL)) AND deleted_at IS NULL`).get(sku, barcode || null);
  if (existing) return res.status(400).json({ success: false, error: 'SKU or barcode already exists' });

  const stmt = db.prepare(`INSERT INTO products (name,sku,barcode,category_id,description,sale_price,price_editable,cost_price,tax_rate,unit,min_stock,current_stock,has_variants,warranty_months,supplier_id,image_path) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const result = stmt.run(name, sku, barcode||null, category_id||null, description||null, +sale_price, +(price_editable||0), +(cost_price||0), +(tax_rate||0), unit||'Pcs', +(min_stock||5), +(current_stock||0), +(has_variants||0), +(warranty_months||0), supplier_id||null, image_path||null);
  
  if (current_stock > 0) {
    db.prepare(`INSERT INTO stock_movements (product_id,type,qty_change,qty_before,qty_after,user_id,notes) VALUES (?,?,?,?,?,?,?)`).run(result.lastInsertRowid,'opening',+current_stock,0,+current_stock,req.user.id,'Opening stock');
  }
  auditLog(db, req.user.id, 'CREATE', 'product', result.lastInsertRowid, `Product created: ${name}`);
  const newProduct = db.prepare(`SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id=c.id WHERE p.id=?`).get(result.lastInsertRowid);
  res.json({ success: true, data: newProduct });
});

// Update product
router.put('/:id', requirePermission('products.edit'), (req, res) => {
  const db = getDB();
  const old = db.prepare(`SELECT * FROM products WHERE id=? AND deleted_at IS NULL`).get(req.params.id);
  if (!old) return res.status(404).json({ success: false, error: 'Not found' });
  const { name, sku, barcode, category_id, description, sale_price, price_editable, cost_price, tax_rate, unit, min_stock, has_variants, warranty_months, supplier_id, is_active, image_path } = req.body;
  if (price_editable !== undefined && ![0, 1, '0', '1'].includes(price_editable)) return res.status(400).json({ success: false, error: 'price_editable must be 1 or 0' });
  db.prepare(`UPDATE products SET name=?,sku=?,barcode=?,category_id=?,description=?,sale_price=?,price_editable=?,cost_price=?,tax_rate=?,unit=?,min_stock=?,has_variants=?,warranty_months=?,supplier_id=?,is_active=?,image_path=?,updated_at=datetime('now') WHERE id=?`)
    .run(name||old.name, sku||old.sku, barcode||old.barcode, category_id??old.category_id, description??old.description, +(sale_price??old.sale_price), +(price_editable??old.price_editable??0), +(cost_price??old.cost_price), +(tax_rate??old.tax_rate), unit||old.unit, +(min_stock??old.min_stock), +(has_variants??old.has_variants), +(warranty_months??old.warranty_months), supplier_id??old.supplier_id, +(is_active??old.is_active), image_path!==undefined?image_path:old.image_path, req.params.id);
  auditLog(db, req.user.id, 'UPDATE', 'product', +req.params.id, `Product updated: ${name||old.name}`, old, req.body);
  const updated = db.prepare(`SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id=c.id WHERE p.id=?`).get(req.params.id);
  res.json({ success: true, data: updated });
});

// Stock adjustment
router.post('/stock-adjust', requirePermission('products.adjust_stock'), (req, res) => {
  const db = getDB();
  const { product_id, type, qty, reason, notes } = req.body;
  if (!product_id || !type || qty === undefined) return res.status(400).json({ success: false, error: 'product_id, type and qty required' });
  const p = db.prepare(`SELECT * FROM products WHERE id=? AND deleted_at IS NULL`).get(product_id);
  if (!p) return res.status(404).json({ success: false, error: 'Product not found' });
  const before = p.current_stock;
  let after;
  if (type === 'add') after = before + +qty;
  else if (type === 'remove') after = Math.max(0, before - +qty);
  else after = +qty;
  db.prepare(`UPDATE products SET current_stock=?, updated_at=datetime('now') WHERE id=?`).run(after, product_id);
  db.prepare(`INSERT INTO stock_movements (product_id,type,qty_change,qty_before,qty_after,user_id,notes) VALUES (?,?,?,?,?,?,?)`).run(product_id,'adjustment',after-before,before,after,req.user.id,`${reason||'adjustment'}${notes?': '+notes:''}`);
  auditLog(db, req.user.id, 'STOCK_ADJUST', 'product', +product_id, `Stock adjusted: ${p.name} from ${before} to ${after}`);
  res.json({ success: true, data: { before, after, product_id } });
});

// Delete (soft)
router.delete('/:id', requirePermission('products.delete'), (req, res) => {
  const db = getDB();
  const p = db.prepare(`SELECT * FROM products WHERE id=? AND deleted_at IS NULL`).get(req.params.id);
  if (!p) return res.status(404).json({ success: false, error: 'Not found' });
  db.prepare(`UPDATE products SET deleted_at=datetime('now'), is_active=0 WHERE id=?`).run(req.params.id);
  auditLog(db, req.user.id, 'DELETE', 'product', +req.params.id, `Product deleted: ${p.name}`);
  res.json({ success: true, message: 'Product deleted' });
});

// Stock movements for a product
router.get('/:id/movements', (req, res) => {
  const db = getDB();
  const rows = db.prepare(`SELECT sm.*, u.name as user_name FROM stock_movements sm LEFT JOIN users u ON sm.user_id=u.id WHERE sm.product_id=? ORDER BY sm.created_at DESC LIMIT 50`).all(req.params.id);
  res.json({ success: true, data: rows });
});

module.exports = router;
