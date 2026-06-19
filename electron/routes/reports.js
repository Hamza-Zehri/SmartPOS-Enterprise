const express = require('express');
const { getDB } = require('../database/db');
const { authMiddleware, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

// Sales report
router.get('/sales', requirePermission('reports.sales'), (req, res) => {
  const db = getDB();
  const { date_from, date_to, group_by='day' } = req.query;
  const from = date_from || new Date(new Date().setDate(1)).toISOString().split('T')[0];
  const to = date_to || new Date().toISOString().split('T')[0];

  const groupFormat = group_by === 'month' ? "strftime('%Y-%m', sale_date)" : "date(sale_date)";
  const rows = db.prepare(`
    SELECT ${groupFormat} as period,
      COUNT(*) as transactions,
      COALESCE(SUM(total_amount),0) as revenue,
      COALESCE(SUM(discount_amount),0) as discounts,
      COALESCE(SUM(tax_amount),0) as tax
    FROM sales WHERE date(sale_date) BETWEEN ? AND ? AND status NOT IN ('voided','returned')
    GROUP BY ${groupFormat} ORDER BY period
  `).all(from, to);

  const totals = db.prepare(`SELECT COUNT(*) as transactions, COALESCE(SUM(total_amount),0) as revenue, COALESCE(SUM(discount_amount),0) as discounts FROM sales WHERE date(sale_date) BETWEEN ? AND ? AND status NOT IN ('voided','returned')`).get(from, to);
  const byMethod = db.prepare(`SELECT payment_method, COUNT(*) as count, COALESCE(SUM(total_amount),0) as total FROM sales WHERE date(sale_date) BETWEEN ? AND ? AND status NOT IN ('voided','returned') GROUP BY payment_method`).all(from, to);
  const topProducts = db.prepare(`SELECT si.product_name, si.sku, SUM(si.qty) as total_qty, SUM(si.line_total) as total_revenue FROM sale_items si JOIN sales s ON si.sale_id=s.id WHERE date(s.sale_date) BETWEEN ? AND ? AND s.status NOT IN ('voided','returned') GROUP BY si.product_id ORDER BY total_revenue DESC LIMIT 10`).all(from, to);

  res.json({ success: true, data: { rows, totals, byMethod, topProducts, period: { from, to } } });
});

// Profit report
router.get('/profit', requirePermission('reports.profit'), (req, res) => {
  const db = getDB();
  const { date_from, date_to } = req.query;
  const from = date_from || new Date(new Date().setDate(1)).toISOString().split('T')[0];
  const to = date_to || new Date().toISOString().split('T')[0];

  const daily = db.prepare(`
    SELECT date(s.sale_date) as period,
      COALESCE(SUM(si.line_total),0) as revenue,
      COALESCE(SUM(si.qty * si.cost_price),0) as cost,
      COALESCE(SUM(si.line_total - (si.qty * si.cost_price)),0) as gross_profit
    FROM sale_items si JOIN sales s ON si.sale_id=s.id
    WHERE date(s.sale_date) BETWEEN ? AND ? AND s.status NOT IN ('voided','returned')
    GROUP BY date(s.sale_date) ORDER BY period
  `).all(from, to);

  const totals = db.prepare(`
    SELECT COALESCE(SUM(si.line_total),0) as revenue,
      COALESCE(SUM(si.qty * si.cost_price),0) as cost,
      COALESCE(SUM(si.line_total - (si.qty * si.cost_price)),0) as gross_profit
    FROM sale_items si JOIN sales s ON si.sale_id=s.id
    WHERE date(s.sale_date) BETWEEN ? AND ? AND s.status NOT IN ('voided','returned')
  `).get(from, to);

  const expenses = db.prepare(`SELECT COALESCE(SUM(amount),0) as total FROM expenses WHERE date(expense_date) BETWEEN ? AND ?`).get(from, to).total;
  totals.net_profit = totals.gross_profit - expenses;
  totals.expenses = expenses;

  const byCategory = db.prepare(`
    SELECT c.name as category, COALESCE(SUM(si.line_total),0) as revenue, COALESCE(SUM(si.qty*si.cost_price),0) as cost, COALESCE(SUM(si.line_total - si.qty*si.cost_price),0) as profit
    FROM sale_items si JOIN sales s ON si.sale_id=s.id JOIN products p ON si.product_id=p.id LEFT JOIN categories c ON p.category_id=c.id
    WHERE date(s.sale_date) BETWEEN ? AND ? AND s.status NOT IN ('voided','returned')
    GROUP BY p.category_id ORDER BY profit DESC
  `).all(from, to);

  res.json({ success: true, data: { daily, totals, byCategory, period: { from, to } } });
});

// Stock report
router.get('/stock', requirePermission('reports.stock'), (req, res) => {
  const db = getDB();
  const rows = db.prepare(`
    SELECT p.*, c.name as category_name,
      (p.current_stock * p.cost_price) as stock_value,
      (p.current_stock * p.sale_price) as retail_value
    FROM products p LEFT JOIN categories c ON p.category_id=c.id
    WHERE p.deleted_at IS NULL ORDER BY stock_value DESC
  `).all();
  const summary = db.prepare(`
    SELECT COUNT(*) as total_products,
      COALESCE(SUM(current_stock),0) as total_units,
      COALESCE(SUM(current_stock * cost_price),0) as total_value,
      COUNT(CASE WHEN current_stock=0 THEN 1 END) as out_of_stock,
      COUNT(CASE WHEN current_stock<=min_stock AND current_stock>0 THEN 1 END) as low_stock
    FROM products WHERE deleted_at IS NULL
  `).get();
  res.json({ success: true, data: { rows, summary } });
});

// Loans report
router.get('/loans', requirePermission('reports.loans'), (req, res) => {
  const db = getDB();
  const rows = db.prepare(`
    SELECT cl.*, c.name as customer_name, c.phone, c.cnic,
      CASE WHEN cl.due_date < date('now') AND cl.status='active' THEN 'overdue' ELSE cl.status END as effective_status
    FROM customer_loans cl JOIN customers c ON cl.customer_id=c.id ORDER BY cl.remaining_amount DESC
  `).all();
  const summary = db.prepare(`
    SELECT COALESCE(SUM(remaining_amount),0) as total_outstanding,
      COALESCE(SUM(paid_amount),0) as total_collected,
      COUNT(CASE WHEN status='active' THEN 1 END) as active_loans,
      COUNT(CASE WHEN status='paid' THEN 1 END) as paid_loans,
      COUNT(CASE WHEN due_date<date('now') AND status='active' THEN 1 END) as overdue_loans
    FROM customer_loans
  `).get();
  res.json({ success: true, data: { rows, summary } });
});

// Expense report
router.get('/expenses', requirePermission('reports.expenses'), (req, res) => {
  const db = getDB();
  const { date_from, date_to } = req.query;
  const from = date_from || new Date(new Date().setDate(1)).toISOString().split('T')[0];
  const to = date_to || new Date().toISOString().split('T')[0];
  const rows = db.prepare(`SELECT e.*, u.name as entered_by FROM expenses e LEFT JOIN users u ON e.user_id=u.id WHERE date(e.expense_date) BETWEEN ? AND ? ORDER BY e.expense_date DESC`).all(from, to);
  const byCategory = db.prepare(`SELECT category, COUNT(*) as count, SUM(amount) as total FROM expenses WHERE date(expense_date) BETWEEN ? AND ? GROUP BY category`).all(from, to);
  const totalExpenses = rows.reduce((s, r) => s + r.amount, 0);
  const totalIncome = db.prepare(`SELECT COALESCE(SUM(amount),0) as total FROM income WHERE date(income_date) BETWEEN ? AND ?`).get(from, to).total;
  res.json({ success: true, data: { rows, byCategory, totals: { expenses: totalExpenses, income: totalIncome, net: totalIncome - totalExpenses }, period: { from, to } } });
});

// Customer report
router.get('/customers', requirePermission('reports.customers'), (req, res) => {
  const db = getDB();
  const topCustomers = db.prepare(`SELECT c.id, c.name, c.phone, c.total_purchases, c.loyalty_points, COUNT(s.id) as transaction_count, COALESCE((SELECT SUM(remaining_amount) FROM customer_loans WHERE customer_id=c.id AND status='active'),0) as loan_balance FROM customers c LEFT JOIN sales s ON s.customer_id=c.id WHERE c.deleted_at IS NULL GROUP BY c.id ORDER BY c.total_purchases DESC LIMIT 20`).all();
  const summary = db.prepare(`SELECT COUNT(*) as total, COUNT(CASE WHEN created_at >= date('now','-30 days') THEN 1 END) as new_this_month, COALESCE(SUM(total_purchases),0) as total_revenue FROM customers WHERE deleted_at IS NULL AND is_active=1`).get();
  res.json({ success: true, data: { topCustomers, summary } });
});

// Employee performance
router.get('/employee-performance', requirePermission('reports.sales'), (req, res) => {
  const db = getDB();
  const { date_from, date_to } = req.query;
  const from = date_from || new Date(new Date().setDate(1)).toISOString().split('T')[0];
  const to = date_to || new Date().toISOString().split('T')[0];
  const rows = db.prepare(`SELECT u.id, u.name, u.username, COUNT(s.id) as transactions, COALESCE(SUM(s.total_amount),0) as total_sales, COALESCE(AVG(s.total_amount),0) as avg_sale FROM users u LEFT JOIN sales s ON s.user_id=u.id AND date(s.sale_date) BETWEEN ? AND ? WHERE u.deleted_at IS NULL GROUP BY u.id ORDER BY total_sales DESC`).all(from, to);
  res.json({ success: true, data: rows });
});

module.exports = router;
