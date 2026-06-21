const express = require('express');
const { getDB } = require('../database/db');
const { authMiddleware, requirePermission, auditLog } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

function nextInvoiceNumber(db) {
  const s = db.prepare(`SELECT invoice_prefix, invoice_counter FROM business_settings WHERE id=1`).get();
  const num = String(s.invoice_counter).padStart(5, '0');
  db.prepare(`UPDATE business_settings SET invoice_counter=invoice_counter+1 WHERE id=1`).run();
  return `${s.invoice_prefix}-${new Date().getFullYear()}-${num}`;
}

// Create sale
router.post('/', requirePermission('pos.sale'), (req, res) => {
  const db = getDB();
  const { customer_id, walkin_customer_name, items, payment_method, payment_reference, discount_pct, discount_amount, notes, due_date, paid_amount } = req.body;

  if (!items || !items.length) return res.status(400).json({ success: false, error: 'No items in sale' });
  if (!payment_method) return res.status(400).json({ success: false, error: 'Payment method required' });

  // Verify all products exist and have stock
  for (const item of items) {
    const p = db.prepare(`SELECT * FROM products WHERE id=? AND deleted_at IS NULL AND is_active=1`).get(item.product_id);
    if (!p) return res.status(400).json({ success: false, error: `Product ${item.product_id} not found` });
    if (p.current_stock < item.qty) return res.status(400).json({ success: false, error: `Insufficient stock for ${p.name}. Available: ${p.current_stock}` });
  }

  const invoiceNumber = nextInvoiceNumber(db);

  // Calculate totals
  let subtotal = 0;
  const processedItems = items.map(item => {
    const p = db.prepare(`SELECT * FROM products WHERE id=?`).get(item.product_id);
    const unitPrice = item.unit_price || p.sale_price;
    const lineDisc = Math.round(unitPrice * item.qty * ((item.discount_pct||0)/100));
    const taxableAmt = unitPrice * item.qty - lineDisc;
    const taxAmt = Math.round(taxableAmt * ((item.tax_rate !== undefined ? item.tax_rate : p.tax_rate)/100));
    const lineTotal = taxableAmt + taxAmt;
    subtotal += unitPrice * item.qty;
    return { ...item, p, unitPrice, cost_price: p.cost_price, tax_rate: item.tax_rate !== undefined ? item.tax_rate : p.tax_rate, lineDisc, taxAmt, lineTotal };
  });

  const discAmt = discount_amount || Math.round(subtotal * ((discount_pct||0)/100));
  const taxAmt = processedItems.reduce((s, i) => s + i.taxAmt, 0);
  const totalAmount = subtotal - discAmt + taxAmt;
  const paidAmt = payment_method === 'loan' ? 0 : (paid_amount !== undefined ? +paid_amount : totalAmount);
  const dueAmt = totalAmount - paidAmt;
  const isLoan = payment_method === 'loan' ? 1 : (dueAmt > 0 ? 1 : 0);

  // If loan, check customer and credit limit
  if (payment_method === 'loan') {
    if (!customer_id) return res.status(400).json({ success: false, error: 'Customer required for loan sales' });
    const cust = db.prepare(`SELECT * FROM customers WHERE id=? AND deleted_at IS NULL`).get(customer_id);
    if (!cust) return res.status(400).json({ success: false, error: 'Customer not found' });
    const outstanding = db.prepare(`SELECT COALESCE(SUM(remaining_amount),0) as total FROM customer_loans WHERE customer_id=? AND status='active'`).get(customer_id).total;
    if (cust.loan_limit > 0 && (outstanding + totalAmount) > cust.loan_limit) {
      return res.status(400).json({ success: false, error: `Credit limit exceeded. Limit: Rs.${cust.loan_limit.toLocaleString()}, Outstanding: Rs.${outstanding.toLocaleString()}` });
    }
  }

  const createSale = db.transaction(() => {
    const saleResult = db.prepare(`INSERT INTO sales (invoice_number,customer_id,walkin_customer_name,user_id,subtotal,discount_amount,discount_pct,tax_amount,total_amount,paid_amount,due_amount,payment_method,payment_reference,notes,is_loan,sale_date) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'))`).run(
      invoiceNumber, customer_id||null, walkin_customer_name||null, req.user.id, subtotal, discAmt, discount_pct||0, taxAmt, totalAmount, paidAmt, dueAmt, payment_method, payment_reference||null, notes||null, isLoan
    );
    const saleId = saleResult.lastInsertRowid;

    // Insert items and update stock
    for (const item of processedItems) {
      db.prepare(`INSERT INTO sale_items (sale_id,product_id,variant_id,product_name,sku,qty,unit_price,cost_price,discount_pct,discount_amount,tax_rate,tax_amount,line_total) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        saleId, item.product_id, item.variant_id||null, item.p.name, item.p.sku, item.qty, item.unitPrice, item.cost_price, item.discount_pct||0, item.lineDisc, item.tax_rate, item.taxAmt, item.lineTotal
      );
      const before = item.p.current_stock;
      const after = before - item.qty;
      db.prepare(`UPDATE products SET current_stock=?, updated_at=datetime('now') WHERE id=?`).run(after, item.product_id);
      db.prepare(`INSERT INTO stock_movements (product_id,type,qty_change,qty_before,qty_after,reference_type,reference_id,user_id) VALUES (?,?,?,?,?,?,?,?)`).run(item.product_id,'sale',-item.qty,before,after,'sale',saleId,req.user.id);
    }

    // Create loan if needed
    if (isLoan && dueAmt > 0) {
      db.prepare(`INSERT INTO customer_loans (customer_id,sale_id,user_id,principal_amount,paid_amount,remaining_amount,notes,due_date) VALUES (?,?,?,?,?,?,?,?)`).run(
        customer_id, saleId, req.user.id, totalAmount, paidAmt, dueAmt, `Loan from invoice ${invoiceNumber}`, due_date||null
      );
    }

    // Update customer total purchases
    if (customer_id) {
      db.prepare(`UPDATE customers SET total_purchases=total_purchases+?, loyalty_points=loyalty_points+?, updated_at=datetime('now') WHERE id=?`).run(totalAmount, Math.floor(totalAmount/100), customer_id);
    }

    return saleId;
  });

  const saleId = createSale();
  auditLog(db, req.user.id, 'CREATE', 'sale', saleId, `Sale created: ${invoiceNumber} Rs.${totalAmount}`);

  const sale = db.prepare(`SELECT s.*, COALESCE(c.name, s.walkin_customer_name) as customer_name, c.phone as customer_phone, u.name as cashier_name FROM sales s LEFT JOIN customers c ON s.customer_id=c.id JOIN users u ON s.user_id=u.id WHERE s.id=?`).get(saleId);
  const saleItems = db.prepare(`SELECT * FROM sale_items WHERE sale_id=?`).all(saleId);
  res.json({ success: true, data: { ...sale, items: saleItems } });
});

// List sales
router.get('/', (req, res) => {
  const db = getDB();
  const { search, date_from, date_to, customer_id, payment_method, status, page=1, limit=50 } = req.query;
  let where = ["1=1"];
  let params = [];

  if (search) { where.push("(s.invoice_number LIKE ? OR c.name LIKE ? OR s.walkin_customer_name LIKE ? OR c.phone LIKE ?)"); params.push(`%${search}%`,`%${search}%`,`%${search}%`,`%${search}%`); }
  if (date_from) { where.push("date(s.sale_date)>=?"); params.push(date_from); }
  if (date_to) { where.push("date(s.sale_date)<=?"); params.push(date_to); }
  if (customer_id) { where.push("s.customer_id=?"); params.push(customer_id); }
  if (payment_method) { where.push("s.payment_method=?"); params.push(payment_method); }
  if (status) { where.push("s.status=?"); params.push(status); }

  const total = db.prepare(`SELECT COUNT(*) as c FROM sales s LEFT JOIN customers c ON s.customer_id=c.id WHERE ${where.join(' AND ')}`).get(...params).c;
  const rows = db.prepare(`SELECT s.*, COALESCE(c.name, s.walkin_customer_name) as customer_name, u.name as cashier_name FROM sales s LEFT JOIN customers c ON s.customer_id=c.id JOIN users u ON s.user_id=u.id WHERE ${where.join(' AND ')} ORDER BY s.sale_date DESC LIMIT ${limit} OFFSET ${(page-1)*limit}`).all(...params);
  res.json({ success: true, data: rows, pagination: { page: +page, limit: +limit, total } });
});

// Get single sale with items
router.get('/:id', (req, res) => {
  const db = getDB();
  const sale = db.prepare(`SELECT s.*, COALESCE(c.name, s.walkin_customer_name) as customer_name, c.phone as customer_phone, c.address as customer_address, u.name as cashier_name FROM sales s LEFT JOIN customers c ON s.customer_id=c.id JOIN users u ON s.user_id=u.id WHERE s.id=?`).get(req.params.id);
  if (!sale) return res.status(404).json({ success: false, error: 'Not found' });
  const items = db.prepare(`SELECT * FROM sale_items WHERE sale_id=?`).all(req.params.id);
  const business = db.prepare(`SELECT * FROM business_settings WHERE id=1`).get();
  res.json({ success: true, data: { ...sale, items, business } });
});

// Daily summary
router.get('/summary/daily', (req, res) => {
  const db = getDB();
  const date = req.query.date || new Date().toISOString().split('T')[0];
  const summary = db.prepare(`
    SELECT 
      COUNT(*) as transaction_count,
      COALESCE(SUM(total_amount),0) as total_sales,
      COALESCE(SUM(CASE WHEN payment_method='cash' THEN total_amount ELSE 0 END),0) as cash_sales,
      COALESCE(SUM(CASE WHEN payment_method='easypaisa' THEN total_amount ELSE 0 END),0) as easypaisa_sales,
      COALESCE(SUM(CASE WHEN payment_method='jazzcash' THEN total_amount ELSE 0 END),0) as jazzcash_sales,
      COALESCE(SUM(CASE WHEN payment_method='bank' THEN total_amount ELSE 0 END),0) as bank_sales,
      COALESCE(SUM(CASE WHEN payment_method='loan' THEN total_amount ELSE 0 END),0) as loan_sales,
      COALESCE(SUM(discount_amount),0) as total_discounts
    FROM sales WHERE date(sale_date)=? AND status != 'returned'
  `).get(date);
  
  const profit = db.prepare(`SELECT COALESCE(SUM(si.line_total - (si.qty * si.cost_price)),0) as gross_profit FROM sale_items si JOIN sales s ON si.sale_id=s.id WHERE date(s.sale_date)=? AND s.status != 'returned'`).get(date);
  res.json({ success: true, data: { ...summary, gross_profit: profit.gross_profit, date } });
});

// Void / cancel sale
router.put('/:id/void', requirePermission('pos.void'), (req, res) => {
  const db = getDB();
  const sale = db.prepare(`SELECT * FROM sales WHERE id=? AND status='completed'`).get(req.params.id);
  if (!sale) return res.status(404).json({ success: false, error: 'Sale not found or already voided' });
  
  const voidSale = db.transaction(() => {
    db.prepare(`UPDATE sales SET status='voided' WHERE id=?`).run(req.params.id);
    const items = db.prepare(`SELECT * FROM sale_items WHERE sale_id=?`).all(req.params.id);
    for (const item of items) {
      const p = db.prepare(`SELECT current_stock FROM products WHERE id=?`).get(item.product_id);
      const after = p.current_stock + item.qty;
      db.prepare(`UPDATE products SET current_stock=? WHERE id=?`).run(after, item.product_id);
      db.prepare(`INSERT INTO stock_movements (product_id,type,qty_change,qty_before,qty_after,reference_type,reference_id,user_id,notes) VALUES (?,?,?,?,?,?,?,?,?)`).run(item.product_id,'void',item.qty,p.current_stock,after,'sale',sale.id,req.user.id,'Sale voided');
    }
    if (sale.is_loan) db.prepare(`UPDATE customer_loans SET status='written_off' WHERE sale_id=?`).run(req.params.id);
  });
  voidSale();
  auditLog(db, req.user.id, 'VOID', 'sale', +req.params.id, `Sale voided: ${sale.invoice_number}`);
  res.json({ success: true, message: 'Sale voided' });
});

// Get active cash drawer
router.get('/cash-drawer/active', authMiddleware, (req, res) => {
  const db = getDB();
  const drawer = db.prepare(`SELECT * FROM cash_drawers WHERE user_id=? AND closed_at IS NULL ORDER BY opened_at DESC LIMIT 1`).get(req.user.id);
  if (!drawer) return res.json({ success: true, data: null });

  // Calculate expected cash in drawer
  const cashSales = db.prepare(`SELECT COALESCE(SUM(total_amount),0) as total FROM sales WHERE user_id=? AND payment_method='cash' AND sale_date>=? AND status='completed'`).get(req.user.id, drawer.opened_at).total;
  const expected = drawer.opening_amount + cashSales;
  res.json({ success: true, data: { ...drawer, cashSales, expected } });
});

// Get cash drawer history
router.get('/cash-drawer/history', authMiddleware, (req, res) => {
  const db = getDB();
  const rows = db.prepare(`SELECT cd.*, u.name as cashier_name FROM cash_drawers cd JOIN users u ON cd.user_id=u.id WHERE cd.closed_at IS NOT NULL ORDER BY cd.closed_at DESC`).all();
  res.json({ success: true, data: rows });
});

// Get cash drawer report (sales breakdown, expected vs actual cash)
router.get('/cash-drawer/:id/report', authMiddleware, (req, res) => {
  const db = getDB();
  const drawer = db.prepare(`SELECT cd.*, u.name as cashier_name FROM cash_drawers cd JOIN users u ON cd.user_id=u.id WHERE cd.id=?`).get(req.params.id);
  if (!drawer) return res.status(404).json({ success: false, error: 'Drawer not found' });

  const endTime = drawer.closed_at || new Date().toISOString();

  // Aggregated summary by payment method
  const sales = db.prepare(`
    SELECT 
      COUNT(*) as count,
      COALESCE(SUM(total_amount),0) as total,
      COALESCE(SUM(discount_amount),0) as discount,
      COALESCE(SUM(tax_amount),0) as tax,
      payment_method
    FROM sales 
    WHERE user_id=? AND sale_date BETWEEN ? AND ? AND status='completed'
    GROUP BY payment_method
  `).all(drawer.user_id, drawer.opened_at, endTime);

  // Individual transactions for this shift
  const transactions = db.prepare(`
    SELECT 
      s.id, s.invoice_number, s.payment_method, s.total_amount, s.discount_amount,
      s.tax_amount, s.paid_amount, s.sale_date,
      c.name as customer_name
    FROM sales s
    LEFT JOIN customers c ON s.customer_id = c.id
    WHERE s.user_id=? AND s.sale_date BETWEEN ? AND ? AND s.status='completed'
    ORDER BY s.sale_date ASC
  `).all(drawer.user_id, drawer.opened_at, endTime);

  // Fetch items for each transaction
  const transactionsWithItems = transactions.map(tx => {
    const items = db.prepare(`
      SELECT product_name, sku, qty, unit_price, line_total, discount_amount
      FROM sale_items
      WHERE sale_id=?
    `).all(tx.id);
    return { ...tx, items };
  });

  res.json({ success: true, data: { drawer, sales, transactions: transactionsWithItems } });
});

// Cash drawer
router.post('/cash-drawer/open', authMiddleware, (req, res) => {
  const db = getDB();
  const { opening_amount } = req.body;
  const existing = db.prepare(`SELECT * FROM cash_drawers WHERE user_id=? AND closed_at IS NULL`).get(req.user.id);
  if (existing) return res.json({ success: true, data: existing, message: 'Drawer already open' });
  const result = db.prepare(`INSERT INTO cash_drawers (user_id, opening_amount) VALUES (?,?)`).run(req.user.id, +opening_amount || 0);
  res.json({ success: true, data: { id: result.lastInsertRowid } });
});

router.post('/cash-drawer/close', authMiddleware, (req, res) => {
  const db = getDB();
  const { closing_amount, notes } = req.body;
  const drawer = db.prepare(`SELECT * FROM cash_drawers WHERE user_id=? AND closed_at IS NULL ORDER BY opened_at DESC LIMIT 1`).get(req.user.id);
  if (!drawer) return res.status(404).json({ success: false, error: 'No open drawer found' });
  
  const cashSales = db.prepare(`SELECT COALESCE(SUM(total_amount),0) as total FROM sales WHERE user_id=? AND payment_method='cash' AND sale_date>=? AND status='completed'`).get(req.user.id, drawer.opened_at).total;
  const expected = drawer.opening_amount + cashSales;
  const difference = (closing_amount || 0) - expected;
  
  db.prepare(`UPDATE cash_drawers SET closing_amount=?,expected_amount=?,difference=?,notes=?,closed_at=datetime('now') WHERE id=?`).run(+closing_amount||0, expected, difference, notes||null, drawer.id);
  res.json({ success: true, data: { expected, closing_amount, difference } });
});

module.exports = router;
