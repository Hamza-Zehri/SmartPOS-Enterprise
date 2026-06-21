const express = require('express');
const bcrypt = require('bcryptjs');
const { getDB } = require('../database/db');
const { generateToken, authMiddleware, auditLog } = require('../middleware/auth');

const router = express.Router();

// Login (username + password)
router.post('/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ success: false, error: 'Username and password required' });

  const db = getDB();
  const user = db.prepare(`
    SELECT u.*, r.name as role_name, r.permissions, r.display_name as role_display
    FROM users u JOIN roles r ON u.role_id = r.id
    WHERE u.username = ? AND u.deleted_at IS NULL
  `).get(username);

  if (!user) return res.status(401).json({ success: false, error: 'Invalid username or password' });
  if (!user.is_active) return res.status(401).json({ success: false, error: 'Account is disabled' });

  // Check lockout
  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    const mins = Math.ceil((new Date(user.locked_until) - new Date()) / 60000);
    return res.status(401).json({ success: false, error: `Account locked. Try again in ${mins} minute(s)` });
  }

  const valid = bcrypt.compareSync(password, user.password_hash);
  if (!valid) {
    const attempts = (user.failed_attempts || 0) + 1;
    const lockUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60000).toISOString() : null;
    db.prepare(`UPDATE users SET failed_attempts=?, locked_until=? WHERE id=?`).run(attempts, lockUntil, user.id);
    if (attempts >= 5) return res.status(401).json({ success: false, error: 'Too many failed attempts. Account locked for 15 minutes.' });
    return res.status(401).json({ success: false, error: `Invalid password. ${5 - attempts} attempt(s) remaining.` });
  }

  // Reset failed attempts on success
  db.prepare(`UPDATE users SET failed_attempts=0, locked_until=NULL, last_login=datetime('now') WHERE id=?`).run(user.id);
  const token = generateToken(user);
  auditLog(db, user.id, 'LOGIN', 'user', user.id, `User ${user.username} logged in`);
  res.json({ success: true, data: {
    token,
    user: { id: user.id, name: user.name, username: user.username, role: user.role_name, roleDisplay: user.role_display, permissions: JSON.parse(user.permissions || '[]') }
  }});
});

// Password-only login — matches password against ALL active users, no username needed
router.post('/login-password', (req, res) => {
  const { password } = req.body;
  if (!password) return res.status(400).json({ success: false, error: 'Password is required' });

  const db = getDB();
  const users = db.prepare(`
    SELECT u.*, r.name as role_name, r.permissions, r.display_name as role_display
    FROM users u JOIN roles r ON u.role_id = r.id
    WHERE u.is_active = 1 AND u.deleted_at IS NULL
    ORDER BY u.id ASC
  `).all();

  let matchedUser = null;
  for (const u of users) {
    // Skip locked accounts
    if (u.locked_until && new Date(u.locked_until) > new Date()) continue;
    if (bcrypt.compareSync(password, u.password_hash)) { matchedUser = u; break; }
  }

  if (!matchedUser) {
    return res.status(401).json({ success: false, error: 'Incorrect password. Please try again.' });
  }

  db.prepare(`UPDATE users SET failed_attempts=0, locked_until=NULL, last_login=datetime('now') WHERE id=?`).run(matchedUser.id);
  const token = generateToken(matchedUser);
  auditLog(db, matchedUser.id, 'LOGIN_PASSWORD', 'user', matchedUser.id, `User ${matchedUser.username} logged in via password-only`);

  res.json({ success: true, data: {
    token,
    user: { id: matchedUser.id, name: matchedUser.name, username: matchedUser.username, role: matchedUser.role_name, roleDisplay: matchedUser.role_display, permissions: JSON.parse(matchedUser.permissions || '[]') }
  }});
});

// PIN Login
router.post('/login-pin', (req, res) => {
  const { pin } = req.body;
  if (!pin) return res.status(400).json({ success: false, error: 'PIN required' });

  const db = getDB();
  const users = db.prepare(`SELECT u.*, r.name as role_name, r.permissions, r.display_name as role_display FROM users u JOIN roles r ON u.role_id=r.id WHERE u.pin_hash IS NOT NULL AND u.is_active=1 AND u.deleted_at IS NULL`).all();

  let matchedUser = null;
  for (const u of users) {
    if (bcrypt.compareSync(pin, u.pin_hash)) { matchedUser = u; break; }
  }

  if (!matchedUser) return res.status(401).json({ success: false, error: 'Invalid PIN' });

  db.prepare(`UPDATE users SET last_login=datetime('now') WHERE id=?`).run(matchedUser.id);
  const token = generateToken(matchedUser);
  auditLog(db, matchedUser.id, 'LOGIN_PIN', 'user', matchedUser.id, `User ${matchedUser.username} logged in via PIN`);

  res.json({ success: true, data: {
    token,
    user: { id: matchedUser.id, name: matchedUser.name, username: matchedUser.username, role: matchedUser.role_name, roleDisplay: matchedUser.role_display, permissions: JSON.parse(matchedUser.permissions || '[]') }
  }});
});

// Get current user
router.get('/me', authMiddleware, (req, res) => {
  const db = getDB();
  const user = db.prepare(`SELECT u.id, u.name, u.username, u.phone, u.email, u.avatar_path, r.name as role, r.display_name as roleDisplay, r.permissions FROM users u JOIN roles r ON u.role_id=r.id WHERE u.id=?`).get(req.user.id);
  if (!user) return res.status(404).json({ success: false, error: 'User not found' });
  res.json({ success: true, data: { ...user, permissions: JSON.parse(user.permissions || '[]') } });
});

// Change password
router.post('/change-password', authMiddleware, (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) return res.status(400).json({ success: false, error: 'Both passwords required' });
  const weakPasswords = ['admin123', 'password', 'password123', '12345678', 'qwerty123'];
  if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword) || /\s/.test(newPassword) || weakPasswords.includes(newPassword.toLowerCase())) {
    return res.status(400).json({ success: false, error: 'Password must be at least 8 characters and include letters and numbers' });
  }

  const db = getDB();
  const user = db.prepare(`SELECT * FROM users WHERE id=?`).get(req.user.id);
  if (!user) return res.status(404).json({ success: false, error: 'User not found' });
  if (!bcrypt.compareSync(currentPassword, user.password_hash)) return res.status(400).json({ success: false, error: 'Current password incorrect' });
  if (bcrypt.compareSync(newPassword, user.password_hash)) return res.status(400).json({ success: false, error: 'New password must be different from current password' });

  const hash = bcrypt.hashSync(newPassword, 10);
  db.prepare(`UPDATE users SET password_hash=?, updated_at=datetime('now') WHERE id=?`).run(hash, req.user.id);
  auditLog(db, req.user.id, 'CHANGE_PASSWORD', 'user', req.user.id, `User ${user.username} changed password`);
  res.json({ success: true, message: 'Password changed successfully' });
});

// Logout
router.post('/logout', authMiddleware, (req, res) => {
  const db = getDB();
  auditLog(db, req.user.id, 'LOGOUT', 'user', req.user.id, `User ${req.user.username} logged out`);
  res.json({ success: true, message: 'Logged out' });
});

module.exports = router;
