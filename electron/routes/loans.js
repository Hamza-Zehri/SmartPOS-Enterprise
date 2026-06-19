const express = require('express');
const { getDB } = require('../database/db');
const { authMiddleware, requirePermission, auditLog } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/', (req, res) => {
  const db = getDB();
  const { status, customer_id, page=1, limit=50 } = req.query;
  let where = ["1=1"];
  let params = [];
  if (status) { where.push("cl.status=?"); params.push(status); }
  if (customer_id) { where.push("cl.customer_id=?"); params.push(customer_id); }
  const total = db.prepare(`SELECT COUNT(*) as c FROM customer_loans cl WHERE ${where.join(' AND ')}`).get(...params).c;
  const rows = db.prepare(`SELECT cl.*, c.name as customer_name, c.phone as customer_phone, c.cnic, u.name as created_by FROM customer_loans cl JOIN customers c ON cl.customer_id=c.id JOIN users u ON cl.user_id=u.id WHERE ${where.join(' AND ')} ORDER BY cl.created_at DESC LIMIT ${limit} OFFSET ${(page-1)*limit}`).all(...params);
  const summary = db.prepare(`SELECT COALESCE(SUM(remaining_amount),0) as total_outstanding, COUNT(*) as total_count, COALESCE(SUM(CASE WHEN status='overdue' THEN remaining_amount ELSE 0 END),0) as overdue_amount FROM customer_loans WHERE status IN ('active','overdue')`).get();
  res.json({ success: true, data: rows, summary, pagination: { page:+page, limit:+limit, total } });
});

router.get('/:id', (req, res) => {
  const db = getDB();
  const loan = db.prepare(`SELECT cl.*, c.name as customer_name, c.phone, c.cnic FROM customer_loans cl JOIN customers c ON cl.customer_id=c.id WHERE cl.id=?`).get(req.params.id);
  if (!loan) return res.status(404).json({ success: false, error: 'Not found' });
  const payments = db.prepare(`SELECT lp.*, u.name as received_by FROM loan_payments lp JOIN users u ON lp.user_id=u.id WHERE lp.loan_id=? ORDER BY lp.payment_date DESC`).all(req.params.id);
  res.json({ success: true, data: { ...loan, payments } });
});

router.post('/:id/payment', requirePermission('loans.collect'), (req, res) => {
  const db = getDB();
  const loan = db.prepare(`SELECT * FROM customer_loans WHERE id=? AND status IN ('active','overdue')`).get(req.params.id);
  if (!loan) return res.status(404).json({ success: false, error: 'Loan not found or already paid' });
  const { amount, payment_method, reference, notes } = req.body;
  if (!amount || +amount <= 0) return res.status(400).json({ success: false, error: 'Valid amount required' });
  if (+amount > loan.remaining_amount) return res.status(400).json({ success: false, error: `Amount exceeds outstanding balance of Rs.${loan.remaining_amount}` });

  const pay = db.transaction(() => {
    db.prepare(`INSERT INTO loan_payments (loan_id,user_id,amount,payment_method,reference,notes,payment_date) VALUES (?,?,?,?,?,?,datetime('now'))`).run(loan.id, req.user.id, +amount, payment_method||'cash', reference||null, notes||null);
    const newPaid = loan.paid_amount + +amount;
    const newRemaining = loan.remaining_amount - +amount;
    const newStatus = newRemaining <= 0 ? 'paid' : 'active';
    db.prepare(`UPDATE customer_loans SET paid_amount=?,remaining_amount=?,status=?,updated_at=datetime('now') WHERE id=?`).run(newPaid, newRemaining, newStatus, loan.id);
    return { newPaid, newRemaining, newStatus };
  });

  const result = pay();
  auditLog(db, req.user.id, 'LOAN_PAYMENT', 'customer_loan', loan.id, `Loan payment: Rs.${amount} for loan #${loan.id}`);
  res.json({ success: true, data: { ...result, loan_id: loan.id, amount_paid: +amount } });
});

router.put('/:id/status', requirePermission('loans.write_off'), (req, res) => {
  const db = getDB();
  const { status } = req.body;
  db.prepare(`UPDATE customer_loans SET status=?,updated_at=datetime('now') WHERE id=?`).run(status, req.params.id);
  auditLog(db, req.user.id, 'UPDATE', 'customer_loan', +req.params.id, `Loan status changed to: ${status}`);
  res.json({ success: true });
});

module.exports = router;
